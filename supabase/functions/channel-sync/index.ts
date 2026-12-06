import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.7";

const SUPABASE_URL = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
const SUPABASE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") || "";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

const num = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const asObj = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" ? (v as Record<string, unknown>) : {};

const str = (v: unknown): string => (v == null ? "" : String(v));

// fetch com tempo-limite: evita que uma requisição travada no canal consuma
// todo o tempo da Edge Function (o que devolvia "non-2xx" no envio em lote).
async function fetchT(url: string, init: RequestInit = {}, ms = 20000): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------------------
// Ritmo de chamadas à Nuvemshop.
// A Nuvemshop limita a API (leaky bucket ~2 req/s). Sem pausa, o envio em lote
// recebe 429 "Too Many Requests". Mantemos um intervalo mínimo entre chamadas
// e, se ainda assim vier 429, esperamos (respeitando o Retry-After) e tentamos
// de novo antes de desistir.
// ---------------------------------------------------------------------------
const NS_MIN_INTERVAL_MS = 550;
let nsLastCallAt = 0;

function nsSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function nsFetchThrottled(
  url: string,
  init: RequestInit = {},
  ms = 20000,
  maxRetries = 3
): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const wait = NS_MIN_INTERVAL_MS - (Date.now() - nsLastCallAt);
    if (wait > 0) await nsSleep(wait);
    nsLastCallAt = Date.now();

    const res = await fetchT(url, init, ms);
    if (res.status !== 429 || attempt >= maxRetries) return res;

    // Exauriu o limite: espera (Retry-After em segundos, ou backoff exponencial).
    const retryAfter = Number(res.headers.get("Retry-After")) || 0;
    const backoff = retryAfter > 0 ? retryAfter * 1000 : Math.min(1000 * 2 ** attempt, 8000);
    try {
      await res.text();
    } catch {
      // descarta o corpo de erro antes de tentar de novo
    }
    await nsSleep(backoff);
  }
}

// ---------------------------------------------------------------------------
// Matriz de aprovação (Categoria × Canal) — guardada na tabela `settings`
// (chave/valor), sem mexer no schema do banco.
// Formato: { [channelKey]: { [categoryId]: boolean } }
// Ausência de canal/categoria = permitido (mantém o comportamento atual).
// ---------------------------------------------------------------------------
const CHANNEL_FILTERS_KEY = "channel_filters";

// Orçamento total (ms) de uma execução de envio. Um envio grande é dividido em
// rodadas para nunca estourar o tempo da Edge Function (evitava o erro
// "WorkerRequestCancelled: request has been cancelled by supervisor").
const PUSH_TOTAL_BUDGET_MS = 45000;

async function readChannelFilters(
  admin: SupabaseClient
): Promise<Record<string, Record<string, boolean>>> {
  try {
    const { data } = await admin
      .from("settings")
      .select("value")
      .eq("key", CHANNEL_FILTERS_KEY)
      .maybeSingle();
    if (!data?.value) return {};
    const parsed = JSON.parse(str(data.value));
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, Record<string, boolean>>)
      : {};
  } catch {
    return {};
  }
}

function isCategoryAllowedByMatrix(
  filters: Record<string, Record<string, boolean>>,
  channelKey: string,
  categoryId: number | null
): boolean {
  const channel = filters[channelKey];
  if (!channel) return true;
  if (categoryId == null) return true;
  const v = channel[String(categoryId)];
  return v === undefined ? true : v;
}

// ---------------------------------------------------------------------------
// Leitura (e descriptografia) das credenciais do canal salvas no Backend.
// A mesma criptografia usada em `sales-channels`.
// ---------------------------------------------------------------------------
async function getEncKey(): Promise<CryptoKey> {
  const secret = `${SUPABASE_KEY}::readdy-sales-channels-v1`;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return crypto.subtle.importKey("raw", digest, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

interface ChannelCreds {
  key: string;
  siteId: string;
  // Cache (por execução) do mapa nome->id de categorias, para não reler a
  // lista de categorias a cada produto durante um envio em lote.
  _catCache?: Map<string, number>;
  // Preenchidos em tempo de execução: o adaptador do Bling precisa do cliente
  // do Backend e do id do canal para renovar o token OAuth sozinho.
  admin?: SupabaseClient;
  channelId?: number;
}

async function getChannelConfig(
  admin: SupabaseClient,
  channelKey: string,
  channelId = 0
): Promise<ChannelCreds> {
  // A credencial vive em `channel_sites`: quando a chamada vem de um canal
  // específico usamos SÓ aquele; sem canal, pegamos o site principal do canal.
  let query = admin.from("channel_sites").select("api_key_encrypted, site_id");
  query = channelId > 0
    ? query.eq("id", channelId)
    : query
        .eq("channel_type", "sales")
        .eq("channel_key", channelKey)
        .order("is_primary", { ascending: false })
        .order("id", { ascending: true })
        .limit(1);
  const { data } = await query.maybeSingle();
  const enc = (data?.api_key_encrypted as string | null) || null;
  const siteId = (data?.site_id as string | null) || "";
  if (!enc) return { key: "", siteId };
  try {
    const key = await getEncKey();
    const raw = b64ToBytes(enc);
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: raw.slice(0, 12) },
      key,
      raw.slice(12)
    );
    return { key: new TextDecoder().decode(plain), siteId };
  } catch {
    return { key: "", siteId };
  }
}

// ---------------------------------------------------------------------------
// Formato padronizado de produto vindo de qualquer canal.
// ---------------------------------------------------------------------------
interface RemoteProduct {
  externalId: string;
  name: string;
  description: string;
  price: number;
  currency: string;
  stock: number | null;
  media: { url: string; type: string }[];
  status: "active" | "inactive";
  sku: string | null;
}

interface ChannelAdapter {
  test(creds: ChannelCreds): Promise<string>;
  pull(creds: ChannelCreds): Promise<RemoteProduct[]>;
  push(creds: ChannelCreds, local: Record<string, unknown>, externalId: string | null): Promise<string>;
  pushCategories?(creds: ChannelCreds, names: string[], deadline?: number): Promise<number>;
  wipe?(creds: ChannelCreds, deadline?: number): Promise<{ deleted: number; pending: number; timedOut: boolean }>;
}

// ===========================================================================
// NUVEMSHOP (Tiendanube)
// ===========================================================================
const NS_BASE = "https://api.tiendanube.com/v1";

function nsHeaders(token: string): Record<string, string> {
  return {
    "Content-Type": "application/json",
    Authentication: `bearer ${token}`,
    "User-Agent": "Readdy Integracao (contato@readdy.com.br)",
  };
}

function nsLocalized(value: unknown): string {
  if (typeof value === "string") return value;
  const obj = asObj(value);
  return str(obj.pt || obj.pt_BR || obj.es || obj.en || Object.values(obj)[0] || "");
}

// Requisição crua à Nuvemshop, devolvendo status + corpo já lido (para podermos
// inspecionar os erros de validação campo a campo e degradar o envio).
async function nsRequest(
  creds: ChannelCreds,
  method: string,
  path: string,
  body?: Record<string, unknown>
): Promise<{ ok: boolean; status: number; text: string; data: Record<string, unknown> }> {
  const res = await nsFetchThrottled(`${NS_BASE}/${creds.siteId}${path}`, {
    method,
    headers: nsHeaders(creds.key),
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data: Record<string, unknown> = {};
  try {
    data = asObj(JSON.parse(text));
  } catch {
    data = {};
  }
  return { ok: res.ok, status: res.status, text, data };
}

function nsStripUndefined(obj: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined));
}

// Lê a coleção de variantes de um produto (a resposta é um array, por isso não
// usamos o nsRequest, que converte o corpo em objeto).
async function nsGetVariants(
  creds: ChannelCreds,
  productId: string
): Promise<Record<string, unknown>[]> {
  try {
    const res = await nsFetchThrottled(
      `${NS_BASE}/${creds.siteId}/products/${productId}/variants?per_page=200`,
      { headers: nsHeaders(creds.key) }
    );
    if (!res.ok) return [];
    const parsed = await res.json();
    return Array.isArray(parsed) ? (parsed as Record<string, unknown>[]) : [];
  } catch {
    return [];
  }
}

// Lê (uma única vez) o mapa nome->id das categorias da Nuvemshop.
async function nsFetchCategoryMap(creds: ChannelCreds): Promise<Map<string, number>> {
  const map = new Map<string, number>();
  try {
    for (let page = 1; page <= 5; page++) {
      const res = await nsFetchThrottled(
        `${NS_BASE}/${creds.siteId}/categories?per_page=200&page=${page}`,
        { headers: nsHeaders(creds.key) }
      );
      if (!res.ok) break;
      const list = (await res.json()) as { id?: unknown; name?: unknown }[];
      if (!Array.isArray(list) || list.length === 0) break;
      for (const c of list) {
        const cn = nsLocalized(c.name).trim().toLowerCase();
        if (cn) map.set(cn, num(c.id));
      }
      if (list.length < 200) break;
    }
  } catch {
    // a lista de categorias é best-effort
  }
  return map;
}

// Garante que a categoria exista na Nuvemshop (por nome) e devolve o id remoto.
// Usa o cache em `creds._catCache` para ler a lista UMA única vez por execução
// (antes, cada produto relia todas as categorias — o que estourava o tempo).
async function nuvemshopEnsureCategory(
  creds: ChannelCreds,
  name: string
): Promise<{ id: number | null; created: boolean }> {
  const target = name.trim().toLowerCase();
  if (!target) return { id: null, created: false };
  if (!creds._catCache) creds._catCache = await nsFetchCategoryMap(creds);
  const cached = creds._catCache.get(target);
  if (cached) return { id: cached, created: false };
  try {
    const res = await nsFetchThrottled(`${NS_BASE}/${creds.siteId}/categories`, {
      method: "POST",
      headers: nsHeaders(creds.key),
      body: JSON.stringify({ name: { pt: name.trim() } }),
    });
    if (!res.ok) return { id: null, created: false };
    const created = asObj(await res.json());
    const id = num(created.id) || null;
    if (id) creds._catCache.set(target, id);
    return { id, created: true };
  } catch {
    return { id: null, created: false };
  }
}

const nuvemshop: ChannelAdapter = {
  async test(creds) {
    if (!creds.siteId) throw new Error("Informe o ID da loja (Nuvemshop) em Canais de Vendas.");
    const res = await nsFetchThrottled(`${NS_BASE}/${creds.siteId}/store`, { headers: nsHeaders(creds.key) });
    if (!res.ok) {
      const body = await res.text();
      if (res.status === 401) {
        throw new Error(
          "A Nuvemshop recusou o Access Token (401). Confira se o token foi copiado por inteiro e se ele pertence a essa loja."
        );
      }
      if (res.status === 404) {
        throw new Error("A Nuvemshop não encontrou essa loja (404). Confira o ID da loja.");
      }
      throw new Error(`Nuvemshop ${res.status}: ${body.slice(0, 300)}`);
    }
    return "OK";
  },

  async pull(creds) {
    const out: RemoteProduct[] = [];
    for (let page = 1; page <= 20; page++) {
      const res = await nsFetchThrottled(
        `${NS_BASE}/${creds.siteId}/products?per_page=200&page=${page}`,
        { headers: nsHeaders(creds.key) }
      );
      if (!res.ok) {
        const body = await res.text();
        throw new Error(`Nuvemshop ${res.status}: ${body.slice(0, 300)}`);
      }
      const list = (await res.json()) as Record<string, unknown>[];
      if (!Array.isArray(list) || list.length === 0) break;

      for (const p of list) {
        const images = Array.isArray(p.images) ? (p.images as Record<string, unknown>[]) : [];
        const media = images
          .map((i) => str(i.src || i.url || asObj(i.image).url))
          .filter(Boolean)
          .map((url) => ({ url, type: "image" }));

        const variants = Array.isArray(p.variants) ? (p.variants as Record<string, unknown>[]) : [];
        let stock: number | null = p.stock != null ? num(p.stock) : null;
        if (stock == null && variants.length) {
          stock = variants.reduce((acc, v) => acc + num(v.stock), 0);
        }

        let sku: string | null = null;
        for (const v of variants) {
          const s = str(v.sku);
          if (s) { sku = s; break; }
        }

        const price = num(p.price);
        const promo = num(p.promotional_price);
        out.push({
          externalId: str(p.id),
          name: nsLocalized(p.name) || `Produto ${p.id}`,
          description: nsLocalized(p.description),
          price: promo > 0 && promo < price ? promo : price,
          currency: "BRL",
          stock,
          media,
          status: p.published === false ? "inactive" : "active",
          sku,
        });
      }
      if (list.length < 200) break;
    }
    return out;
  },

  async push(creds, local, externalId) {
    const name = str(local.name) || "Produto";
    const media = Array.isArray(local.media) ? (local.media as { url?: string }[]) : [];
    // A Nuvemshop só aceita imagens por URL segura (https).
    const images = media
      .map((m) => str(m.url))
      .filter((u) => /^https:\/\//i.test(u))
      .slice(0, 9)
      .map((src) => ({ src }));

    const categoryName = str(local.__category_name).trim();
    const categoryIds: number[] = [];
    if (categoryName) {
      const ensured = await nuvemshopEnsureCategory(creds, categoryName);
      if (ensured.id) categoryIds.push(ensured.id);
    }

    const price = num(local.price);
    const promoValue = local.discount_price != null ? num(local.discount_price) : 0;
    const hasPromo = !!local.discount_enabled && promoValue > 0 && promoValue < price;
    const promo = hasPromo ? promoValue : null;
    const stock = local.stock != null ? num(local.stock) : 0;
    const reference = str(local.reference).trim();

    // Variante "simples": preço, estoque, promoção e dimensões.
    const singleVariant: Record<string, unknown> = {
      price: String(price),
      stock,
      stock_management: true,
    };
    if (reference) singleVariant.sku = reference;
    if (promo != null) singleVariant.promotional_price = String(promo);
    if (local.weight_kg != null) singleVariant.weight = String(num(local.weight_kg));
    if (local.length_cm != null) singleVariant.depth = String(num(local.length_cm));
    if (local.width_cm != null) singleVariant.width = String(num(local.width_cm));
    if (local.height_cm != null) singleVariant.height = String(num(local.height_cm));

    // Variantes "completas" (com valores) montadas a partir das variações locais.
    const rawVariants = local.__variants;
    const localVariants = Array.isArray(rawVariants)
      ? (rawVariants as { name?: unknown }[])
      : [];
    const rawSkus = local.__skus;
    const localSkus = Array.isArray(rawSkus)
      ? (rawSkus as { label?: unknown; options?: unknown[]; price?: unknown; stock?: unknown }[])
      : [];
    const variantValues: Record<string, unknown>[] = [];
    if (localSkus.length > 0 && localVariants.length > 0) {
      for (const s of localSkus) {
        const opts = Array.isArray(s.options) ? s.options.map((o) => ({ pt: String(o) })) : [];
        if (opts.length !== localVariants.length) continue;
        const v: Record<string, unknown> = {
          values: opts,
          price: String(num(s.price != null ? s.price : price)),
          stock: s.stock != null ? num(s.stock) : 0,
          stock_management: true,
        };
        const skuLabel = str(s.label).trim() || reference;
        if (skuLabel) v.sku = skuLabel;
        variantValues.push(v);
      }
    }

    // 1) Produto SEM variantes (obrigatório na API nova da Nuvemshop — mandar
    //    `variants` aqui devolve 422 "The variants must not be present.").
    const productBody: Record<string, unknown> = {
      name: { pt: name },
      description: { pt: str(local.description) },
      // Rascunho no sistema = produto NÃO publicado no canal (assim um produto
      // incompleto não aparece na loja antes da hora).
      published: local.status === "active",
    };
    if (images.length) productBody.images = images;
    if (categoryIds.length) productBody.categories = categoryIds;

    let productId = externalId ? str(externalId) : "";
    // Id da variante padrão devolvido pela própria resposta do produto — evita
    // uma chamada extra por produto (menos requisições = menos risco de 429).
    let defaultVariantId = "";

    if (!productId) {
      let r = await nsRequest(creds, "POST", "/products", nsStripUndefined(productBody));
      if (!r.ok && r.status === 422 && productBody.images && /image|imagem/i.test(r.text)) {
        // Algumas lojas recusam a imagem no cadastro; cria o produto sem imagem.
        r = await nsRequest(creds, "POST", "/products", nsStripUndefined({ ...productBody, images: undefined }));
      }
      if (!r.ok) throw new Error(`Nuvemshop ${r.status}: ${r.text.slice(0, 200)}`);
      productId = str(r.data.id);
      if (!productId) throw new Error(`Nuvemshop: produto criado sem id. ${r.text.slice(0, 120)}`);
      const created = Array.isArray(r.data.variants) ? (r.data.variants as Record<string, unknown>[]) : [];
      if (created.length) defaultVariantId = str(asObj(created[0]).id);
    } else {
      let r = await nsRequest(creds, "PUT", `/products/${productId}`, nsStripUndefined(productBody));
      if (!r.ok && r.status === 422 && productBody.images && /image|imagem/i.test(r.text)) {
        r = await nsRequest(creds, "PUT", `/products/${productId}`, nsStripUndefined({ ...productBody, images: undefined }));
      }
      if (!r.ok) throw new Error(`Nuvemshop ${r.status}: ${r.text.slice(0, 200)}`);
      const updatedVariants = Array.isArray(r.data.variants)
        ? (r.data.variants as Record<string, unknown>[])
        : [];
      if (updatedVariants.length) defaultVariantId = str(asObj(updatedVariants[0]).id);
    }

    // 2) Preço, estoque e variações pelo endpoint de variantes.
    if (variantValues.length > 0) {
      const existing = await nsGetVariants(creds, productId);
      for (const v of variantValues) {
        // 422 "variants cannot be repeated" = a variação já existe; seguimos.
        await nsRequest(creds, "POST", `/products/${productId}/variants`, v);
      }
      // Remove a variante padrão (sem valores) que a loja cria junto do produto.
      for (const ev of existing) {
        const values = Array.isArray(ev.values) ? ev.values : [];
        if (values.length === 0 && existing.length + variantValues.length > 1) {
          await nsRequest(creds, "DELETE", `/products/${productId}/variants/${str(ev.id)}`);
        }
      }
    } else if (defaultVariantId) {
      const vr = await nsRequest(creds, "PUT", `/products/${productId}/variants/${defaultVariantId}`, singleVariant);
      if (!vr.ok) {
        const existing = await nsGetVariants(creds, productId);
        if (existing.length) {
          await nsRequest(creds, "PUT", `/products/${productId}/variants/${str(existing[0].id)}`, singleVariant);
        }
      }
    } else {
      const existing = await nsGetVariants(creds, productId);
      if (existing.length) {
        await nsRequest(creds, "PUT", `/products/${productId}/variants/${str(existing[0].id)}`, singleVariant);
      } else {
        await nsRequest(creds, "POST", `/products/${productId}/variants`, {
          values: [{ pt: "Padrão" }],
          ...singleVariant,
        });
      }
    }

    return productId;
  },

  async pushCategories(creds, names, deadline) {
    let created = 0;
    for (const n of names) {
      if (deadline && Date.now() > deadline) break;
      const name = str(n).trim();
      if (!name) continue;
      const ensured = await nuvemshopEnsureCategory(creds, name);
      if (ensured.created) created++;
    }
    return created;
  },

  // Exclui TODOS os produtos da loja, respeitando o orçamento de tempo.
  // Se o tempo acabar, reporta quantos faltam para continuar no próximo clique.
  async wipe(creds, deadline) {
    const ids: string[] = [];
    for (let page = 1; page <= 50; page++) {
      const res = await nsFetchThrottled(
        `${NS_BASE}/${creds.siteId}/products?per_page=200&page=${page}&fields=id`,
        { headers: nsHeaders(creds.key) }
      );
      if (!res.ok) break;
      let list: unknown[] = [];
      try {
        const j = await res.json();
        list = Array.isArray(j) ? j : [];
      } catch {
        list = [];
      }
      if (!list.length) break;
      for (const p of list as Record<string, unknown>[]) {
        const id = str(p.id);
        if (id) ids.push(id);
      }
      if (list.length < 200) break;
    }

    let deleted = 0;
    let pending = 0;
    let timedOut = false;
    for (let i = 0; i < ids.length; i++) {
      if (deadline && Date.now() > deadline) {
        timedOut = true;
        pending = ids.length - i;
        break;
      }
      const r = await nsRequest(creds, "DELETE", `/products/${ids[i]}`);
      if (r.ok) deleted++;
    }
    return { deleted, pending, timedOut };
  },
};

// ===========================================================================
// MERCADO LIVRE
// ===========================================================================
const ML_BASE = "https://api.mercadolibre.com";

function mlHeaders(token: string): Record<string, string> {
  return { "Content-Type": "application/json", Authorization: `Bearer ${token}` };
}

const mercadoLivre: ChannelAdapter = {
  async test(creds) {
    if (!creds.siteId) throw new Error("Informe o ID do vendedor (Seller ID) em Canais de Vendas.");
    const res = await fetch(`${ML_BASE}/users/${creds.siteId}`, { headers: mlHeaders(creds.key) });
    if (!res.ok) {
      if (res.status === 401) {
        throw new Error(
          "O Mercado Livre recusou o Access Token (401). Gere um novo token no Mercado Livre Developers e cole por inteiro."
        );
      }
      if (res.status === 404) {
        throw new Error("O Mercado Livre não encontrou esse vendedor (404). Confira o Seller ID.");
      }
      throw new Error(`Mercado Livre ${res.status}: ${(await res.text()).slice(0, 300)}`);
    }
    return "OK";
  },

  async pull(creds) {
    const out: RemoteProduct[] = [];
    const ids: string[] = [];
    for (let offset = 0; offset < 1000; offset += 50) {
      const res = await fetch(
        `${ML_BASE}/users/${creds.siteId}/items/search?limit=50&offset=${offset}`,
        { headers: mlHeaders(creds.key) }
      );
      if (!res.ok) throw new Error(`Mercado Livre ${res.status}: ${(await res.text()).slice(0, 300)}`);
      const data = asObj(await res.json());
      const results = Array.isArray(data.results) ? (data.results as string[]) : [];
      ids.push(...results);
      if (results.length < 50) break;
    }

    for (let i = 0; i < ids.length; i += 20) {
      const chunk = ids.slice(i, i + 20);
      const res = await fetch(`${ML_BASE}/items?ids=${chunk.join(",")}`, {
        headers: mlHeaders(creds.key),
      });
      if (!res.ok) continue;
      const batch = (await res.json()) as Record<string, unknown>[];
      for (const entry of batch) {
        const body = asObj(entry.body);
        const id = str(body.id);
        if (!id) continue;
        const pictures = Array.isArray(body.pictures) ? (body.pictures as Record<string, unknown>[]) : [];
        const media = pictures
          .map((p) => str(p.secure_url || p.url))
          .filter(Boolean)
          .map((url) => ({ url, type: "image" }));
        if (!media.length && body.thumbnail) media.push({ url: str(body.thumbnail), type: "image" });

        let description = "";
        try {
          const dRes = await fetch(`${ML_BASE}/items/${id}/description`, { headers: mlHeaders(creds.key) });
          if (dRes.ok) description = str(asObj(await dRes.json()).plain_text);
        } catch {
          // descrição é opcional
        }

        out.push({
          externalId: id,
          name: str(body.title) || `Item ${id}`,
          description,
          price: num(body.price),
          currency: str(body.currency_id) || "BRL",
          stock: body.available_quantity != null ? num(body.available_quantity) : null,
          media,
          status: str(body.status) === "active" ? "active" : "inactive",
          sku: str(body.seller_custom_field) || null,
        });
      }
    }
    return out;
  },

  async push(creds, local, externalId) {
    const name = str(local.name) || "Produto";
    if (externalId) {
      const res = await fetch(`${ML_BASE}/items/${externalId}`, {
        method: "PUT",
        headers: mlHeaders(creds.key),
        body: JSON.stringify({ price: num(local.price), available_quantity: num(local.stock) }),
      });
      if (!res.ok) throw new Error(`Mercado Livre ${res.status}: ${(await res.text()).slice(0, 200)}`);
      return externalId;
    }
    let categoryId = "";
    try {
      const pRes = await fetch(
        `${ML_BASE}/sites/MLB/category_predictor/predict?title=${encodeURIComponent(name)}`,
        { headers: mlHeaders(creds.key) }
      );
      if (pRes.ok) categoryId = str(asObj(await pRes.json()).category_id);
    } catch {
      // segue sem categoria prevista
    }
    if (!categoryId) {
      throw new Error(
        "O Mercado Livre não conseguiu prever a categoria deste produto automaticamente — publique-o manualmente uma vez para vincular a categoria."
      );
    }
    const res = await fetch(`${ML_BASE}/items`, {
      method: "POST",
      headers: mlHeaders(creds.key),
      body: JSON.stringify({
        title: name,
        category_id: categoryId,
        price: num(local.price),
        currency_id: "BRL",
        available_quantity: num(local.stock),
        buying_mode: "buy_it_now",
        condition: "new",
        listing_type_id: "gold_special",
      }),
    });
    if (!res.ok) throw new Error(`Mercado Livre ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const created = asObj(await res.json());
    const newId = str(created.id);
    const desc = str(local.description);
    if (newId && desc) {
      try {
        await fetch(`${ML_BASE}/items/${newId}/description`, {
          method: "POST",
          headers: mlHeaders(creds.key),
          body: JSON.stringify({ plain_text: desc }),
        });
      } catch {
        // descrição é opcional
      }
    }
    return newId;
  },
};

// ===========================================================================
// SHOPEE (Open Platform) — exige credenciais de parceiro + assinatura HMAC
// ===========================================================================
const SHOPEE_BASE = "https://partner.shopeemobile.com";

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

interface ShopeeCreds {
  partnerId: string;
  partnerKey: string;
  shopId: string;
  accessToken: string;
}

function parseShopeeCreds(creds: ChannelCreds): ShopeeCreds {
  const raw = creds.key.trim();
  if (raw.startsWith("{")) {
    const obj = asObj(JSON.parse(raw));
    const parsed: ShopeeCreds = {
      partnerId: str(obj.partner_id),
      partnerKey: str(obj.partner_key),
      shopId: str(obj.shop_id || creds.siteId),
      accessToken: str(obj.access_token),
    };
    if (!parsed.partnerId || !parsed.partnerKey || !parsed.shopId || !parsed.accessToken) {
      throw new Error(
        "Credenciais da Shopee incompletas. Cole o JSON com partner_id, partner_key, shop_id e access_token."
      );
    }
    return parsed;
  }
  throw new Error(
    "A Shopee exige as credenciais do app aprovado (partner_id, partner_key, shop_id e access_token). Cole-as em formato JSON no campo do token, em Canais de Vendas."
  );
}

async function shopeeCall(
  sc: ShopeeCreds,
  path: string,
  extraParams: Record<string, string> = {}
): Promise<Record<string, unknown>> {
  const timestamp = Math.floor(Date.now() / 1000);
  const baseString = `${sc.partnerId}${path}${timestamp}${sc.accessToken}${sc.shopId}`;
  const sign = await hmacSha256Hex(sc.partnerKey, baseString);
  const params = new URLSearchParams({
    partner_id: sc.partnerId,
    timestamp: String(timestamp),
    access_token: sc.accessToken,
    shop_id: sc.shopId,
    sign,
    ...extraParams,
  });
  const res = await fetch(`${SHOPEE_BASE}${path}?${params.toString()}`, { method: "GET" });
  const data = asObj(await res.json());
  if (data.error) {
    throw new Error(`Shopee: ${str(data.message || data.error)}`);
  }
  return asObj(data.response);
}

const shopee: ChannelAdapter = {
  async test(creds) {
    const sc = parseShopeeCreds(creds);
    await shopeeCall(sc, "/api/v2/shop/get_shop_info");
    return "OK";
  },

  async pull(creds) {
    const sc = parseShopeeCreds(creds);
    const out: RemoteProduct[] = [];
    let offset = 0;
    for (let page = 0; page < 20; page++) {
      const resp = await shopeeCall(sc, "/api/v2/product/get_item_list", {
        offset: String(offset),
        page_size: "50",
        item_status: "NORMAL",
      });
      const items = Array.isArray(resp.item) ? (resp.item as Record<string, unknown>[]) : [];
      if (!items.length) break;
      const ids = items.map((it) => str(it.item_id)).filter(Boolean);
      if (ids.length) {
        const info = await shopeeCall(sc, "/api/v2/product/get_item_base_info", {
          item_id_list: ids.join(","),
        });
        const detail = Array.isArray(info.item_list) ? (info.item_list as Record<string, unknown>[]) : [];
        for (const p of detail) {
          const priceArr = Array.isArray(p.price_info) ? (p.price_info as Record<string, unknown>[]) : [];
          const priceInfo = asObj(priceArr[0]);
          const stockInfo = asObj(p.stock_info_v2);
          const sellerArr = Array.isArray(stockInfo.seller_stock)
            ? (stockInfo.seller_stock as Record<string, unknown>[])
            : [];
          const sellerStock = asObj(sellerArr[0]);
          const image = asObj(p.image);
          const imageList = Array.isArray(image.image_url_list)
            ? (image.image_url_list as string[])
            : [];
          out.push({
            externalId: str(p.item_id),
            name: str(p.item_name) || `Item ${p.item_id}`,
            description: str(p.description),
            price: num(priceInfo.current_price),
            currency: str(priceInfo.currency) || "BRL",
            stock: sellerStock.stock != null ? num(sellerStock.stock) : null,
            media: imageList.filter(Boolean).map((url) => ({ url, type: "image" })),
            status: str(p.item_status) === "NORMAL" ? "active" : "inactive",
            sku: str(p.item_sku) || null,
          });
        }
      }
      if (resp.has_next_page === false) break;
      offset = num(resp.next_offset);
    }
    return out;
  },

  async push() {
    throw new Error(
      "O envio de produtos para a Shopee precisa de categoria e logística específicas do app aprovado. Conclua a primeira publicação no painel da Shopee."
    );
  },
};

// ===========================================================================
// BLING (ERP) — API v3, OAuth 2.0
// O acesso autorizado fica criptografado DENTRO do canal (channel_sites), no
// mesmo registro do canal "Bling". O access_token dura ~1 hora, então ele é
// renovado automaticamente com o refresh_token antes de cada envio.
// ===========================================================================
const BLING_BASE = "https://api.bling.com.br/Api/v3";
const BLING_TOKEN_URL = "https://www.bling.com.br/Api/v3/oauth/token";

interface BlingCreds {
  clientId: string;
  clientSecret: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

function parseBlingSecret(plain: string, clientId: string): BlingCreds {
  const empty: BlingCreds = {
    clientId,
    clientSecret: "",
    accessToken: "",
    refreshToken: "",
    expiresAt: 0,
  };
  const text = str(plain).trim();
  if (!text) return empty;
  if (text.startsWith("{")) {
    try {
      const obj = asObj(JSON.parse(text));
      return {
        clientId: str(obj.client_id) || clientId,
        clientSecret: str(obj.client_secret),
        accessToken: str(obj.access_token),
        refreshToken: str(obj.refresh_token),
        expiresAt: num(obj.expires_at),
      };
    } catch {
      // credencial quebrada: trata como texto puro
    }
  }
  return { ...empty, clientSecret: text };
}

function serializeBlingCreds(creds: BlingCreds): string {
  return JSON.stringify({
    client_id: creds.clientId,
    client_secret: creds.clientSecret,
    access_token: creds.accessToken,
    refresh_token: creds.refreshToken,
    expires_at: creds.expiresAt,
  });
}

async function encryptText(plain: string): Promise<string> {
  const key = await getEncKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(plain)
  );
  const combined = new Uint8Array(iv.length + cipher.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(cipher), iv.length);
  let bin = "";
  for (let i = 0; i < combined.length; i++) bin += String.fromCharCode(combined[i]);
  return btoa(bin);
}

async function decryptText(enc: string): Promise<string> {
  const key = await getEncKey();
  const raw = b64ToBytes(enc);
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: raw.slice(0, 12) },
    key,
    raw.slice(12)
  );
  return new TextDecoder().decode(plain);
}

function blingMessage(status: number, text: string): string {
  let detail = text.slice(0, 300);
  try {
    const parsed = asObj(JSON.parse(text));
    const err = asObj(parsed.error);
    const message = str(err.message || err.description || parsed.message);
    if (message) detail = message;
  } catch {
    // mantém o texto cru
  }
  if (status === 401) {
    return `O Bling recusou o acesso (401). Reconecte o canal Bling para gerar um novo acesso. Detalhe: ${detail}`;
  }
  if (status === 404) {
    return `O Bling não encontrou o registro (404). Detalhe: ${detail}`;
  }
  return `Bling ${status}: ${detail}`;
}

interface BlingCtx {
  admin: SupabaseClient;
  rowId: number;
  creds: BlingCreds;
}

async function loadBlingCtx(creds: ChannelCreds): Promise<BlingCtx> {
  const admin = creds.admin;
  if (!admin) throw new Error("Backend indisponível para falar com o Bling.");
  const channelId = num(creds.channelId);
  let query = admin.from("channel_sites").select("id, site_id, api_key_encrypted");
  query = channelId > 0
    ? query.eq("id", channelId)
    : query
        .eq("channel_type", "sales")
        .eq("channel_key", "bling")
        .order("is_primary", { ascending: false })
        .order("id", { ascending: true })
        .limit(1);
  const { data } = await query.maybeSingle();
  if (!data) throw new Error("Canal Bling não encontrado no Backend.");
  const rowId = num(data.id);
  const enc = (data.api_key_encrypted as string | null) || null;
  let plain = "";
  if (enc) {
    try {
      plain = await decryptText(enc);
    } catch {
      plain = "";
    }
  }
  return { admin, rowId, creds: parseBlingSecret(plain, str(data.site_id)) };
}

async function persistBling(ctx: BlingCtx, next: BlingCreds): Promise<void> {
  await ctx.admin
    .from("channel_sites")
    .update({
      api_key_encrypted: await encryptText(serializeBlingCreds(next)),
      updated_at: new Date().toISOString(),
    })
    .eq("id", ctx.rowId);
}

async function ensureBlingToken(ctx: BlingCtx, force = false): Promise<BlingCreds> {
  const current = ctx.creds;
  if (!force && current.accessToken && current.expiresAt - Date.now() > 120000) return current;
  if (!current.refreshToken) {
    throw new Error(
      "O Bling ainda não foi autorizado neste canal. Abra o canal Bling, gere o link de autorização, autorize e cole o código."
    );
  }
  const res = await fetchT(BLING_TOKEN_URL, {
    method: "POST",
    headers: {
      Authorization: `Basic ${btoa(`${current.clientId}:${current.clientSecret}`)}`,
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: current.refreshToken,
    }).toString(),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(blingMessage(res.status, text));
  let data: Record<string, unknown> = {};
  try {
    data = asObj(JSON.parse(text));
  } catch {
    data = {};
  }
  const accessToken = str(data.access_token);
  if (!accessToken) throw new Error(`O Bling não devolveu o token de acesso. ${text.slice(0, 200)}`);
  const next: BlingCreds = {
    ...current,
    accessToken,
    refreshToken: str(data.refresh_token) || current.refreshToken,
    expiresAt: Date.now() + (num(data.expires_in) || 3600) * 1000,
  };
  ctx.creds = next;
  await persistBling(ctx, next);
  return next;
}

async function blingCall(
  ctx: BlingCtx,
  method: string,
  path: string,
  body?: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const run = (token: string): Promise<Response> =>
    fetchT(`${BLING_BASE}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });

  let creds = await ensureBlingToken(ctx);
  let res = await run(creds.accessToken);
  let text = await res.text();
  if (res.status === 401) {
    creds = await ensureBlingToken(ctx, true);
    res = await run(creds.accessToken);
    text = await res.text();
  }
  if (!res.ok) throw new Error(blingMessage(res.status, text));
  try {
    return asObj(JSON.parse(text));
  } catch {
    return {};
  }
}

// Depósito padrão do Bling (lido uma vez por execução) para acertar o estoque.
let blingDepositId: number | null = null;

async function blingSetStock(ctx: BlingCtx, productId: string, quantity: number): Promise<void> {
  if (!blingDepositId) {
    const dep = await blingCall(ctx, "GET", "/depositos");
    const list = Array.isArray(dep.data) ? (dep.data as Record<string, unknown>[]) : [];
    const preferred = list.find((d) => d.padrao === true) || list[0];
    blingDepositId = num(asObj(preferred).id) || null;
  }
  if (!blingDepositId) return;
  await blingCall(ctx, "POST", "/estoques", {
    produto: { id: Number(productId) },
    operacao: "B",
    quantidade: quantity,
    deposito: { id: blingDepositId },
  });
}

// ---------------------------------------------------------------------------
// CATEGORIAS DO BLING
// As categorias locais são espelhadas no Bling no momento do envio: procuramos
// a categoria pelo nome e, se ela não existir, criamos. O mapa fica em cache
// por execução para não reler a lista a cada produto do lote.
// ---------------------------------------------------------------------------
let blingCategoryMap: Map<string, number> | null = null;

interface BlingCategoryRaw {
  id?: unknown;
  descricao?: unknown;
  nome?: unknown;
  children?: unknown;
  filhos?: unknown;
}

function flattenBlingCategories(list: BlingCategoryRaw[], out: Map<string, number>): void {
  for (const c of list) {
    const id = num(c.id);
    const name = str(c.descricao || c.nome).trim().toLowerCase();
    if (id && name) out.set(name, id);
    const kids = Array.isArray(c.children)
      ? (c.children as BlingCategoryRaw[])
      : Array.isArray(c.filhos)
        ? (c.filhos as BlingCategoryRaw[])
        : [];
    if (kids.length) flattenBlingCategories(kids, out);
  }
}

async function blingLoadCategories(ctx: BlingCtx): Promise<Map<string, number>> {
  if (blingCategoryMap) return blingCategoryMap;
  const map = new Map<string, number>();
  try {
    for (let page = 1; page <= 10; page++) {
      const res = await blingCall(ctx, "GET", `/categorias/produtos?pagina=${page}&limite=100`);
      const list = Array.isArray(res.data) ? (res.data as BlingCategoryRaw[]) : [];
      if (!list.length) break;
      flattenBlingCategories(list, map);
      if (list.length < 100) break;
    }
  } catch {
    // sem a lista, o produto segue sem categoria
  }
  blingCategoryMap = map;
  return map;
}

/** Garante a categoria no Bling (cria se faltar) e devolve o id remoto. */
async function blingEnsureCategory(ctx: BlingCtx, name: string): Promise<number | null> {
  const target = str(name).trim();
  if (!target) return null;
  const key = target.toLowerCase();
  const map = await blingLoadCategories(ctx);
  const found = map.get(key);
  if (found) return found;
  try {
    const created = await blingCall(ctx, "POST", "/categorias/produtos", {
      descricao: target.slice(0, 120),
    });
    const id = num(asObj(created.data).id) || null;
    if (id) map.set(key, id);
    return id;
  } catch {
    return null;
  }
}

// Quantas vezes o Bling recusou o formato com variações e o produto precisou
// ser enviado como simples (reportado no resultado do envio).
let blingVariationFallbacks = 0;

// ---------------------------------------------------------------------------
// PEDIDOS DE VENDA
// Pedido aprovado no site vira pedido de venda no Bling. O vínculo entre o
// pedido local e o pedido do Bling fica em `settings` (chave/valor), para não
// criar tabela nova e para não duplicar o pedido quando o envio é repetido.
// ---------------------------------------------------------------------------
const BLING_PUSHABLE_ORDER_STATUSES = ["paid", "processing", "shipped"];

async function readSettingsJson(admin: SupabaseClient, key: string): Promise<Record<string, string>> {
  try {
    const { data } = await admin.from("settings").select("value").eq("key", key).maybeSingle();
    if (!data?.value) return {};
    const parsed = JSON.parse(str(data.value));
    return parsed && typeof parsed === "object" ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

async function writeSettingsJson(
  admin: SupabaseClient,
  key: string,
  value: Record<string, string>
): Promise<void> {
  const payload = JSON.stringify(value);
  const { data: existing } = await admin.from("settings").select("key").eq("key", key).maybeSingle();
  if (existing) {
    await admin.from("settings").update({ value: payload, updated_at: new Date().toISOString() }).eq("key", key);
  } else {
    await admin.from("settings").insert({ key, value: payload });
  }
}

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Procura (e se preciso cria) o contato do pedido no Bling. */
async function blingEnsureContact(
  ctx: BlingCtx,
  cache: Map<string, number>,
  info: { name: string; email: string; phone: string }
): Promise<number | null> {
  const name = info.name.trim() || "Cliente site";
  const email = info.email.trim();
  const cacheKey = `${email.toLowerCase()}|${name.toLowerCase()}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  // Evita contatos repetidos: pesquisa pelo e-mail antes de criar.
  if (email) {
    try {
      const found = await blingCall(
        ctx,
        "GET",
        `/contatos?pesquisa=${encodeURIComponent(email)}&limite=5`
      );
      const list = Array.isArray(found.data) ? (found.data as Record<string, unknown>[]) : [];
      const match = list.find((c) => str(c.email).toLowerCase() === email.toLowerCase());
      const foundId = num(asObj(match).id);
      if (foundId) {
        cache.set(cacheKey, foundId);
        return foundId;
      }
    } catch {
      // segue para o cadastro
    }
  }

  const body: Record<string, unknown> = { nome: name.slice(0, 120), tipo: "F", situacao: "A" };
  if (email) body.email = email;
  if (info.phone) body.telefone = info.phone.slice(0, 20);
  try {
    const created = await blingCall(ctx, "POST", "/contatos", body);
    const id = num(asObj(created.data).id) || null;
    if (id) cache.set(cacheKey, id);
    return id;
  } catch {
    return null;
  }
}

interface BlingOrderOutcome {
  sent: number;
  skipped: number;
  failed: number;
  pending: number;
  timedOut: boolean;
  lastError: string | null;
  details: { order_id: number; ok: boolean; message: string }[];
}

async function blingPushOrders(
  ctx: BlingCtx,
  admin: SupabaseClient,
  opts: { orderIds: number[]; channelId: number; deadline?: number; force?: boolean }
): Promise<BlingOrderOutcome> {
  const out: BlingOrderOutcome = {
    sent: 0,
    skipped: 0,
    failed: 0,
    pending: 0,
    timedOut: false,
    lastError: null,
    details: [],
  };

  const linksKey = `bling_order_links:${opts.channelId || "default"}`;
  const links = await readSettingsJson(admin, linksKey);

  let query = admin
    .from("order_headers")
    .select("id, status, recipient, customer_notes, subtotal_items, shipping_total, discount_price");
  if (opts.orderIds.length > 0) {
    query = query.in("id", opts.orderIds);
  } else {
    query = query
      .in("status", BLING_PUSHABLE_ORDER_STATUSES)
      .order("created_at", { ascending: true })
      .limit(40);
  }
  const { data: orderRows, error: orderErr } = await query;
  if (orderErr) throw orderErr;
  const orders = (orderRows || []) as Record<string, unknown>[];
  if (!orders.length) return out;

  const orderIds = orders.map((o) => num(o.id)).filter(Boolean);
  const { data: itemRows } = await admin
    .from("order_items")
    .select("order_id, product_id, product_name, quantity, unit_price, final_price, sku_label")
    .in("order_id", orderIds);
  const itemsByOrder = new Map<number, Record<string, unknown>[]>();
  for (const it of (itemRows || []) as Record<string, unknown>[]) {
    const oid = num(it.order_id);
    if (!itemsByOrder.has(oid)) itemsByOrder.set(oid, []);
    itemsByOrder.get(oid)!.push(it);
  }

  // Vínculo produto local -> produto no Bling (por canal, se houver).
  const productIds = Array.from(
    new Set(
      ((itemRows || []) as Record<string, unknown>[])
        .map((it) => num(it.product_id))
        .filter((v) => v > 0)
    )
  );
  const blingProductIds = new Map<number, string>();
  if (productIds.length > 0) {
    let linkQuery = admin.from("product_channel_links").select("product_id, external_id");
    linkQuery = opts.channelId > 0
      ? linkQuery.eq("channel_id", opts.channelId)
      : linkQuery.eq("channel_key", "bling");
    const { data: linkRows } = await linkQuery.in("product_id", productIds);
    for (const row of (linkRows || []) as { product_id: number; external_id: string }[]) {
      const pid = num(row.product_id);
      const ext = str(row.external_id);
      if (pid && ext) blingProductIds.set(pid, ext);
    }
    const { data: productRows } = await admin
      .from("product_items")
      .select("id, external_id")
      .in("id", productIds)
      .eq("external_source", "bling");
    for (const row of (productRows || []) as { id: number; external_id: string | null }[]) {
      const pid = num(row.id);
      const ext = str(row.external_id);
      if (pid && ext && !blingProductIds.has(pid)) blingProductIds.set(pid, ext);
    }
  }

  const contactCache = new Map<string, number>();
  let changed = false;

  for (const order of orders) {
    if (opts.deadline && Date.now() > opts.deadline) {
      out.timedOut = true;
      break;
    }
    const orderId = num(order.id);
    if (!orderId) continue;

    const already = links[String(orderId)];
    if (already && !opts.force) {
      out.skipped++;
      out.details.push({ order_id: orderId, ok: true, message: `Já enviado (Bling #${already}).` });
      continue;
    }

    const items = itemsByOrder.get(orderId) || [];
    if (!items.length) {
      out.skipped++;
      out.details.push({ order_id: orderId, ok: false, message: "Pedido sem itens." });
      continue;
    }

    const itens: Record<string, unknown>[] = [];
    let missing: string | null = null;
    for (const it of items) {
      const pid = num(it.product_id);
      const external = pid ? blingProductIds.get(pid) : "";
      if (!external) {
        missing = str(it.product_name) || `produto #${it.product_id}`;
        break;
      }
      const qty = Math.max(1, num(it.quantity));
      const unit = num(it.final_price != null ? it.final_price : it.unit_price);
      itens.push({ produto: { id: Number(external) }, quantidade: qty, valor: unit });
    }
    if (missing) {
      out.failed++;
      out.lastError = `Pedido #${orderId}: o produto "${missing}" ainda não foi enviado ao Bling.`;
      out.details.push({ order_id: orderId, ok: false, message: out.lastError });
      continue;
    }

    const total = itens.reduce((acc, it) => acc + num(it.quantidade) * num(it.valor), 0);
    if (total <= 0) {
      out.skipped++;
      out.details.push({ order_id: orderId, ok: false, message: "Pedido com valor zero." });
      continue;
    }

    const recipient = asObj(order.recipient);
    const contactId = await blingEnsureContact(ctx, contactCache, {
      name: str(recipient.name),
      email: str(recipient.email),
      phone: str(recipient.phone),
    });
    if (!contactId) {
      out.failed++;
      out.lastError = `Pedido #${orderId}: não foi possível cadastrar o contato no Bling.`;
      out.details.push({ order_id: orderId, ok: false, message: out.lastError });
      continue;
    }

    const payload: Record<string, unknown> = {
      data: todayISO(),
      contato: { id: contactId },
      itens,
      parcelas: [{ valor: Number(total.toFixed(2)), dataVencimento: todayISO() }],
    };
    const notes = [str(order.customer_notes), `Pedido do site #${orderId}`]
      .filter(Boolean)
      .join(" | ");
    if (notes) payload.observacoes = notes.slice(0, 1000);

    try {
      const created = await blingCall(ctx, "POST", "/pedidos/vendas", payload);
      const blingId = str(asObj(created.data).id);
      if (!blingId) throw new Error("O Bling aceitou a chamada mas não devolveu o número do pedido.");
      links[String(orderId)] = blingId;
      changed = true;
      out.sent++;
      out.details.push({ order_id: orderId, ok: true, message: `Pedido criado no Bling (#${blingId}).` });
    } catch (e) {
      out.failed++;
      out.lastError = e instanceof Error ? e.message : String(e);
      out.details.push({ order_id: orderId, ok: false, message: out.lastError });
    }
  }

  if (changed) await writeSettingsJson(admin, linksKey, links);
  return out;
}

const bling: ChannelAdapter = {
  async test(creds) {
    const ctx = await loadBlingCtx(creds);
    await blingCall(ctx, "GET", "/produtos?limite=1");
    return "OK";
  },

  async pull(creds) {
    const ctx = await loadBlingCtx(creds);
    const out: RemoteProduct[] = [];
    for (let page = 1; page <= 10; page++) {
      const res = await blingCall(ctx, "GET", `/produtos?pagina=${page}&limite=100`);
      const list = Array.isArray(res.data) ? (res.data as Record<string, unknown>[]) : [];
      if (!list.length) break;
      for (const p of list) {
        const id = str(p.id);
        if (!id) continue;
        const situacao = str(p.situacao).toUpperCase();
        const stockRaw = p.estoque;
        const stock = stockRaw == null
          ? null
          : typeof stockRaw === "object"
            ? num(asObj(stockRaw).saldoVirtualTotal)
            : num(stockRaw);
        out.push({
          externalId: id,
          name: str(p.nome) || `Produto ${id}`,
          description: str(p.descricaoCurta || p.descricaoComplementar),
          price: num(p.preco),
          currency: "BRL",
          stock,
          media: [],
          status: situacao === "A" ? "active" : "inactive",
          sku: str(p.codigo) || null,
        });
      }
      if (list.length < 100) break;
    }
    return out;
  },

  async push(creds, local, externalId) {
    const ctx = await loadBlingCtx(creds);
    const name = str(local.name) || "Produto";
    const description = str(local.description).trim();
    const reference = str(local.reference).trim();

    const body: Record<string, unknown> = {
      nome: name.slice(0, 120),
      tipo: "P",
      situacao: local.status === "active" ? "A" : "I",
      formato: "S",
      unidade: "UN",
      preco: num(local.price),
    };
    if (reference) body.codigo = reference;
    if (description) body.descricaoCurta = description.slice(0, 200);
    const weight = num(local.weight_kg);
    if (weight > 0) {
      body.pesoLiquido = weight;
      body.pesoBruto = weight;
    }

    // Categoria local espelhada como categoria do Bling (cria se não existir).
    const categoryName = str(local.__category_name).trim();
    if (categoryName) {
      const categoryId = await blingEnsureCategory(ctx, categoryName);
      if (categoryId) body.categoria = { id: categoryId };
    }

    // VARIAÇÕES + SKUs: cada combinação local vira uma variação do produto pai,
    // com o seu próprio código (SKU), preço e situação. Só montamos o formato
    // com variações quando TODAS as combinações têm a mesma quantidade de
    // opções das variações cadastradas (senão o Bling recusa o vínculo).
    const rawVariants = local.__variants;
    const localVariants = Array.isArray(rawVariants)
      ? (rawVariants as { name?: unknown; options?: unknown[] }[])
      : [];
    const rawSkus = local.__skus;
    const localSkus = Array.isArray(rawSkus)
      ? (rawSkus as { label?: unknown; options?: unknown[]; price?: unknown; stock?: unknown }[])
      : [];
    const variationPayload: Record<string, unknown>[] = [];
    if (localVariants.length > 0 && localSkus.length > 0) {
      for (const s of localSkus) {
        const opts = Array.isArray(s.options) ? s.options.map((o) => str(o).trim()).filter(Boolean) : [];
        if (opts.length !== localVariants.length) {
          variationPayload.length = 0;
          break;
        }
        const label = str(s.label).trim() || opts.join(" / ");
        const code = (str(s.label).trim() || `${reference || name}-${opts.join("-")}`).slice(0, 60);
        variationPayload.push({
          nome: label.slice(0, 100),
          codigo: code,
          preco: num(s.price != null ? s.price : local.price),
          situacao: local.status === "active" ? "A" : "I",
          tipo: "P",
          formato: "S",
        });
      }
    }
    const hasVariations = variationPayload.length > 0;
    if (hasVariations) {
      body.formato = "V";
      body.variacoes = variationPayload;
    }

    const media = Array.isArray(local.media) ? (local.media as { url?: string }[]) : [];
    const imageUrl = media
      .map((m) => str(m.url))
      .filter((u) => /^https:\/\//i.test(u))[0];

    let productId = externalId ? str(externalId) : "";
    const sendProduct = async (payload: Record<string, unknown>): Promise<string> => {
      if (productId) {
        await blingCall(ctx, "PUT", `/produtos/${productId}`, payload);
        return productId;
      }
      const toCreate = { ...payload };
      if (imageUrl) toCreate.imagem = [{ link: imageUrl }];
      const created = await blingCall(ctx, "POST", "/produtos", toCreate);
      const newId = str(asObj(created.data).id);
      if (!newId) {
        throw new Error(`Bling: produto criado sem id. ${JSON.stringify(created).slice(0, 180)}`);
      }
      return newId;
    };

    try {
      productId = await sendProduct(body);
    } catch (e) {
      // Alguns aplicativos do Bling não aceitam o bloco de variações. Nesse caso
      // o produto é enviado como simples (não se perde o cadastro) e o ocorrido
      // é contabilizado para aparecer no resultado do envio.
      if (!hasVariations) throw e;
      const simple: Record<string, unknown> = { ...body, formato: "S" };
      delete simple.variacoes;
      productId = await sendProduct(simple);
      blingVariationFallbacks++;
    }

    // Estoque é um recurso separado no Bling; se falhar, o produto já foi salvo.
    // Com variações, o saldo é controlado por variação — não mexemos no pai.
    if (local.stock != null && !hasVariations) {
      try {
        await blingSetStock(ctx, productId, num(local.stock));
      } catch {
        // o estoque é secundário no envio
      }
    }
    return productId;
  },

  async pushCategories(creds, names, deadline) {
    const ctx = await loadBlingCtx(creds);
    const before = (await blingLoadCategories(ctx)).size;
    for (const n of names) {
      if (deadline && Date.now() > deadline) break;
      await blingEnsureCategory(ctx, str(n));
    }
    return Math.max(0, (blingCategoryMap?.size || 0) - before);
  },
};

const ADAPTERS: Record<string, ChannelAdapter> = {
  nuvemshop,
  mercadolivre: mercadoLivre,
  shopee,
  bling,
};

// ---------------------------------------------------------------------------
// Vínculos produto × canal (tabela `product_channel_links`).
// Um mesmo produto pode estar ligado ao Wix E ao Nuvemshop ao mesmo tempo;
// o par `product_items.external_source/external_id` continua sendo o vínculo
// "principal" (o do canal de origem), e nunca é sobrescrito por outro canal.
// ---------------------------------------------------------------------------
async function readChannelLinks(
  admin: SupabaseClient,
  channelKey: string,
  productIds: number[],
  channelId = 0
): Promise<Map<number, string>> {
  const map = new Map<number, string>();
  if (!productIds.length) return map;
  try {
    // Quando a execução é de UM canal específico, o vínculo é lido por canal.
    // Sem esse filtro o produto trocava de identificador entre lojas da mesma
    // plataforma (ex.: "Wix invistatop" x "Wix olxshop").
    let q = admin
      .from("product_channel_links")
      .select("product_id, external_id")
      .in("product_id", productIds);
    q = channelId > 0 ? q.eq("channel_id", channelId) : q.eq("channel_key", channelKey);
    const { data } = await q;
    for (const row of (data || []) as { product_id: number; external_id: string }[]) {
      const pid = num(row.product_id);
      const ext = str(row.external_id);
      if (pid && ext) map.set(pid, ext);
    }
  } catch {
    // sem vínculo salvo: o produto será criado no canal
  }
  return map;
}

async function saveChannelLink(
  admin: SupabaseClient,
  productId: number,
  channelKey: string,
  externalId: string,
  channelId = 0
): Promise<void> {
  if (!productId || !externalId) return;
  try {
    // O vínculo é único POR CANAL — o mesmo produto pode estar em duas lojas da
    // mesma plataforma. Por isso não usamos upsert numa chave fixa: procuramos
    // o vínculo deste canal e só então inserimos/atualizamos.
    let query = admin
      .from("product_channel_links")
      .select("id")
      .eq("product_id", productId);
    query = channelId > 0 ? query.eq("channel_id", channelId) : query.eq("channel_key", channelKey).is("channel_id", null);
    const { data: existing } = await query.maybeSingle();

    if (existing?.id) {
      await admin
        .from("product_channel_links")
        .update({ external_id: externalId, updated_at: new Date().toISOString() })
        .eq("id", existing.id);
      return;
    }

    const row: Record<string, unknown> = {
      product_id: productId,
      channel_key: channelKey,
      external_id: externalId,
      updated_at: new Date().toISOString(),
    };
    // Guarda a qual CANAL (loja) o produto pertence.
    if (channelId > 0) row.channel_id = channelId;
    await admin.from("product_channel_links").insert(row);
  } catch {
    // o vínculo é importante, mas não deve derrubar o envio já concluído
  }
}

// ===========================================================================
// Importação (pull) e envio (push)
// ===========================================================================
async function upsertRemoteProducts(
  admin: SupabaseClient,
  channelKey: string,
  remote: RemoteProduct[],
  storeCode?: string,
  channelId = 0
): Promise<{ inserted: number; updated: number; skipped: number; reconciled: number }> {
  let inserted = 0;
  let updated = 0;
  let skipped = 0;
  let reconciled = 0;

  for (const r of remote) {
    if (!r.externalId) {
      skipped++;
      continue;
    }

    let matchId: number | null = null;
    const { data: byLink } = await admin
      .from("product_items")
      .select("id")
      .eq("external_source", channelKey)
      .eq("external_id", r.externalId)
      .maybeSingle();
    if (byLink?.id) matchId = byLink.id as number;

    // Conciliacao por SKU: casa com a referencia do produto quando nao ha vinculo salvo.
    if (!matchId && r.sku) {
      const { data: bySku } = await admin
        .from("product_items")
        .select("id")
        .eq("reference", r.sku)
        .limit(2);
      if (bySku && bySku.length === 1) {
        matchId = bySku[0].id as number;
        reconciled++;
      }
    }

    const payload: Record<string, unknown> = {
      name: r.name,
      description: r.description || null,
      price: r.price,
      currency: r.currency,
      stock: r.stock,
      media: r.media.length ? r.media : [],
      status: r.status,
      external_source: channelKey,
      external_id: r.externalId,
      external_updated_at: new Date().toISOString(),
    };

    if (matchId) {
      const updatePayload: Record<string, unknown> = {
        ...remoteUpdatePayload(r, channelKey),
        updated_at: new Date().toISOString(),
      };
      const { error } = await admin
        .from("product_items")
        .update(updatePayload)
        .eq("id", matchId);
      if (error) throw error;
      await saveChannelLink(admin, matchId, channelKey, r.externalId, channelId);
      updated++;
    } else {
      if (r.sku) payload.reference = r.sku;
      if (storeCode) payload.store_code = storeCode;
      const { data: created, error } = await admin
        .from("product_items")
        .insert(payload)
        .select("id")
        .single();
      if (error) throw error;
      const newId = num(asObj(created).id);
      if (newId) await saveChannelLink(admin, newId, channelKey, r.externalId, channelId);
      inserted++;
    }
  }
  return { inserted, updated, skipped, reconciled };
}

async function pushLocalProducts(
  admin: SupabaseClient,
  channelKey: string,
  adapter: ChannelAdapter,
  creds: ChannelCreds,
  opts: {
    productId?: number;
    productIds?: number[];
    storeCode?: string;
    deadline?: number;
    channelId?: number;
  } = {}
): Promise<{
  created: number;
  updated: number;
  failed: number;
  skipped: number;
  total: number;
  pending: number;
  timedOut: boolean;
  lastError: string | null;
}> {
  const { productId, productIds, storeCode, deadline, channelId = 0 } = opts;
  let query = admin.from("product_items").select("*");
  if (productId) query = query.eq("id", productId);
  // Envio de uma lista escolhida na tela (ex.: só os produtos filtrados).
  if (!productId && productIds && productIds.length > 0) query = query.in("id", productIds);
  if (storeCode) query = query.eq("store_code", storeCode);
  const { data: locals } = await query;
  const list = (locals || []) as Record<string, unknown>[];
  let created = 0;
  let updated = 0;
  let failed = 0;
  let skipped = 0;
  let timedOut = false;
  let lastError: string | null = null;
  const channelFilters = await readChannelFilters(admin);

  // Nomes de categoria para levar junto do produto (só da loja ativa).
  let catQuery = admin.from("product_categories").select("id,name");
  if (storeCode) catQuery = catQuery.eq("store_code", storeCode);
  const { data: catRows } = await catQuery;
  const catMap = new Map<number, string>();
  for (const c of (catRows || []) as { id: number; name: string }[]) {
    catMap.set(num(c.id), str(c.name));
  }

  // Variacoes e SKUs por produto (para montar as variantes no canal).
  const ids = list.map((l) => num(l.id)).filter(Boolean);
  const variantsByProduct = new Map<number, Record<string, unknown>[]>();
  const skusByProduct = new Map<number, Record<string, unknown>[]>();
  if (ids.length) {
    const { data: vRows } = await admin
      .from("product_variants")
      .select("product_id,name,options,sort_order")
      .in("product_id", ids);
    for (const v of (vRows || []) as Record<string, unknown>[]) {
      const pid = num(v.product_id);
      if (!variantsByProduct.has(pid)) variantsByProduct.set(pid, []);
      variantsByProduct.get(pid)!.push(v);
    }
    const { data: sRows } = await admin
      .from("product_skus")
      .select("product_id,label,options,price,stock")
      .in("product_id", ids);
    for (const s of (sRows || []) as Record<string, unknown>[]) {
      const pid = num(s.product_id);
      if (!skusByProduct.has(pid)) skusByProduct.set(pid, []);
      skusByProduct.get(pid)!.push(s);
    }
  }

  // Entram no envio TODOS os produtos da loja ativa aprovados na matriz
  // Categoria × Canal — inclusive os que vieram de outro canal (ex.: Wix).
  // Antes, produto com vínculo de outro canal era descartado, e por isso o
  // envio terminava sempre com 0 item(ns).
  const eligible: Record<string, unknown>[] = [];
  for (const local of list) {
    const categoryId = local.category_id != null ? num(local.category_id) : null;
    if (!isCategoryAllowedByMatrix(channelFilters, channelKey, categoryId)) {
      skipped++;
      continue;
    }
    eligible.push(local);
  }

  // Ids que o produto já tem NESTE canal (ele pode estar no Wix e no Nuvemshop).
  const linksByProduct = await readChannelLinks(
    admin,
    channelKey,
    eligible.map((l) => num(l.id)).filter(Boolean),
    channelId
  );

  let idx = 0;
  for (; idx < eligible.length; idx++) {
    // Orçamento de tempo: ao se aproximar do limite, paramos e reportamos o que
    // ficou pendente — o usuário clica de novo e o envio continua de onde parou.
    if (deadline && Date.now() > deadline) {
      timedOut = true;
      break;
    }
    const local = eligible[idx];
    const pid = num(local.id);
    const legacySource = str(local.external_source);
    const legacyId = str(local.external_id);
    // 1º) id salvo para este canal; 2º) o vínculo principal, se for deste canal.
    const externalId =
      linksByProduct.get(pid) || (legacySource === channelKey ? legacyId || null : null);
    const enriched: Record<string, unknown> = {
      ...local,
      __category_name: local.category_id != null ? catMap.get(num(local.category_id)) || "" : "",
      __variants: variantsByProduct.get(pid) || [],
      __skus: skusByProduct.get(pid) || [],
    };
    try {
      const newId = await adapter.push(creds, enriched, externalId);
      if (newId) await saveChannelLink(admin, pid, channelKey, newId, channelId);
      const patch: Record<string, unknown> = { external_updated_at: new Date().toISOString() };
      // Só assume o vínculo principal quando ele está vazio ou já é deste canal.
      if (!legacySource || legacySource === channelKey) {
        patch.external_source = channelKey;
        patch.external_id = newId;
      }
      await admin.from("product_items").update(patch).eq("id", local.id);
      if (externalId) updated++;
      else created++;
    } catch (e) {
      failed++;
      lastError = e instanceof Error ? e.message : String(e);
    }
  }

  const pending = eligible.length - idx;
  return { created, updated, failed, skipped, total: eligible.length, pending, timedOut, lastError };
}

// Descobre se o produto do canal já existe aqui (por vínculo salvo ou por SKU).
async function findLocalMatch(
  admin: SupabaseClient,
  channelKey: string,
  externalId: string,
  sku: string | null
): Promise<{ id: number; name: string; match: "existing" | "reconciled" } | null> {
  const { data: byLink } = await admin
    .from("product_items")
    .select("id,name")
    .eq("external_source", channelKey)
    .eq("external_id", externalId)
    .maybeSingle();
  if (byLink?.id) return { id: num(byLink.id), name: str(byLink.name), match: "existing" };

  // Vínculo deste canal salvo na tabela de vínculos (produto também no Wix etc.).
  try {
    const { data: linkRows } = await admin
      .from("product_channel_links")
      .select("product_id")
      .eq("channel_key", channelKey)
      .eq("external_id", externalId)
      .limit(2);
    if (linkRows && linkRows.length === 1) {
      const pid = num((linkRows[0] as { product_id: number }).product_id);
      const { data: prod } = await admin.from("product_items").select("id,name").eq("id", pid).maybeSingle();
      if (prod?.id) return { id: num(prod.id), name: str(prod.name), match: "existing" };
    }
  } catch {
    // segue para a conciliação por SKU
  }
  if (sku) {
    const { data: bySku } = await admin
      .from("product_items")
      .select("id,name")
      .eq("reference", sku)
      .limit(2);
    if (bySku && bySku.length === 1) {
      return { id: num(bySku[0].id), name: str(bySku[0].name), match: "reconciled" };
    }
  }
  return null;
}

function remotePayload(r: RemoteProduct, channelKey: string): Record<string, unknown> {
  return {
    name: r.name,
    description: r.description || null,
    price: r.price,
    currency: r.currency,
    stock: r.stock,
    media: r.media.length ? r.media : [],
    status: r.status,
    external_source: channelKey,
    external_id: r.externalId,
    external_updated_at: new Date().toISOString(),
  };
}

// Na ATUALIZAÇÃO, NUNCA apaga dados locais que o canal não tem.
// Fotos e descrição locais são preciosos: se o canal veio sem imagem, as fotos
// atuais são mantidas (antes isso apagava as fotos do produto).
function remoteUpdatePayload(r: RemoteProduct, channelKey: string): Record<string, unknown> {
  const payload = remotePayload(r, channelKey);
  if (!r.media.length) delete payload.media;
  if (!r.description) delete payload.description;
  return payload;
}

interface SyncCounts {
  inserted: number;
  updated: number;
  pushed: number;
  failed: number;
  total: number;
}

async function logHistory(
  admin: SupabaseClient,
  channelKey: string,
  data: {
    scope: string;
    source: string;
    counts: SyncCounts;
    status: string;
    message?: string | null;
    triggeredBy?: string | null;
    action?: string | null;
    affectedTable?: string | null;
    pending?: number | null;
  }
): Promise<void> {
  try {
    await admin.from("sync_history").insert({
      channel_key: channelKey,
      scope: data.scope,
      source: data.source,
      inserted: data.counts.inserted,
      updated: data.counts.updated,
      pushed: data.counts.pushed,
      failed: data.counts.failed,
      total: data.counts.total,
      status: data.status,
      message: data.message ?? null,
      triggered_by: data.triggeredBy ?? null,
      action: data.action ?? null,
      affected_table: data.affectedTable ?? null,
      pending: data.pending ?? 0,
    });
  } catch {
    // histórico é best-effort
  }
}

const CHANNEL_LABELS: Record<string, string> = {
  nuvemshop: "Nuvemshop",
  shopee: "Shopee",
  mercadolivre: "Mercado Livre",
  bling: "Bling",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405);

  try {
    const admin = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const authClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const token = (req.headers.get("Authorization") || "").replace("Bearer ", "").trim();
    if (!token) return json({ error: "Não autorizado." }, 401);

    const { data: userData, error: userErr } = await authClient.auth.getUser(token);
    if (userErr || !userData?.user) return json({ error: "Não autorizado." }, 401);

    const { data: profile } = await admin
      .from("contacts")
      .select("role")
      .eq("user_id", userData.user.id)
      .maybeSingle();
    if (profile?.role !== "admin") return json({ error: "Acesso restrito a administradores." }, 403);

    const triggeredBy = userData.user.email || userData.user.id;
    const body = await req.json();
    const action = str(body.action || "status");
    const channelKey = str(body.channel_key || "");
    const storeCode = str(body.store_code || "");
    // Canal (loja) que está sincronizando. Fica gravado nos registros para que
    // as 5 tabelas fiquem separadas por canal, e não só por plataforma.
    const channelId = num(body.channel_id);

    if (action === "history") {
      const limit = Math.min(Math.max(Number(body.limit) || 100, 1), 500);
      let query = admin.from("sync_history").select("*").order("created_at", { ascending: false }).limit(limit);
      if (channelKey) query = query.eq("channel_key", channelKey);
      const { data, error } = await query;
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true, history: data || [] });
    }

    // Matriz de aprovação (Categoria × Canal) + hora da última sincronização
    // por canal. Não depende de credenciais, então fica antes do adapter.
    if (action === "filters") {
      const filters = await readChannelFilters(admin);
      const { data: hist } = await admin
        .from("sync_history")
        .select("channel_key, created_at")
        .order("created_at", { ascending: false })
        .limit(300);
      const lastSync: Record<string, string> = {};
      for (const row of (hist || []) as { channel_key: string; created_at: string }[]) {
        if (row.channel_key && !lastSync[row.channel_key]) lastSync[row.channel_key] = row.created_at;
      }
      return json({ ok: true, filters, last_sync: lastSync });
    }

    if (action === "save_filters") {
      const filters = asObj(body.filters);
      const value = JSON.stringify(filters);
      const { data: existing } = await admin
        .from("settings")
        .select("key")
        .eq("key", CHANNEL_FILTERS_KEY)
        .maybeSingle();
      if (existing) {
        const { error } = await admin
          .from("settings")
          .update({ value, updated_at: new Date().toISOString() })
          .eq("key", CHANNEL_FILTERS_KEY);
        if (error) return json({ error: error.message }, 500);
      } else {
        const { error } = await admin
          .from("settings")
          .insert({ key: CHANNEL_FILTERS_KEY, value });
        if (error) return json({ error: error.message }, 500);
      }
      return json({ ok: true, filters });
    }

    const adapter = ADAPTERS[channelKey];
    if (!adapter) return json({ error: "Canal não suportado." }, 400);

    const creds = await getChannelConfig(admin, channelKey, channelId);
    // O adaptador do Bling precisa do Backend e do id do canal para renovar o
    // token OAuth sozinho, sem pedir nada ao usuário.
    creds.admin = admin;
    creds.channelId = channelId;
    const label = CHANNEL_LABELS[channelKey] || channelKey;

    if (action === "status" || action === "test") {
      if (!creds.key) return json({ ok: false, configured: false, error: "Nenhuma chave salva para este canal." });
      try {
        await adapter.test(creds);
        return json({ ok: true, configured: true });
      } catch (e) {
        return json({ ok: false, configured: true, error: e instanceof Error ? e.message : "Falha ao conectar." });
      }
    }

    if (!creds.key) return json({ error: "Nenhuma chave salva. Configure em Canais de Vendas." }, 400);

    if (action === "pull") {
      const remote = await adapter.pull(creds);
      const r = await upsertRemoteProducts(admin, channelKey, remote, storeCode, channelId);
      const counts: SyncCounts = { inserted: r.inserted, updated: r.updated, pushed: 0, failed: 0, total: remote.length };
      await logHistory(admin, channelKey, {
        scope: "all",
        source: "manual",
        counts,
        status: "success",
        action: "receive",
        affectedTable: "products",
        message: `Importação da ${label} concluída (${r.reconciled} conciliado(s) por SKU).`,
        triggeredBy,
      });
      return json({ ok: true, ...counts, skipped: r.skipped, reconciled: r.reconciled });
    }

    // Prévia da importação: NÃO grava nada — devolve o que seria feito para
    // o usuário revisar (manter / atualizar / excluir) antes de confirmar.
    if (action === "preview_pull") {
      const remote = await adapter.pull(creds);
      const items: Record<string, unknown>[] = [];
      for (const r of remote) {
        const found = await findLocalMatch(admin, channelKey, r.externalId, r.sku);
        items.push({
          external_id: r.externalId,
          name: r.name,
          sku: r.sku,
          price: r.price,
          stock: r.stock,
          image: r.media[0]?.url || null,
          match: found ? found.match : "new",
          local_id: found?.id ?? null,
          local_name: found?.name ?? "",
          suggested: found ? "update" : "create",
        });
      }
      return json({ ok: true, items, total: remote.length });
    }

    // Aplica a revisão: cria, mantém, atualiza ou exclui conforme a decisão.
    if (action === "apply_pull") {
      const decisions = Array.isArray(body.decisions)
        ? (body.decisions as Record<string, unknown>[])
        : [];
      const remote = await adapter.pull(creds);
      const byId = new Map<string, RemoteProduct>();
      for (const r of remote) byId.set(r.externalId, r);

      let created = 0;
      let updated = 0;
      let kept = 0;
      let deleted = 0;
      let failed = 0;
      let skipped = 0;

      for (const d of decisions) {
        const extId = str(d.external_id);
        const act = str(d.action || "keep");
        const r = byId.get(extId);
        if (!r) {
          skipped++;
          continue;
        }
        const found = await findLocalMatch(admin, channelKey, extId, r.sku);
        try {
          if (act === "delete") {
            if (found) {
              await admin.from("product_items").delete().eq("id", found.id);
              deleted++;
            } else skipped++;
            continue;
          }
          const payload = remotePayload(r, channelKey);
          if (act === "keep") {
            if (found) {
              const { data: current } = await admin
                .from("product_items")
                .select("external_source")
                .eq("id", found.id)
                .maybeSingle();
              const currentSource = str(asObj(current).external_source);
              const patch: Record<string, unknown> = { external_updated_at: new Date().toISOString() };
              // Não rouba o vínculo principal de outro canal (ex.: Wix).
              if (!currentSource || currentSource === channelKey) {
                patch.external_source = channelKey;
                patch.external_id = extId;
              }
              await admin.from("product_items").update(patch).eq("id", found.id);
              await saveChannelLink(admin, found.id, channelKey, extId, channelId);
              kept++;
            } else skipped++;
            continue;
          }
          if (found) {
            await admin
              .from("product_items")
              .update({ ...remoteUpdatePayload(r, channelKey), updated_at: new Date().toISOString() })
              .eq("id", found.id);
            await saveChannelLink(admin, found.id, channelKey, extId, channelId);
            updated++;
          } else {
            if (r.sku) payload.reference = r.sku;
            if (storeCode) payload.store_code = storeCode;
            const { data: createdRow } = await admin
              .from("product_items")
              .insert(payload)
              .select("id")
              .single();
            const newId = num(asObj(createdRow).id);
            if (newId) await saveChannelLink(admin, newId, channelKey, extId, channelId);
            created++;
          }
        } catch {
          failed++;
        }
      }

      const counts: SyncCounts = {
        inserted: created,
        updated,
        pushed: 0,
        failed,
        total: decisions.length,
      };
      await logHistory(admin, channelKey, {
        scope: "all",
        source: "manual",
        counts,
        status: failed > 0 ? "partial" : "success",
        action: "receive",
        affectedTable: "products",
        message: `Importação revisada: ${created} novo(s), ${updated} atualizado(s), ${kept} mantido(s), ${deleted} excluído(s).`,
        triggeredBy,
      });
      return json({ ok: true, created, updated, kept, deleted, failed, skipped, total: decisions.length });
    }

    // Exclui TODOS os produtos do canal (irreversível) e limpa os vínculos
    // locais para que o reenvio crie tudo do zero.
    if (action === "wipe_channel") {
      if (!adapter.wipe) {
        return json({ error: "Este canal não suporta exclusão em massa de produtos." }, 400);
      }
      const deadline = Date.now() + PUSH_TOTAL_BUDGET_MS;
      const r = await adapter.wipe(creds, deadline);
      if (r.deleted > 0) {
        // Remove só os vínculos DESTE canal. Os vínculos do Wix (e de outros
        // canais) continuam intactos.
        try {
          if (channelId > 0) {
            await admin.from("product_channel_links").delete().eq("channel_id", channelId);
          } else {
            await admin.from("product_channel_links").delete().eq("channel_key", channelKey);
          }
        } catch {
          // best-effort
        }
        await admin
          .from("product_items")
          .update({ external_source: null, external_id: null })
          .eq("external_source", channelKey);
      }
      const counts: SyncCounts = { inserted: 0, updated: 0, pushed: 0, failed: 0, total: r.deleted };
      await logHistory(admin, channelKey, {
        scope: "all",
        source: "manual",
        counts,
        status: r.timedOut ? "partial" : "success",
        action: "delete",
        affectedTable: "products",
        pending: r.pending,
        message: `Exclusão no ${label}: ${r.deleted} produto(s) removido(s)${r.pending > 0 ? `, ${r.pending} pendente(s)` : ""}.`,
        triggeredBy,
      });
      return json({ ok: true, deleted: r.deleted, pending: r.pending, timedOut: r.timedOut });
    }

    if (action === "push") {
      const deadline = Date.now() + PUSH_TOTAL_BUDGET_MS;
      blingVariationFallbacks = 0;
      let categoriesCreated = 0;
      if (adapter.pushCategories) {
        try {
          let catQ = admin.from("product_categories").select("name");
          if (storeCode) catQ = catQ.eq("store_code", storeCode);
          const { data: catRows } = await catQ;
          const names = ((catRows || []) as { name: string }[]).map((c) => str(c.name)).filter(Boolean);
          categoriesCreated = await adapter.pushCategories(creds, names, deadline);
        } catch {
          categoriesCreated = 0;
        }
      }
      // Lista escolhida na tela (ex.: só os produtos filtrados). Vazia = todos.
      const productIds = Array.isArray(body.product_ids)
        ? (body.product_ids as unknown[]).map((v) => num(v)).filter((v) => v > 0)
        : [];
      const r = await pushLocalProducts(admin, channelKey, adapter, creds, {
        storeCode,
        deadline,
        channelId,
        productIds,
      });
      const counts: SyncCounts = {
        inserted: 0,
        updated: 0,
        pushed: r.created + r.updated,
        failed: r.failed,
        total: r.total,
      };
      await logHistory(admin, channelKey, {
        scope: "all",
        source: "manual",
        counts,
        status: r.failed > 0 || r.timedOut ? "partial" : "success",
        action: "send",
        affectedTable: "products",
        pending: r.pending,
        message:
          r.total === 0
            ? `Nenhum produto da loja ativa para enviar à ${label}. Confira a loja selecionada e a matriz Categoria × Canal.`
            : r.timedOut
              ? `Envio parcial para a ${label}: ${r.created + r.updated} enviado(s), ${r.pending} pendente(s).`
              : r.failed > 0
                ? `Envio para a ${label} concluído com falhas. ${r.lastError || ""}`.trim()
                : `Envio para a ${label} concluído (${categoriesCreated} categoria(s) criada(s)).`,
        triggeredBy,
      });
      return json({
        ok: true,
        ...counts,
        skipped: r.skipped,
        pending: r.pending,
        timedOut: r.timedOut,
        lastError: r.lastError,
        categoriesCreated,
        variantFallbacks: blingVariationFallbacks,
      });
    }

    if (action === "push_product") {
      const productId = Number(body.product_id);
      if (!productId) return json({ error: "Produto inválido." }, 400);
      const r = await pushLocalProducts(admin, channelKey, adapter, creds, { productId, storeCode, channelId });
      const counts: SyncCounts = {
        inserted: 0,
        updated: 0,
        pushed: r.created + r.updated,
        failed: r.failed,
        total: r.total,
      };
      await logHistory(admin, channelKey, {
        scope: `product:${productId}`,
        source: "automatic",
        counts,
        status: r.failed > 0 ? "partial" : "success",
        action: "send",
        affectedTable: "products",
        pending: r.pending,
        message: r.lastError || null,
        triggeredBy,
      });
      return json({ ok: r.failed === 0, ...counts, lastError: r.lastError });
    }

    // =========================================================================
    // PEDIDOS APROVADOS -> PEDIDO DE VENDA NO BLING
    // =========================================================================
    if (action === "push_orders") {
      if (channelKey !== "bling") {
        return json({ error: "Este canal ainda não recebe pedidos de venda." }, 400);
      }
      const ctx = await loadBlingCtx(creds);
      const orderIds = Array.isArray(body.order_ids)
        ? (body.order_ids as unknown[]).map((v) => num(v)).filter((v) => v > 0)
        : [];
      const deadline = Date.now() + PUSH_TOTAL_BUDGET_MS;
      const r = await blingPushOrders(ctx, admin, {
        orderIds,
        channelId,
        deadline,
        force: !!body.force,
      });
      const counts: SyncCounts = {
        inserted: 0,
        updated: 0,
        pushed: r.sent,
        failed: r.failed,
        total: orderIds.length || r.sent + r.failed + r.skipped,
      };
      await logHistory(admin, channelKey, {
        scope: "orders",
        source: "manual",
        counts,
        status: r.failed > 0 || r.timedOut ? "partial" : "success",
        action: "send",
        affectedTable: "orders",
        pending: r.pending,
        message:
          r.sent + r.failed + r.skipped === 0
            ? "Nenhum pedido aprovado para enviar ao Bling."
            : `Pedidos enviados ao Bling: ${r.sent} criado(s), ${r.skipped} já enviado(s), ${r.failed} falha(s).`,
        triggeredBy,
      });
      return json({
        ok: r.failed === 0,
        sent: r.sent,
        skipped: r.skipped,
        failed: r.failed,
        pending: r.pending,
        timedOut: r.timedOut,
        lastError: r.lastError,
        details: r.details,
      });
    }

    return json({ error: "Ação desconhecida." }, 400);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Erro interno." }, 500);
  }
});
