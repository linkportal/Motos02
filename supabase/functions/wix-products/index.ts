import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.7";

const SUPABASE_URL = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
const SUPABASE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") || "";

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

async function decryptChannelKey(enc: string): Promise<string> {
  try {
    const key = await getEncKey();
    const raw = b64ToBytes(enc);
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: raw.slice(0, 12) },
      key,
      raw.slice(12)
    );
    return new TextDecoder().decode(plain);
  } catch {
    return "";
  }
}

/**
 * Credenciais do Wix DO CANAL.
 *
 * Cada canal (loja) Wix tem a sua PRÓPRIA chave de API e o seu PRÓPRIO site id,
 * guardados em `channel_sites`. Quando a chamada vem de um canal específico,
 * usamos apenas as credenciais dele — nunca a credencial antiga da plataforma.
 * Sem canal informado (chamadas antigas), cai na credencial legada.
 */
async function getWixConfig(
  admin: SupabaseClient,
  channelId = 0
): Promise<{ key: string; siteId: string; scoped: boolean }> {
  if (channelId > 0) {
    const { data } = await admin
      .from("channel_sites")
      .select("api_key_encrypted, site_id")
      .eq("id", channelId)
      .maybeSingle();
    const enc = (data?.api_key_encrypted as string | null) || null;
    const siteId = (data?.site_id as string | null) || "";
    if (!enc) return { key: "", siteId, scoped: true };
    return { key: await decryptChannelKey(enc), siteId, scoped: true };
  }

  // Sem canal informado (chamadas antigas): usa o site principal do Wix.
  const { data } = await admin
    .from("channel_sites")
    .select("api_key_encrypted, site_id")
    .eq("channel_type", "sales")
    .eq("channel_key", "wix")
    .order("is_primary", { ascending: false })
    .order("id", { ascending: true })
    .limit(1)
    .maybeSingle();
  const enc = (data?.api_key_encrypted as string | null) || null;
  const siteId = (data?.site_id as string | null) || "";
  if (!enc) return { key: "", siteId, scoped: false };
  return { key: await decryptChannelKey(enc), siteId, scoped: false };
}

const WIX_BASE = "https://www.wixapis.com";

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

// ---------------------------------------------------------------------------
// Filtro de categorias da sincronização com o Wix.
// A lista fica salva em `settings` e define QUAIS categorias podem sincronizar.
// Lista vazia = sem restrição (todas as categorias sincronizam).
// ---------------------------------------------------------------------------
const SYNC_CATEGORY_FILTER_KEY = "wix_sync_category_filter";

async function getLegacyCategoryFilter(admin: SupabaseClient): Promise<number[]> {
  try {
    const { data } = await admin
      .from("settings")
      .select("value")
      .eq("key", SYNC_CATEGORY_FILTER_KEY)
      .maybeSingle();
    const raw = (data?.value as string | null) || "";
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((v) => Number(v)).filter((n) => Number.isFinite(n));
  } catch {
    return [];
  }
}

async function saveCategoryFilter(admin: SupabaseClient, ids: unknown[]): Promise<number[]> {
  const clean = Array.from(
    new Set(ids.map((n) => Number(n)).filter((n) => Number.isFinite(n)))
  );
  const value = JSON.stringify(clean);
  const { data: existing } = await admin
    .from("settings")
    .select("key")
    .eq("key", SYNC_CATEGORY_FILTER_KEY)
    .maybeSingle();
  if (existing) {
    await admin
      .from("settings")
      .update({ value, updated_at: new Date().toISOString() })
      .eq("key", SYNC_CATEGORY_FILTER_KEY);
  } else {
    await admin.from("settings").insert({ key: SYNC_CATEGORY_FILTER_KEY, value });
  }
  return clean;
}

// ---------------------------------------------------------------------------
// Matriz de aprovação (Categoria × Canal) — chave única compartilhada com a
// sincronização dos demais canais. Se houver entrada para o canal "wix", ela
// manda; senão, cai no filtro antigo (compatibilidade).
// ---------------------------------------------------------------------------
const CHANNEL_FILTERS_KEY = "channel_filters";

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
    const parsed = JSON.parse(String(data.value));
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, Record<string, boolean>>)
      : {};
  } catch {
    return {};
  }
}

interface SyncFilter {
  matrix: Record<string, boolean> | null;
  legacy: number[];
}

async function getCategoryFilter(admin: SupabaseClient): Promise<SyncFilter> {
  const matrixAll = await readChannelFilters(admin);
  const matrix = matrixAll && matrixAll.wix ? matrixAll.wix : null;
  const legacy = await getLegacyCategoryFilter(admin);
  return { matrix, legacy };
}

/** Com matriz: ausência = permitido. Sem matriz: lista vazia = tudo permitido. */
function isCategoryAllowed(filter: SyncFilter, categoryId: unknown): boolean {
  const cid = categoryId != null ? Number(categoryId) : NaN;
  if (filter.matrix) {
    if (!Number.isFinite(cid)) return true;
    const v = filter.matrix[String(cid)];
    return v === undefined ? true : v;
  }
  if (!filter.legacy.length) return true;
  if (!Number.isFinite(cid)) return false;
  return filter.legacy.includes(cid);
}

function translateWixError(status: number, body: string): string {
  const raw = body.slice(0, 400);
  if (status === 428 || /CATALOG_V1_SITE_CALLING_CATALOG_V3_API|wrong catalog version/i.test(body)) {
    return `O site do Wix usa a versão de catálogo CATALOG_V1, que tem uma API de produtos diferente. O sistema troca de API automaticamente — tente novamente em instantes. Detalhe do Wix: ${raw}`;
  }
  if (status === 404 && /meta-?site/i.test(body)) {
    return "O Wix não encontrou esse site (ID do site inválido). Confira em Canais de Vendas se você colou o ID do SITE — o trecho logo depois de manage.wix.com/dashboard/ na barra de endereço do painel — e não o ID da conta. A chave de API também precisa ter sido criada na MESMA conta que é dona desse site.";
  }
  if (status === 401) {
    return `O Wix recusou a chave de API (não autorizada / 401). Confira se a chave foi copiada por inteiro e se ela pertence à MESMA conta dona do site. Detalhe do Wix: ${raw}`;
  }
  if (status === 403) {
    if (/permission|scope|forbidden|not have access|insufficient|unauthorized to access/i.test(body)) {
      return `A chave foi aceita, mas o Wix negou o acesso por falta de permissão (403). Em dev.wix.com, edite essa chave e habilite a permissão de Produtos (Wix Stores / eCommerce) com leitura e escrita. Detalhe do Wix: ${raw}`;
    }
    return `O Wix negou o acesso (403). Verifique se a chave tem permissão de leitura/escrita para Produtos (Stores) e se ela é da mesma conta dona do site. Detalhe do Wix: ${raw}`;
  }
  if (status === 404) {
    return `O Wix não encontrou o recurso pedido (404). Confira se o app Wix Stores está instalado nesse site. Detalhe do Wix: ${raw}`;
  }
  if (status === 400 && /Expected an object/i.test(body)) {
    return `O Wix recusou o formato do produto (400 "Expected an object"). Isso acontece quando algum campo da variação está num formato diferente do catálogo desse site. O sistema copia o formato de um produto que já existe no site para acertar isso. Se persistir, confira se o site já tem pelo menos um produto cadastrado e se a moeda da loja é a mesma dos produtos enviados. Detalhe do Wix: ${raw}`;
  }
  if (status === 400 && /variantsInfo|productType/i.test(body)) {
    return `O Wix recusou a estrutura do produto (400). Todo produto precisa de tipo (físico/digital) e de pelo menos uma variação com preço maior que zero. Detalhe do Wix: ${raw}`;
  }
  return `Wix ${status}: ${raw}`;
}

async function wixFetch(
  apiKey: string,
  siteId: string,
  path: string,
  init?: RequestInit
): Promise<Record<string, unknown>> {
  const res = await fetch(`${WIX_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      "wix-site-id": siteId,
      ...(init?.headers || {}),
    },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(translateWixError(res.status, body));
  }
  if (res.status === 204) return {};
  return res.json();
}

// ---------------------------------------------------------------------------
// Versão do catálogo (CATALOG_V1 x CATALOG_V3)
// O Wix Stores tem duas gerações de API de produtos. O endpoint muda conforme
// a versão do site. Detectamos a versão e usamos a API correta, com troca
// automática caso a primeira tentativa caia na versão errada.
// ---------------------------------------------------------------------------
type CatalogVersion = "v1" | "v3";
const catalogVersionCache = new Map<string, CatalogVersion>();

async function resolveCatalogVersion(apiKey: string, siteId: string): Promise<CatalogVersion> {
  const cached = catalogVersionCache.get(siteId);
  if (cached) return cached;
  let version: CatalogVersion = "v3";
  try {
    const data = await wixFetch(apiKey, siteId, "/stores/v3/provision/version", { method: "GET" });
    const text = JSON.stringify(data).toUpperCase();
    if (text.includes("CATALOG_V1") || text.includes('"V1"')) version = "v1";
    else if (text.includes("CATALOG_V3") || text.includes('"V3"')) version = "v3";
  } catch {
    version = "v3";
  }
  catalogVersionCache.set(siteId, version);
  return version;
}

function productRoot(version: CatalogVersion): string {
  return version === "v1" ? "/stores/v1/products" : "/stores/v3/products";
}

/** Chama a API de produtos usando a versão certa; troca e repete se cair em 428. */
async function wixProductFetch(
  apiKey: string,
  siteId: string,
  pathBuilder: (v: CatalogVersion) => { path: string; init?: RequestInit }
): Promise<{ data: Record<string, unknown>; version: CatalogVersion }> {
  const initial = await resolveCatalogVersion(apiKey, siteId);
  try {
    const { path, init } = pathBuilder(initial);
    const data = await wixFetch(apiKey, siteId, path, init);
    return { data, version: initial };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (/CATALOG_V1|428/.test(msg)) {
      const fallback: CatalogVersion = initial === "v1" ? "v3" : "v1";
      catalogVersionCache.set(siteId, fallback);
      const { path, init } = pathBuilder(fallback);
      const data = await wixFetch(apiKey, siteId, path, init);
      return { data, version: fallback };
    }
    throw err;
  }
}

interface WixMediaItem {
  url: string;
  type: string;
}

function descriptionToText(value: unknown): string {
  if (!value) return "";
  if (typeof value === "string") return value;
  const blocks: string[] = [];
  const walk = (node: unknown) => {
    if (!node || typeof node !== "object") return;
    const obj = node as Record<string, unknown>;
    const textData = obj.textData as Record<string, unknown> | undefined;
    if (textData && typeof textData.text === "string") {
      const t = textData.text.trim();
      if (t) blocks.push(t);
    }
    const children = (obj.nodes || obj.children) as unknown[] | undefined;
    if (Array.isArray(children)) children.forEach(walk);
  };
  walk(value);
  // "\n\n" preserva a quebra de parágrafo na exibição da descrição.
  return blocks.join("\n\n").trim();
}

function extractMedia(product: Record<string, unknown>): WixMediaItem[] {
  const out: WixMediaItem[] = [];
  const media = asObj(product.media);
  const rawItems = Array.isArray(media.items)
    ? (media.items as Record<string, unknown>[])
    : Array.isArray(product.media)
      ? (product.media as Record<string, unknown>[])
      : [];
  for (const item of rawItems) {
    const image = asObj(item.image);
    const video = asObj(item.video);
    const url = (image.url || item.url || item.src || video.url) as string | undefined;
    if (url) out.push({ url, type: video.url ? "video" : "image" });
  }
  const main = asObj(media.mainMedia);
  const mainImage = asObj(main.image);
  const mainUrl = (mainImage.url || main.url || main.src) as string | undefined;
  if (mainUrl && !out.some((m) => m.url === mainUrl)) {
    out.unshift({ url: mainUrl, type: "image" });
  }
  return out;
}

/** Lê preço/estoque tanto do formato CATALOG_V3 quanto do CATALOG_V1. */
function extractPricing(product: Record<string, unknown>): {
  price: number;
  currency: string;
  stock: number | null;
} {
  const variantsInfo = asObj(product.variantsInfo);
  const variants = (
    Array.isArray(variantsInfo.variants)
      ? variantsInfo.variants
      : Array.isArray(product.variants)
        ? product.variants
        : []
  ) as Record<string, unknown>[];
  const firstVariant = asObj(variants[0]);
  const variantPrice = asObj(firstVariant.price);
  const priceData = asObj(product.priceData);

  const discounted = priceData.discountedPrice != null ? priceData.discountedPrice : undefined;
  const rawPrice =
    variantPrice.actualPrice ?? discounted ?? priceData.price ?? firstVariant.actualPrice ?? product.price;

  const currency = String(variantPrice.currency || priceData.currency || product.currency || "USD");

  const inventory = asObj(firstVariant.inventory);
  const rawStock =
    inventory.quantity ??
    (product.stock != null ? product.stock : undefined) ??
    (firstVariant.stock != null ? firstVariant.stock : undefined);

  const stock = rawStock != null ? num(rawStock) : null;
  return { price: num(rawPrice), currency, stock };
}

/** Data de atualização: V3 usa updatedDate; V1 usa lastUpdated. */
function productUpdatedRaw(product: Record<string, unknown>): string {
  return String(product.updatedDate || product.lastUpdated || "");
}

function productUpdatedIso(product: Record<string, unknown>): string | null {
  const raw = productUpdatedRaw(product);
  if (!raw) return null;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** Monta o produto no formato esperado pela versão do catálogo. */
function toWixProduct(
  local: Record<string, unknown>,
  version: CatalogVersion,
  id?: string,
  opts?: { omitVariants?: boolean }
): Record<string, unknown> {
  if (version === "v1") {
    const product: Record<string, unknown> = {
      name: String(local.name || "Produto"),
      productType: "physical",
      priceData: {
        price: num(local.price),
        currency: String(local.currency || "USD"),
      },
    };
    if (id) product.id = id;
    const desc = String(local.description || "").trim();
    if (desc) product.description = desc;
    return product;
  }

  const product: Record<string, unknown> = {
    name: String(local.name || "Produto"),
    productType: "PHYSICAL",
  };
  const desc = String(local.description || "").trim();
  if (desc) {
    product.description = {
      nodes: [{ type: "PARAGRAPH", textData: { text: desc } }],
    };
  }
  const variant: Record<string, unknown> = {
    price: {
      actualPrice: num(local.price),
      currency: String(local.currency || "USD"),
    },
  };
  if (local.stock != null) {
    variant.inventory = { quantity: num(local.stock) };
  }
  // Quando o produto tem variantes no Wix, não reenviamos variantsInfo:
  // um payload com uma única variante apagaria as opções existentes.
  if (!opts?.omitVariants) {
    product.variantsInfo = { variants: [variant] };
  }
  return product;
}

async function queryWixProducts(
  apiKey: string,
  siteId: string,
  maxPages = 20
): Promise<Record<string, unknown>[]> {
  const all: Record<string, unknown>[] = [];
  const limit = 100;
  for (let page = 0; page < maxPages; page++) {
    const { data } = await wixProductFetch(apiKey, siteId, (v) => ({
      path: `${productRoot(v)}/query`,
      init: {
        method: "POST",
        body: JSON.stringify({ query: { paging: { limit, offset: page * limit } } }),
      },
    }));
    const products = (data.products || []) as Record<string, unknown>[];
    all.push(...products);
    if (products.length < limit) break;
  }
  return all;
}

async function getWixProduct(
  apiKey: string,
  siteId: string,
  id: string
): Promise<Record<string, unknown>> {
  const { data } = await wixProductFetch(apiKey, siteId, (v) => ({
    path: `${productRoot(v)}/${encodeURIComponent(id)}`,
    init: { method: "GET" },
  }));
  return asObj(data.product);
}

// ---------------------------------------------------------------------------
// ENVIO DE PRODUTO — variações de corpo
//
// O Wix devolve 400 "Expected an object" quando algum campo do corpo não está
// no formato exato do catálogo daquele site (a estrutura muda entre catálogo
// V1, V3 novo e V3 antigo). Em vez de adivinhar um formato só, montamos
// algumas variações do corpo e usamos a PRIMEIRA que o Wix aceitar. A variação
// que funcionou fica memorizada por site, então as próximas já vão direto nela.
// ---------------------------------------------------------------------------
interface WixRawResult {
  ok: boolean;
  status: number;
  raw: string;
  data: Record<string, unknown>;
}

async function wixRaw(
  apiKey: string,
  siteId: string,
  path: string,
  init: RequestInit
): Promise<WixRawResult> {
  const res = await fetch(`${WIX_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      "wix-site-id": siteId,
    },
  });
  const raw = await res.text();
  let data: Record<string, unknown> = {};
  if (raw) {
    try {
      data = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      data = {};
    }
  }
  return { ok: res.ok, status: res.status, raw, data };
}

interface ProductBody {
  label: string;
  body: Record<string, unknown>;
}

/** Preço utilizável: preço cheio, senão desconto, senão o menor preço das variações. */
function effectivePrice(local: Record<string, unknown>, skuMin: number | null): number {
  const base = num(local.price);
  if (base > 0) return base;
  const discounted = num(local.discount_price);
  if (discounted > 0) return discounted;
  if (skuMin != null && skuMin > 0) return skuMin;
  return 0;
}

/** Se o produto está sem preço, assume o menor preço existente nas variações. */
async function withPriceFromSkus(
  admin: SupabaseClient,
  local: Record<string, unknown>
): Promise<Record<string, unknown>> {
  if (num(local.price) > 0 || num(local.discount_price) > 0) return local;
  try {
    const { data } = await admin
      .from("product_skus")
      .select("price")
      .eq("product_id", num(local.id));
    const prices = ((data || []) as Array<{ price: number | null }>)
      .map((r) => num(r.price))
      .filter((p) => p > 0);
    if (!prices.length) return local;
    return { ...local, price: Math.min(...prices) };
  } catch {
    return local;
  }
}

/** Variações do corpo do produto, da mais completa para a mais simples. */
function productBodies(
  local: Record<string, unknown>,
  version: CatalogVersion,
  opts?: { omitVariants?: boolean }
): ProductBody[] {
  const name = String(local.name || "Produto");
  const currency = String(local.currency || "USD");
  const price = num(local.price);
  const desc = String(local.description || "").trim();

  if (version === "v1") {
    const full: Record<string, unknown> = {
      name,
      productType: "physical",
      priceData: { price, currency },
    };
    if (desc) full.description = desc;
    return [
      { label: "v1 completo", body: { product: full } },
      {
        label: "v1 mínimo",
        body: { product: { name, productType: "physical", priceData: { price, currency } } },
      },
    ];
  }

  // Atualização de produto que já tem opções no Wix: mandamos só os dados básicos
  // para não apagar as variações existentes. O Wix continua exigindo a variação,
  // por isso ela vai junto com o preço do produto.
  if (opts?.omitVariants) {
    const basic: Record<string, unknown> = {
      name,
      productType: "PHYSICAL",
      variantsInfo: { variants: [{ price: { actualPrice: price } }] },
    };
    if (desc) {
      basic.description = { nodes: [{ type: "PARAGRAPH", textData: { text: desc } }] };
    }
    return [{ label: "dados básicos", body: { product: basic } }];
  }

  const richDescription = { nodes: [{ type: "PARAGRAPH", textData: { text: desc } }] };

  // Um produto no catálogo V3 SEMPRE precisa de:
  //  - productType (PHYSICAL / DIGITAL) — aceito como texto ou como código 1/2;
  //  - variantsInfo.variants com pelo menos uma variação e o preço nela.
  // O estoque (inventory) é somente leitura nessa API, então não é enviado.
  const withVariant = (
    productType: string | number,
    priceField: Record<string, unknown>
  ): Record<string, unknown> => ({
    name,
    productType,
    variantsInfo: { variants: [{ price: priceField }] },
  });

  const bodies: ProductBody[] = [];

  const full = withVariant("PHYSICAL", { actualPrice: price });
  if (desc) full.description = richDescription;
  bodies.push({ label: "completo", body: { product: full } });

  bodies.push({ label: "sem descrição", body: { product: withVariant("PHYSICAL", { actualPrice: price }) } });

  bodies.push({ label: "tipo numérico", body: { product: withVariant(1, { actualPrice: price }) } });

  bodies.push({
    label: "preço com moeda",
    body: { product: withVariant("PHYSICAL", { actualPrice: price, currency }) },
  });

  if (desc) {
    const textDesc = withVariant("PHYSICAL", { actualPrice: price });
    textDesc.description = desc;
    bodies.push({ label: "descrição em texto", body: { product: textDesc } });
  }

  // Se o site ainda não tem nenhum produto, não há de onde copiar o formato.
  // Nesses casos o Wix costuma responder "Expected an object" quando o preço
  // vai como número; então tentamos também o preço como objeto monetário.
  const moneyBody = (priceField: Record<string, unknown>) => {
    const p = withVariant("PHYSICAL", priceField);
    if (desc) p.description = richDescription;
    return { product: p };
  };
  bodies.push({
    label: "preço monetário",
    body: moneyBody({ actualPrice: { amount: price.toFixed(2) } }),
  });
  bodies.push({
    label: "preço monetário com moeda",
    body: moneyBody({ actualPrice: { amount: price.toFixed(2), currency }, currency }),
  });
  bodies.push({
    label: "preço com valor",
    body: moneyBody({ actualPrice: { value: price, currency } }),
  });

  return bodies;
}

// ---------------------------------------------------------------------------
// ESTRUTURA DE REFERÊNCIA DO SITE
//
// O Wix valida o corpo do produto contra o schema do catálogo DAQUELE site, e
// isso muda entre catálogo V1, V3 novo e V3 antigo. Adivinhar o formato gera o
// erro genérico "Expected an object", sem dizer qual campo está errado.
//
// Solução: lemos UM produto que já existe no site e copiamos a estrutura dele
// (inclusive o formato do preço e das propriedades físicas), trocando apenas
// nome, descrição, preço e estoque. O que o próprio site já aceita, volta a ser
// aceito.
// ---------------------------------------------------------------------------
const productTemplateCache = new Map<string, Record<string, unknown> | null>();

function cloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

async function getProductTemplate(
  apiKey: string,
  siteId: string
): Promise<Record<string, unknown> | null> {
  if (productTemplateCache.has(siteId)) return productTemplateCache.get(siteId) ?? null;
  let sample: Record<string, unknown> | null = null;
  try {
    const list = await queryWixProducts(apiKey, siteId, 1);
    const first = list[0];
    sample = first && typeof first === "object" ? (first as Record<string, unknown>) : null;
  } catch {
    sample = null;
  }
  productTemplateCache.set(siteId, sample);
  return sample;
}

/**
 * Reescreve o bloco de preço copiando o formato do site: se lá o valor é número,
 * mandamos número; se é objeto com "amount", mandamos objeto com "amount".
 * É justamente esse detalhe que derrubava o envio com "Expected an object".
 */
function priceFromTemplate(
  templatePrice: unknown,
  price: number,
  fallbackCurrency: string
): Record<string, unknown> {
  const raw = asObj(templatePrice);
  const out: Record<string, unknown> = Object.keys(raw).length ? cloneJson(raw) : {};
  const actual = raw.actualPrice;
  if (actual && typeof actual === "object") {
    const money = cloneJson(asObj(actual));
    const amount = price.toFixed(2);
    if ("amount" in money) money.amount = amount;
    else if ("value" in money) money.value = amount;
    else money.amount = amount;
    out.actualPrice = money;
  } else {
    out.actualPrice = price;
  }
  // A moeda que vale é a da loja; se o site informa, mantemos a dele.
  if (!("currency" in out)) out.currency = fallbackCurrency;
  delete out.discountedPrice;
  return out;
}

/** Corpo do produto clonado da estrutura de um produto real do site. */
function templateBodies(
  local: Record<string, unknown>,
  sample: Record<string, unknown>
): ProductBody[] {
  const info = asObj(sample.variantsInfo);
  const variants = Array.isArray(info.variants) ? (info.variants as Record<string, unknown>[]) : [];
  const sampleVariant = asObj(variants[0]);
  if (!Object.keys(sampleVariant).length) return [];

  const price = num(local.price);
  const currency = String(local.currency || "USD");
  const desc = String(local.description || "").trim();
  const stock = local.stock != null ? num(local.stock) : null;

  // A variação copia só campos de estrutura (peso, medidas). IDs, opções e SKU
  // do produto antigo ficam de fora.
  const variant: Record<string, unknown> = {};
  for (const key of ["physicalProperties", "weight"]) {
    if (sampleVariant[key] !== undefined) variant[key] = cloneJson(sampleVariant[key]);
  }
  variant.price = priceFromTemplate(sampleVariant.price, price, currency);
  if (stock != null) variant.inventory = { quantity: stock };

  const base: Record<string, unknown> = {
    name: String(local.name || "Produto"),
    productType: typeof sample.productType === "string" ? "PHYSICAL" : 1,
    variantsInfo: { variants: [variant] },
  };
  if (sample.physicalProperties && typeof sample.physicalProperties === "object") {
    base.physicalProperties = cloneJson(sample.physicalProperties);
  }

  if (!desc) return [{ label: "modelo do site", body: { product: base } }];

  const withDescription: Record<string, unknown> = { ...base };
  withDescription.description =
    sample.description == null || typeof sample.description === "string"
      ? desc
      : { nodes: [{ type: "PARAGRAPH", textData: { text: desc } }] };

  return [
    { label: "modelo do site", body: { product: withDescription } },
    { label: "modelo do site sem descrição", body: { product: base } },
  ];
}

const productBodyCache = new Map<string, string>();

async function sendProductBody(
  apiKey: string,
  siteId: string,
  version: CatalogVersion,
  id: string | null,
  local: Record<string, unknown>,
  opts?: { omitVariants?: boolean }
): Promise<{ ok: boolean; id: string; error: Error | null; status: number }> {
  const sample = await getProductTemplate(apiKey, siteId);
  const fromTemplate = sample && !opts?.omitVariants ? templateBodies(local, sample) : [];

  const candidates: Array<{
    version: CatalogVersion;
    label: string;
    body: Record<string, unknown>;
  }> = [
    ...fromTemplate.map((b) => ({ ...b, version: "v3" as CatalogVersion })),
    ...productBodies(local, "v3", opts).map((b) => ({ ...b, version: "v3" as CatalogVersion })),
    ...productBodies(local, "v1", opts).map((b) => ({ ...b, version: "v1" as CatalogVersion })),
  ];
  if (!candidates.length) {
    return { ok: false, id: "", error: new Error("Não há dados para enviar."), status: 0 };
  }

  // Começa pela versão de catálogo detectada no site.
  const ordered =
    version === "v1"
      ? [
          ...candidates.filter((c) => c.version === "v1"),
          ...candidates.filter((c) => c.version !== "v1"),
        ]
      : candidates;

  const cacheKey = `${siteId}:${id ? "update" : "create"}`;
  const preferredLabel = productBodyCache.get(cacheKey);
  const sequence = preferredLabel
    ? [
        ...ordered.filter((c) => c.label === preferredLabel),
        ...ordered.filter((c) => c.label !== preferredLabel),
      ]
    : ordered;

  // Guardamos a PRIMEIRA recusa (a do formato mais completo), que é a que
  // explica o problema de verdade — antes o painel mostrava o resto da fila.
  let firstFailure: { status: number; raw: string } | null = null;
  const tried: string[] = [];
  const deadVersions = new Set<CatalogVersion>();

  for (const candidate of sequence) {
    if (deadVersions.has(candidate.version)) continue;
    const path = id
      ? `${productRoot(candidate.version)}/${encodeURIComponent(id)}`
      : productRoot(candidate.version);
    const method = id ? (candidate.version === "v1" ? "PUT" : "PATCH") : "POST";

    const res = await wixRaw(apiKey, siteId, path, {
      method,
      body: JSON.stringify(candidate.body),
    });

    if (res.ok) {
      catalogVersionCache.set(siteId, candidate.version);
      productBodyCache.set(cacheKey, candidate.label);
      return {
        ok: true,
        id: String(asObj(res.data.product).id || id || ""),
        error: null,
        status: res.status,
      };
    }

    tried.push(`${candidate.label} → ${res.status}`);
    if (!firstFailure) firstFailure = { status: res.status, raw: res.raw };

    // Versão de catálogo errada: não vale insistir nos outros formatos dela.
    if (
      res.status === 428 ||
      /CATALOG_V1_SITE_CALLING_CATALOG_V3|wrong catalog version/i.test(res.raw)
    ) {
      deadVersions.add(candidate.version);
      continue;
    }
    // Falta de permissão não melhora tentando outro formato.
    if (res.status === 401 || res.status === 403) break;
    // Só formato inválido (400/422) justifica tentar a próxima variação.
    if (res.status !== 400 && res.status !== 422) break;
  }

  const status = firstFailure?.status || 400;
  const detail = firstFailure
    ? translateWixError(status, firstFailure.raw)
    : "O Wix recusou o produto.";
  const note = tried.length > 1 ? ` (formatos testados: ${tried.join(", ")})` : "";
  return {
    ok: false,
    id: "",
    status,
    error: new Error(`${detail}${note}`),
  };
}

async function createWixProduct(
  apiKey: string,
  siteId: string,
  local: Record<string, unknown>
): Promise<string> {
  let version = await resolveCatalogVersion(apiKey, siteId);
  let result = await sendProductBody(apiKey, siteId, version, null, local);
  if (!result.ok && /CATALOG_V1|428/.test(result.error?.message || "")) {
    version = version === "v1" ? "v3" : "v1";
    catalogVersionCache.set(siteId, version);
    result = await sendProductBody(apiKey, siteId, version, null, local);
  }
  if (!result.ok) throw result.error || new Error("O Wix recusou o produto.");
  return result.id;
}

async function updateWixProduct(
  apiKey: string,
  siteId: string,
  id: string,
  local: Record<string, unknown>,
  opts?: { omitVariants?: boolean }
): Promise<void> {
  let version = await resolveCatalogVersion(apiKey, siteId);
  let result = await sendProductBody(apiKey, siteId, version, id, local, opts);
  if (!result.ok && /CATALOG_V1|428/.test(result.error?.message || "")) {
    version = version === "v1" ? "v3" : "v1";
    catalogVersionCache.set(siteId, version);
    result = await sendProductBody(apiKey, siteId, version, id, local, opts);
  }
  if (!result.ok) throw result.error || new Error("O Wix recusou a atualização.");
}

/** Apaga UM produto no Wix (usa a mesma versão de catálogo do site). */
async function deleteWixProduct(
  apiKey: string,
  siteId: string,
  id: string
): Promise<void> {
  await wixProductFetch(apiKey, siteId, (v) => ({
    path: `${productRoot(v)}/${encodeURIComponent(id)}`,
    init: { method: "DELETE" },
  }));
}

// ---------------------------------------------------------------------------
// Categorias do Wix (Catalog V3) — lidas para poderem ser apagadas junto.
// Em sites com catálogo V1 não existe essa API; nesse caso a exclusão de
// categorias é apenas informada, sem derrubar a exclusão dos produtos.
// ---------------------------------------------------------------------------
interface WixCategory {
  id: string;
  name: string;
}

interface CategoryAttempt {
  path: string;
  method: string;
  ok: boolean;
  status: number | null;
  message: string | null;
  /** Primeiros caracteres da resposta crua do Wix (diagnóstico). */
  detail: string | null;
}

//
// O endereço das categorias muda conforme o catálogo do site, e o nome também:
//  - catálogo V3 novo        -> /categories/v3/categories  (campo "categories")
//  - instalações V3 antigas  -> /stores/v3/categories      (campo "categories")
//  - catálogo V1 (o antigo)  -> /stores/v1/collections     (campo "collections")
// No catálogo V1 as categorias do Wix se chamam "collections".
// Descobrimos qual responde uma única vez por site e reutilizamos.
// Três coisas mudam de site para site:
//  - versão do catálogo (V3 novo x V1 antigo);
//  - nome da entidade (categories no V3, collections no V1);
//  - verbo (consulta por POST .../query x lista por GET).
// Testamos todas as combinações e usamos a primeira que responder de verdade.
interface CategoryApi {
  listPath: string;
  listMethod: "GET" | "POST";
  listKey: "categories" | "collections";
  deleteRoot: string;
  label: string;
  /** false = o endereço só serve para LER (não aceita exclusão neste site). */
  canDelete?: boolean;
}

// Verbos/corpos confirmados na documentação do Wix:
//  - Categorias do catálogo V3 (o serviço se chama "categories/v1", mesmo
//    sendo o catálogo novo):
//      Ler:    POST /categories/v1/categories/query
//      Apagar: DELETE /categories/v1/categories/{id}
//  - Catálogo V1 (antigo): lá as categorias se chamam "collections".
//      Ler:    POST /stores/v1/collections/query
//      Apagar: DELETE /stores/v1/collections/{id}
//    Em sites já migrados para o V3 essa rota responde 501 (não suportada).
//  - /stores-reader/v1/collections/query costuma responder mesmo em sites V3,
//    mas é SOMENTE LEITURA: não serve para apagar nada. Por isso ele fica
//    marcado como "canDelete: false" e só é usado se nada mais responder.
// A ordem abaixo prioriza a rota de categorias, que é a que apaga de verdade.
const CATEGORY_APIS: CategoryApi[] = [
  {
    listPath: "/categories/v1/categories/query",
    listMethod: "POST",
    listKey: "categories",
    deleteRoot: "/categories/v1/categories",
    label: "Categorias (catálogo V3)",
  },
  {
    listPath: "/stores/v1/collections/query",
    listMethod: "POST",
    listKey: "collections",
    deleteRoot: "/stores/v1/collections",
    label: "Coleções (catálogo V1)",
  },
  {
    listPath: "/stores-reader/v1/collections/query",
    listMethod: "POST",
    listKey: "collections",
    deleteRoot: "/stores/v1/collections",
    label: "Coleções (somente leitura)",
    canDelete: false,
  },
];

/** Monta a chamada de listagem do endereço candidato, com o corpo certo de cada catálogo. */
function categoryListRequest(
  api: CategoryApi,
  limit: number,
  offset: number
): { url: string; init: RequestInit } {
  if (api.listMethod === "GET") {
    const qs = `?paging.limit=${limit}&paging.offset=${offset}`;
    return { url: `${WIX_BASE}${api.listPath}${qs}`, init: { method: "GET" } };
  }
  // Coleções do catálogo V1 usam paging por offset dentro de "query".
  // Categorias do catálogo V3 usam cursorPaging e exigem a referência da
  // árvore de categorias da loja ("@wix/stores"), sem a qual o Wix responde 404.
  const body =
    api.listKey === "collections"
      ? { query: { paging: { limit, offset } }, includeNumberOfProducts: false }
      : {
          query: { cursorPaging: { limit } },
          treeReference: { appNamespace: "@wix/stores", treeKey: null },
        };
  return {
    url: `${WIX_BASE}${api.listPath}`,
    init: {
      method: "POST",
      body: JSON.stringify(body),
    },
  };
}

const categoryApiCache = new Map<string, CategoryApi>();

function isNotFoundWixError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  return /\(404\)|Wix 404|not found/i.test(msg);
}

/** Testa UM endereço de categorias e devolve o status real do Wix. */
async function probeCategoryApi(
  apiKey: string,
  siteId: string,
  api: CategoryApi
): Promise<CategoryAttempt> {
  const { url, init } = categoryListRequest(api, 1, 0);
  try {
    const res = await fetch(url, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        "wix-site-id": siteId,
      },
    });
    const body = await res.text();
    if (res.ok) {
      return {
        path: api.listPath,
        method: api.listMethod,
        ok: true,
        status: res.status,
        message: null,
        detail: null,
      };
    }
    return {
      path: api.listPath,
      method: api.listMethod,
      ok: false,
      status: res.status,
      message: translateWixError(res.status, body),
      detail: body.slice(0, 300) || null,
    };
  } catch (e) {
    return {
      path: api.listPath,
      method: api.listMethod,
      ok: false,
      status: null,
      message: e instanceof Error ? e.message : String(e),
      detail: null,
    };
  }
}

async function resolveCategoryApi(
  apiKey: string,
  siteId: string
): Promise<{ api: CategoryApi | null; attempts: CategoryAttempt[] }> {
  const cached = categoryApiCache.get(siteId);
  if (cached) {
    return {
      api: cached,
      attempts: [
        {
          path: cached.listPath,
          method: cached.listMethod,
          ok: true,
          status: 200,
          message: null,
          detail: null,
        },
      ],
    };
  }
  const attempts: CategoryAttempt[] = [];
  for (const api of CATEGORY_APIS) {
    const attempt = await probeCategoryApi(apiKey, siteId, api);
    attempts.push(attempt);
    if (attempt.ok) {
      categoryApiCache.set(siteId, api);
      return { api, attempts };
    }
  }
  return { api: null, attempts };
}

interface CategoryReadResult {
  categories: WixCategory[];
  api: CategoryApi | null;
  attempts: CategoryAttempt[];
  error: string | null;
  notFound: boolean;
}

async function queryWixCategories(apiKey: string, siteId: string): Promise<CategoryReadResult> {
  const resolved = await resolveCategoryApi(apiKey, siteId);
  if (!resolved.api) {
    const onlyNotFound =
      resolved.attempts.length > 0 && resolved.attempts.every((a) => a.status === 404);
    const denied = resolved.attempts.some((a) => a.status === 401 || a.status === 403);
    const tried = resolved.attempts
      .map((a) => `${a.path} (${a.method} → ${a.status != null ? a.status : "sem resposta"})`)
      .join("; ");
    const withDetail = resolved.attempts.find((a) => a.detail);
    const detailNote = withDetail?.detail ? ` Resposta do Wix: ${withDetail.detail}` : "";
    const head = denied
      ? "O Wix recusou o acesso às categorias (401/403). A chave de API precisa da permissão de Categorias/Coleções, com leitura e escrita."
      : onlyNotFound
        ? "Nenhum dos endereços de categorias respondeu neste site (todos devolveram 404)."
        : resolved.attempts.find((a) => !a.ok)?.message ||
          "Não foi possível ler as categorias no Wix.";
    return {
      categories: [],
      api: null,
      attempts: resolved.attempts,
      notFound: onlyNotFound,
      error: `${head} Endereços testados: ${tried}.${detailNote}`,
    };
  }

  const api = resolved.api;
  const all: WixCategory[] = [];
  const seen = new Set<string>();
  const limit = 100;
  // Categorias do catálogo V3 não usam offset: pegamos uma página de até 100.
  const maxPages = api.listKey === "categories" ? 1 : 20;
  for (let page = 0; page < maxPages; page++) {
    const { url, init } = categoryListRequest(api, limit, page * limit);
    const res = await fetch(url, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        "wix-site-id": siteId,
      },
    });
    if (!res.ok) {
      const body = await res.text();
      throw new Error(translateWixError(res.status, body));
    }
    const data = res.status === 204 ? {} : ((await res.json()) as Record<string, unknown>);
    const raw = data[api.listKey];
    const list = (Array.isArray(raw) ? raw : []) as Record<string, unknown>[];
    for (const c of list) {
      const id = String(c.id || c._id || "");
      if (!id || seen.has(id)) continue;
      seen.add(id);
      all.push({ id, name: String(c.name || c.title || "") });
    }
    if (list.length < limit) break;
  }
  return { categories: all, api, attempts: resolved.attempts, error: null, notFound: false };
}

async function deleteWixCategory(
  apiKey: string,
  siteId: string,
  api: CategoryApi,
  id: string
): Promise<void> {
  await wixFetch(apiKey, siteId, `${api.deleteRoot}/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

interface WipeResult {
  deleted: number;
  failed: number;
  total: number;
  pending: number;
  categoriesDeleted: number;
  categoriesFailed: number;
  categoriesTotal: number;
  categoriesApi: string | null;
  categoriesNote: string | null;
  failures: { name: string; reason: string }[];
}

/**
 * APAGA DE VERDADE tudo o que está no site Wix deste canal.
 *
 * A lista vem do próprio Wix (é a fonte da verdade) — não do catálogo local.
 * Depois que o Wix confirma, os vínculos locais deste canal são limpos e os
 * produtos que não pertencem a nenhum outro canal deixam de apontar para um
 * item que não existe mais. O catálogo do sistema NÃO é apagado.
 */
async function wipeWixSite(
  admin: SupabaseClient,
  apiKey: string,
  siteId: string,
  channelId: number,
  opts: { alsoCategories: boolean; maxItems?: number }
): Promise<WipeResult> {
  const maxItems = Math.min(Math.max(opts.maxItems ?? 200, 1), 500);
  const result: WipeResult = {
    deleted: 0,
    failed: 0,
    total: 0,
    pending: 0,
    categoriesDeleted: 0,
    categoriesFailed: 0,
    categoriesTotal: 0,
    categoriesApi: null,
    categoriesNote: null,
    failures: [],
  };

  const wixProducts = await queryWixProducts(apiKey, siteId, 50);
  result.total = wixProducts.length;

  const batch = wixProducts.slice(0, maxItems);
  result.pending = Math.max(wixProducts.length - batch.length, 0);

  for (const wp of batch) {
    const id = String(wp.id || "");
    if (!id) continue;
    const name = String(wp.name || id);
    try {
      await withWixRetry(() => deleteWixProduct(apiKey, siteId, id));
      result.deleted += 1;
      if (channelId > 0) {
        await admin
          .from("product_channel_links")
          .delete()
          .eq("channel_id", channelId)
          .eq("external_id", id);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      // "não existe mais" conta como já apagado.
      if (isMissingWixProductError(e)) {
        result.deleted += 1;
      } else {
        result.failed += 1;
        if (result.failures.length < 5) result.failures.push({ name, reason: msg });
      }
    }
  }

  if (opts.alsoCategories) {
    try {
      const read = await queryWixCategories(apiKey, siteId);
      result.categoriesTotal = read.categories.length;
      result.categoriesApi = read.api ? read.api.label : null;

      if (!read.api) {
        const tried = read.attempts
          .map(
            (a) =>
              `${a.path} (${a.method} → ${a.status != null ? a.status : "sem resposta"})`
          )
          .join("; ");
        result.categoriesNote = [
          "As categorias não puderam ser lidas nem apagadas.",
          read.error || "",
          tried ? `Endereços testados: ${tried}.` : "",
          "Os produtos foram apagados normalmente.",
        ]
          .filter(Boolean)
          .join(" ");
      } else if (read.api.canDelete === false) {
        // A leitura funcionou, mas por um endereço que NÃO permite apagar
        // (é o caso das coleções somente leitura de sites já migrados).
        result.categoriesNote = [
          `As ${read.categories.length} categoria(s) foram lidas, mas por um endereço somente leitura (${read.api.label}).`,
          "Nesse endereço o Wix não aceita exclusão.",
          "Os produtos foram apagados normalmente. Para apagar também as categorias, habilite a permissão de Categorias (Stores) com leitura e escrita na chave de API em dev.wix.com.",
        ].join(" ");
      } else {
        const api = read.api;
        const motivos: string[] = [];
        for (const c of read.categories) {
          try {
            await withWixRetry(() => deleteWixCategory(apiKey, siteId, api, c.id));
            result.categoriesDeleted += 1;
          } catch (e) {
            const msg = e instanceof Error ? e.message : String(e);
            // "não existe mais" conta como já apagada.
            if (/404|not found|does not exist/i.test(msg)) {
              result.categoriesDeleted += 1;
            } else {
              result.categoriesFailed += 1;
              if (motivos.length < 3) motivos.push(`${c.name || c.id}: ${msg}`);
            }
          }
        }
        if (motivos.length) {
          result.categoriesNote = `Algumas categorias não puderam ser apagadas. ${motivos.join(" | ")}`;
        }
      }
    } catch (e) {
      const detail = e instanceof Error ? e.message : "";
      result.categoriesNote = isNotFoundWixError(e)
        ? `As categorias não puderam ser lidas nem apagadas neste site. Os produtos foram apagados normalmente. ${detail}`.trim()
        : `Não foi possível ler as categorias no Wix: ${detail || "erro desconhecido"}`;
    }
  }

  // Limpeza local: vínculos do canal e referências que ficaram apontando
  // para itens já apagados no Wix (só quando o produto não é de outro canal).
  if (channelId > 0) {
    await admin.from("product_channel_links").delete().eq("channel_id", channelId);
  }
  try {
    const { data: orphans } = await admin
      .from("product_items")
      .select("id")
      .eq("external_source", "wix");
    for (const row of (orphans || []) as Array<{ id: number }>) {
      const pid = num(row.id);
      const { count } = await admin
        .from("product_channel_links")
        .select("id", { count: "exact", head: true })
        .eq("product_id", pid);
      if (!count) {
        await admin
          .from("product_items")
          .update({ external_source: null, external_id: null, external_updated_at: null })
          .eq("id", pid);
      }
    }
  } catch {
    // a limpeza de referências é complementar
  }

  return result;
}

// ---------------------------------------------------------------------------
// Vínculo produto × CANAL
// `product_channel_links` guarda de qual canal (loja) veio cada produto. É isso
// que mantém "Wix invistatop" e "Wix olxshop" separados, mesmo sendo a mesma
// plataforma. O mesmo produto pode estar nos dois canais ao mesmo tempo.
// ---------------------------------------------------------------------------
async function saveProductLink(
  admin: SupabaseClient,
  productId: number,
  externalId: string,
  channelId: number
): Promise<void> {
  if (!productId || !externalId) return;
  try {
    if (channelId > 0) {
      const { data: existing } = await admin
        .from("product_channel_links")
        .select("id")
        .eq("product_id", productId)
        .eq("channel_id", channelId)
        .maybeSingle();
      if (existing?.id) {
        await admin
          .from("product_channel_links")
          .update({ external_id: externalId, updated_at: new Date().toISOString() })
          .eq("id", existing.id);
      } else {
        await admin.from("product_channel_links").insert({
          product_id: productId,
          channel_key: "wix",
          channel_id: channelId,
          external_id: externalId,
        });
      }
      return;
    }
    const { data: legacy } = await admin
      .from("product_channel_links")
      .select("id")
      .eq("product_id", productId)
      .eq("channel_key", "wix")
      .is("channel_id", null)
      .maybeSingle();
    if (legacy?.id) {
      await admin
        .from("product_channel_links")
        .update({ external_id: externalId, updated_at: new Date().toISOString() })
        .eq("id", legacy.id);
    } else {
      await admin.from("product_channel_links").insert({
        product_id: productId,
        channel_key: "wix",
        external_id: externalId,
      });
    }
  } catch {
    // o vínculo é importante, mas não deve derrubar a importação já concluída
  }
}

/** Marca a categoria do produto como pertencente ao canal (só se ainda não tiver dono). */
async function tagCategoryChannel(
  admin: SupabaseClient,
  categoryId: number | null | undefined,
  channelId: number
): Promise<void> {
  const cid = num(categoryId);
  if (!cid || channelId <= 0) return;
  try {
    await admin
      .from("product_categories")
      .update({ channel_id: channelId })
      .eq("id", cid)
      .is("channel_id", null);
  } catch {
    // o vínculo da categoria é complementar: nunca derruba a importação
  }
}

/** Descobre se o produto do Wix já existe aqui — sempre olhando o CANAL. */
async function findLocalProductId(
  admin: SupabaseClient,
  channelId: number,
  externalId: string
): Promise<number | null> {
  // 1) Vínculo já salvo para ESTE canal.
  if (channelId > 0) {
    const { data } = await admin
      .from("product_channel_links")
      .select("product_id")
      .eq("channel_id", channelId)
      .eq("external_id", externalId)
      .maybeSingle();
    if (data?.product_id) return num(data.product_id);
  }
  // 2) Vínculo antigo (sem canal): adota para este canal, sem duplicar o produto.
  const { data: legacyLink } = await admin
    .from("product_channel_links")
    .select("id, product_id")
    .eq("channel_key", "wix")
    .eq("external_id", externalId)
    .is("channel_id", null)
    .maybeSingle();
  if (legacyLink?.product_id) {
    const pid = num(legacyLink.product_id);
    if (channelId > 0) {
      await admin
        .from("product_channel_links")
        .update({ channel_id: channelId, updated_at: new Date().toISOString() })
        .eq("id", legacyLink.id);
    }
    return pid;
  }
  // 3) Produto importado antes, ainda sem vínculo de canal (external_id igual).
  const { data: product } = await admin
    .from("product_items")
    .select("id")
    .eq("external_source", "wix")
    .eq("external_id", externalId)
    .maybeSingle();
  if (product?.id) {
    const pid = num(product.id);
    if (channelId > 0) {
      // Se já pertence a outro canal, não roubamos o registro.
      const { data: other } = await admin
        .from("product_channel_links")
        .select("channel_id")
        .eq("product_id", pid)
        .not("channel_id", "is", null)
        .limit(1);
      if (other && other.length > 0) return null;
      await saveProductLink(admin, pid, externalId, channelId);
    }
    return pid;
  }
  return null;
}

async function pullProducts(
  admin: SupabaseClient,
  apiKey: string,
  siteId: string,
  channelId = 0
) {
  const filter = await getCategoryFilter(admin);
  const wixProducts = await queryWixProducts(apiKey, siteId);
  let inserted = 0;
  let updated = 0;
  let skipped = 0;

  for (const wp of wixProducts) {
    const wixId = String(wp.id || "");
    if (!wixId) {
      skipped++;
      continue;
    }
    const pricing = extractPricing(wp);
    const media = extractMedia(wp);
    const wixUpdated = productUpdatedRaw(wp) ? new Date(productUpdatedRaw(wp)).getTime() : 0;
    const externalUpdated = productUpdatedIso(wp);

    const matchId = await findLocalProductId(admin, channelId, wixId);
    let existing: { id: number; updated_at?: string; category_id?: number | null } | null = null;
    if (matchId) {
      const { data: row } = await admin
        .from("product_items")
        .select("id, updated_at, category_id")
        .eq("id", matchId)
        .maybeSingle();
      if (row?.id) {
        existing = {
          id: num(row.id),
          updated_at: row.updated_at as string | undefined,
          category_id: row.category_id as number | null,
        };
      }
    }

    if (existing) {
      // Categorias fora da seleção não são sobrescritas pela importação.
      if (!isCategoryAllowed(filter, existing.category_id)) {
        skipped++;
        continue;
      }
      const localUpdated = existing.updated_at ? new Date(String(existing.updated_at)).getTime() : 0;
      if (wixUpdated && localUpdated && wixUpdated <= localUpdated) {
        // Produto já atualizado, mas as variantes podem nunca ter sido importadas.
        await ensureVariants(admin, Number(existing.id), wp);
        skipped++;
        continue;
      }
      const { error } = await admin
        .from("product_items")
        .update({
          name: String(wp.name || "Produto"),
          description: descriptionToText(wp.description) || null,
          price: pricing.price,
          currency: pricing.currency,
          stock: pricing.stock,
          media: media.length ? media : undefined,
          status: wp.visible === false ? "inactive" : "active",
          external_updated_at: externalUpdated,
          updated_at: new Date().toISOString(),
        })
        .eq("id", existing.id);
      if (error) throw error;

      const variantData = extractVariantData(wp);
      if (variantData.variants.length) {
        await replaceVariants(admin, Number(existing.id), variantData);
      }
      await saveProductLink(admin, Number(existing.id), wixId, channelId);
      await tagCategoryChannel(admin, existing.category_id, channelId);
      updated++;
    } else {
      const { data: insertedRow, error } = await admin
        .from("product_items")
        .insert({
          name: String(wp.name || "Produto"),
          description: descriptionToText(wp.description) || null,
          price: pricing.price,
          currency: pricing.currency,
          stock: pricing.stock,
          media: media.length ? media : [],
          status: wp.visible === false ? "inactive" : "active",
          external_source: "wix",
          external_id: wixId,
          external_updated_at: externalUpdated,
        })
        .select("id")
        .single();
      if (error) throw error;

      const variantData = extractVariantData(wp);
      if (insertedRow?.id && variantData.variants.length) {
        await replaceVariants(admin, Number(insertedRow.id), variantData);
      }
      if (insertedRow?.id) {
        await saveProductLink(admin, num(insertedRow.id), wixId, channelId);
      }
      inserted++;
    }
  }

  return { inserted, updated, skipped, total: wixProducts.length };
}

interface PushResult {
  created: number;
  updated: number;
  failed: number;
  invalid: number;
  sent: number;
  total: number;
  failures: PushFailure[];
  lastError: string | null;
}

async function pushProducts(
  admin: SupabaseClient,
  apiKey: string,
  siteId: string,
  channelId = 0
): Promise<PushResult> {
  const filter = await getCategoryFilter(admin);
  const { data: locals } = await admin.from("product_items").select("*");
  const all = (locals || []) as Record<string, unknown>[];

  // Vínculos por canal: quem é deste canal e quem já é de outra loja.
  const mine = new Map<number, string>();
  const others = new Set<number>();
  if (channelId > 0) {
    const { data: linkRows } = await admin
      .from("product_channel_links")
      .select("product_id, channel_id, external_id")
      .not("channel_id", "is", null);
    for (const row of (linkRows || []) as Array<{
      product_id: number;
      channel_id: number;
      external_id: string;
    }>) {
      const pid = num(row.product_id);
      if (!pid) continue;
      if (num(row.channel_id) === channelId) {
        const ext = row.external_id ? String(row.external_id) : "";
        if (ext) mine.set(pid, ext);
      } else {
        others.add(pid);
      }
    }
  }

  // Com vínculo já salvo, o envio de um canal manda SÓ o que é dele.
  // Sem nenhum vínculo ainda (primeira sincronização), entra o catálogo livre —
  // mas nunca o que já pertence a outra loja.
  const list =
    channelId > 0 && mine.size > 0
      ? all.filter((p) => mine.has(num(p.id)))
      : channelId > 0
        ? all.filter((p) => !others.has(num(p.id)))
        : all;

  // Produtos com variantes não têm o variantsInfo reenviado (evita apagar opções no Wix).
  // O preço de cada variação também serve de preço do produto quando ele está sem preço.
  const { data: skuRows } = await admin.from("product_skus").select("product_id, price");
  const skuList = (skuRows || []) as Array<{ product_id: number; price: number | null }>;
  const productsWithVariants = new Set<number>(skuList.map((r) => Number(r.product_id)));
  const minSkuPrice = new Map<number, number>();
  for (const row of skuList) {
    const pid = num(row.product_id);
    const value = num(row.price);
    if (!pid || value <= 0) continue;
    const current = minSkuPrice.get(pid);
    minSkuPrice.set(pid, current == null ? value : Math.min(current, value));
  }
  let created = 0;
  let updated = 0;
  let failed = 0;
  let invalid = 0;
  let sent = 0;
  let lastError: string | null = null;
  const failures: PushFailure[] = [];

  for (const local of list) {
    const source = local.external_source as string | null;
    if (source && source !== "wix") continue;
    // Categorias fora da seleção não são enviadas ao Wix.
    if (!isCategoryAllowed(filter, local.category_id)) continue;

    const productId = Number(local.id);
    const productName = String(local.name || `#${productId}`);

    // Preço: usa o do produto ou, se estiver vazio, o menor preço das variações.
    const price = effectivePrice(local, minSkuPrice.get(productId) ?? null);
    const pushable: Record<string, unknown> = price > 0 ? { ...local, price } : local;

    // Cadastro incompleto não vai para o Wix — e agora fica registrado o motivo.
    const problem = validateForWixPush(pushable);
    if (problem) {
      invalid += 1;
      failures.push({ product_id: productId, name: productName, reason: problem, kind: "validation" });
      continue;
    }

    sent += 1;
    const linkedId = channelId > 0 ? mine.get(productId) || null : null;
    const legacyId = local.external_id as string | null;
    const externalId = linkedId || (channelId > 0 ? null : legacyId);
    try {
      if (externalId) {
        try {
          await withWixRetry(() =>
            updateWixProduct(apiKey, siteId, externalId, pushable, {
              omitVariants: productsWithVariants.has(productId),
            })
          );
          await saveProductLink(admin, productId, externalId, channelId);
          await admin
            .from("product_items")
            .update({ external_updated_at: new Date().toISOString() })
            .eq("id", local.id);
          updated++;
        } catch (updateError) {
          // Vínculo antigo apontando para um produto que não existe mais no Wix:
          // em vez de falhar para sempre, cria de novo e reata o vínculo.
          if (!isMissingWixProductError(updateError)) throw updateError;
          const newId = await withWixRetry(() => createWixProduct(apiKey, siteId, pushable));
          if (newId) {
            await admin
              .from("product_items")
              .update({
                external_source: "wix",
                external_id: newId,
                external_updated_at: new Date().toISOString(),
              })
              .eq("id", local.id);
            await saveProductLink(admin, productId, newId, channelId);
          }
          created++;
        }
      } else {
        const newId = await withWixRetry(() => createWixProduct(apiKey, siteId, pushable));
        if (newId) {
          await admin
            .from("product_items")
            .update({
              external_source: "wix",
              external_id: newId,
              external_updated_at: new Date().toISOString(),
            })
            .eq("id", local.id);
          await saveProductLink(admin, productId, newId, channelId);
        }
        created++;
      }
    } catch (e) {
      failed++;
      lastError = e instanceof Error ? e.message : String(e);
      failures.push({ product_id: productId, name: productName, reason: lastError, kind: "channel" });
    }
  }

  return { created, updated, failed, invalid, sent, total: list.length, failures, lastError };
}

/** Resumo legível do envio, com os primeiros motivos de falha. */
function pushSummary(r: PushResult): string {
  const parts = [
    r.created ? `${r.created} criado(s)` : "",
    r.updated ? `${r.updated} atualizado(s)` : "",
    r.failed ? `${r.failed} falha(s)` : "",
    r.invalid ? `${r.invalid} com cadastro incompleto` : "",
  ].filter(Boolean);
  const samples = r.failures
    .slice(0, 3)
    .map((f) => `${f.name}: ${f.reason}`)
    .join(" | ");
  const head = parts.length ? `Envio ao Wix: ${parts.join(", ")}.` : "Envio ao Wix: nada a enviar.";
  return samples ? `${head} Ex.: ${samples}` : head;
}

interface SyncCounts {
  inserted: number;
  updated: number;
  pushed: number;
  failed: number;
  total: number;
  blocked?: boolean;
  errorMessage?: string;
}

interface PushFailure {
  product_id: number;
  name: string;
  reason: string;
  kind: "validation" | "channel";
}

/**
 * Validação antes de falar com o Wix: evita gastar chamada de API com produto
 * que o Wix vai recusar de qualquer jeito (e permite explicar o motivo).
 */
function validateForWixPush(local: Record<string, unknown>): string | null {
  if (!String(local.name || "").trim()) return "Sem nome";
  if (num(local.price) <= 0) return "Sem preço válido — o Wix não aceita produto com preço zero";
  if (!String(local.currency || "").trim()) return "Moeda não definida";
  return null;
}

function isRetryableWixError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  return /Wix (429|5\d\d)|fetch failed|network|timeout|timed out/i.test(msg);
}

/** Repete a chamada em erros passageiros (limite de requisições / instabilidade). */
async function withWixRetry<T>(run: () => Promise<T>, attempts = 3): Promise<T> {
  let lastError: unknown = null;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return await run();
    } catch (error) {
      lastError = error;
      if (!isRetryableWixError(error) || attempt === attempts - 1) throw error;
      await new Promise((resolve) => setTimeout(resolve, 700 * (attempt + 1)));
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

function isMissingWixProductError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  return /does not exist|Not Found|\(404\)|Wix 404/i.test(msg);
}

async function logHistory(
  admin: SupabaseClient,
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
      channel_key: "wix",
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
  } catch (_e) {
    // histórico é best-effort: nunca deve quebrar a sincronização
  }
}

async function syncSingleProduct(
  admin: SupabaseClient,
  apiKey: string,
  siteId: string,
  productId: number,
  filter: SyncFilter
): Promise<SyncCounts> {
  const counts: SyncCounts = { inserted: 0, updated: 0, pushed: 0, failed: 0, total: 1 };
  const { data: local } = await admin
    .from("product_items")
    .select("*")
    .eq("id", productId)
    .maybeSingle();

  if (!local) {
    counts.failed = 1;
    return counts;
  }

  // Bloqueia o produto se a categoria dele não estiver liberada.
  if (!isCategoryAllowed(filter, local.category_id)) {
    return { ...counts, blocked: true };
  }

  const pushable = await withPriceFromSkus(admin, local);
  const externalId = (local.external_id as string | null) || null;
  try {
    if (externalId) {
      const wp = await getWixProduct(apiKey, siteId, externalId);
      const wixUpdated = productUpdatedRaw(wp) ? new Date(productUpdatedRaw(wp)).getTime() : 0;
      const localUpdated = local.updated_at ? new Date(String(local.updated_at)).getTime() : 0;

      if (wixUpdated && wixUpdated > localUpdated) {
        const pricing = extractPricing(wp);
        const media = extractMedia(wp);
        const { error } = await admin
          .from("product_items")
          .update({
            name: String(wp.name || local.name || "Produto"),
            description: descriptionToText(wp.description) || null,
            price: pricing.price,
            currency: pricing.currency,
            stock: pricing.stock,
            media: media.length ? media : undefined,
            status: wp.visible === false ? "inactive" : "active",
            external_updated_at: productUpdatedIso(wp),
            updated_at: new Date().toISOString(),
          })
          .eq("id", local.id);
        if (error) throw error;
        counts.updated = 1;
        await ensureVariants(admin, Number(local.id), wp);
      } else {
        const { count: variantCount } = await admin
          .from("product_variants")
          .select("id", { count: "exact", head: true })
          .eq("product_id", local.id);
        await updateWixProduct(apiKey, siteId, externalId, pushable, {
          omitVariants: Boolean(variantCount && variantCount > 0),
        });
        await admin
          .from("product_items")
          .update({ external_updated_at: new Date().toISOString() })
          .eq("id", local.id);
        counts.pushed = 1;
      }
    } else {
      const newId = await createWixProduct(apiKey, siteId, pushable);
      if (newId) {
        await admin
          .from("product_items")
          .update({
            external_source: "wix",
            external_id: newId,
            external_updated_at: new Date().toISOString(),
          })
          .eq("id", local.id);
      }
      counts.pushed = 1;
    }
  } catch (e) {
    counts.failed = 1;
    counts.errorMessage = e instanceof Error ? e.message : String(e);
  }
  return counts;
}

// ---------------------------------------------------------------------------
// Variantes do Wix → product_variants (grupos de opções) + product_skus (combos)
// ---------------------------------------------------------------------------
interface ImportedVariant {
  name: string;
  options: string[];
  sortOrder: number;
}

interface ImportedSku {
  label: string;
  options: string[];
  price: number;
  stock: number | null;
}

function variantEntries(product: Record<string, unknown>): Record<string, unknown>[] {
  const info = asObj(product.variantsInfo);
  const list = Array.isArray(info.variants)
    ? info.variants
    : Array.isArray(product.variants)
      ? product.variants
      : [];
  return (list as unknown[]).map(asObj);
}

/** Aceita os formatos: [{optionName,value}], [{option,value}], [{name,value}] e { nome: valor }. */
function variantChoicePairs(
  variant: Record<string, unknown>,
  choiceLookup?: Map<string, { name: string; value: string }>
): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  const arr = Array.isArray(variant.options)
    ? (variant.options as unknown[])
    : Array.isArray(variant.choices)
      ? (variant.choices as unknown[])
      : null;

  if (arr) {
    for (const raw of arr) {
      if (typeof raw === "string") {
        const hit = choiceLookup?.get(raw);
        if (hit) out.push([hit.name, hit.value]);
        continue;
      }
      const c = asObj(raw);
      const name = String(c.optionName || c.name || c.option || c.key || "").trim();
      const value = String(c.value || c.optionValue || c.choice || "").trim();
      if (name && value) {
        out.push([name, value]);
        continue;
      }
      // Formato novo: a variante só aponta o ID da opção escolhida.
      const ids: string[] = [];
      if (Array.isArray(c.optionChoiceIds)) {
        for (const id of c.optionChoiceIds as unknown[]) ids.push(String(id));
      }
      if (c.optionChoiceId != null) ids.push(String(c.optionChoiceId));
      if (c.choiceId != null) ids.push(String(c.choiceId));
      for (const id of ids) {
        const hit = choiceLookup?.get(id);
        if (hit) out.push([hit.name, hit.value]);
      }
    }
    return out;
  }

  const obj = asObj(variant.choices);
  for (const [name, value] of Object.entries(obj)) {
    if (typeof value === "string" && value.trim()) out.push([name.trim(), value.trim()]);
  }
  return out;
}

/** Mapa ID da opção → {grupo, valor} a partir de product.options. */
function buildChoiceLookup(
  declared: Record<string, unknown>[]
): Map<string, { name: string; value: string }> {
  const lookup = new Map<string, { name: string; value: string }>();
  for (const option of declared) {
    const name = String(option.name || "").trim();
    if (!name) continue;
    const choices = Array.isArray(option.choices) ? (option.choices as unknown[]).map(asObj) : [];
    for (const choice of choices) {
      const value = String(choice.value || choice.name || "").trim();
      const id = choice._id || choice.id || choice.choiceId || choice.key;
      if (value && id != null) lookup.set(String(id), { name, value });
    }
  }
  return lookup;
}

function extractVariantData(product: Record<string, unknown>): {
  variants: ImportedVariant[];
  skus: ImportedSku[];
} {
  const entries = variantEntries(product);
  if (!entries.length) return { variants: [], skus: [] };

  const declared = Array.isArray(product.options)
    ? (product.options as unknown[]).map(asObj)
    : [];
  const choiceLookup = buildChoiceLookup(declared);
  const pairsPerVariant = entries.map((v) => variantChoicePairs(v, choiceLookup));
  const names: string[] = [];
  for (const pairs of pairsPerVariant) {
    for (const [name] of pairs) if (!names.includes(name)) names.push(name);
  }
  if (!names.length) return { variants: [], skus: [] };

  const declaredNames = declared
    .map((o) => String(o.name || "").trim())
    .filter((n) => names.includes(n));
  const orderedNames = [...declaredNames, ...names.filter((n) => !declaredNames.includes(n))];

  const valuesMap = new Map<string, string[]>();
  orderedNames.forEach((n) => valuesMap.set(n, []));
  for (const option of declared) {
    const name = String(option.name || "").trim();
    const bucket = valuesMap.get(name);
    if (!bucket) continue;
    const choices = Array.isArray(option.choices) ? (option.choices as unknown[]).map(asObj) : [];
    for (const choice of choices) {
      const value = String(choice.value || choice.name || "").trim();
      if (value && !bucket.includes(value)) bucket.push(value);
    }
  }

  const skus: ImportedSku[] = [];
  const seen = new Set<string>();
  pairsPerVariant.forEach((pairs, index) => {
    const map = new Map(pairs);
    const options = orderedNames.map((n) => map.get(n) || "");
    const bucketOf = (n: string) => valuesMap.get(n);
    orderedNames.forEach((n, i) => {
      const value = options[i];
      const bucket = bucketOf(n);
      if (bucket && value && !bucket.includes(value)) bucket.push(value);
    });
    if (options.some((o) => !o)) return;
    const label = options.join(" / ");
    if (seen.has(label)) return;
    seen.add(label);

    const variant = entries[index];
    const priceObj = asObj(variant.price);
    const inventory = asObj(variant.inventory);
    const price = num(
      priceObj.actualPrice ?? priceObj.discountedPrice ?? priceObj.price ?? variant.price
    );
    const rawStock =
      inventory.quantity ?? variant.stock ?? variant.quantity ?? null;
    const stock = rawStock != null ? num(rawStock) : null;

    skus.push({ label, options, price, stock });
  });

  const variants = orderedNames
    .map((name, index) => ({ name, options: valuesMap.get(name) || [], sortOrder: index }))
    .filter((v) => v.options.length > 0);

  return { variants, skus };
}

async function replaceVariants(
  admin: SupabaseClient,
  productId: number,
  data: { variants: ImportedVariant[]; skus: ImportedSku[] }
): Promise<void> {
  await admin.from("product_skus").delete().eq("product_id", productId);
  await admin.from("product_variants").delete().eq("product_id", productId);
  if (!data.variants.length) return;

  await admin.from("product_variants").insert(
    data.variants.map((v) => ({
      product_id: productId,
      name: v.name,
      options: v.options,
      sort_order: v.sortOrder,
    }))
  );

  const usableSkus = data.skus.filter((s) => s.options.some((o) => Boolean(o)));
  if (usableSkus.length) {
    await admin.from("product_skus").insert(
      usableSkus.map((s) => ({
        product_id: productId,
        label: s.label,
        options: s.options,
        price: s.price > 0 ? s.price : null,
        stock: s.stock,
      }))
    );
  }
}

/** Só importa variantes quando o produto local ainda não tem nenhuma. */
async function ensureVariants(
  admin: SupabaseClient,
  productId: number,
  wixProduct: Record<string, unknown>
): Promise<void> {
  const { count } = await admin
    .from("product_variants")
    .select("id", { count: "exact", head: true })
    .eq("product_id", productId);
  if (count && count > 0) return;
  const data = extractVariantData(wixProduct);
  if (!data.variants.length) return;
  await replaceVariants(admin, productId, data);
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ error: "Método não permitido." }, 405);
  }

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
    const action = String(body.action || "status");
    // Canal (loja) que está sincronizando: a credencial e os vínculos são dele.
    const channelId = num(body.channel_id);

    const wixConfig = await getWixConfig(admin, channelId);
    const wixApiKey = wixConfig.key;

    if (action === "status") {
      return json({ ok: true, configured: !!wixApiKey });
    }

    if (action === "history") {
      const limit = Math.min(Math.max(Number(body.limit) || 100, 1), 500);
      const { data, error } = await admin
        .from("sync_history")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(limit);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true, history: data || [] });
    }

    if (action === "get_category_filter") {
      const ids = await getCategoryFilter(admin);
      return json({ ok: true, category_ids: ids });
    }

    if (action === "set_category_filter") {
      const ids = Array.isArray(body.category_ids) ? (body.category_ids as unknown[]) : [];
      const saved = await saveCategoryFilter(admin, ids);
      return json({ ok: true, category_ids: saved });
    }

    if (action === "set_auto_sync") {
      const id = Number(body.product_id);
      if (!id) return json({ error: "Produto inválido." }, 400);
      const enabled = !!body.enabled;
      const { error } = await admin
        .from("product_items")
        .update({ auto_sync: enabled })
        .eq("id", id);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true, auto_sync: enabled });
    }

    if (!wixApiKey) {
      return json(
        {
          error:
            channelId > 0
              ? "Este canal ainda não tem chave de API do Wix. Abra Canais, edite o canal e cole a chave da loja dele."
              : "Nenhuma chave do Wix salva. Configure em Canais de Vendas.",
        },
        400
      );
    }
    if (!wixConfig.siteId) {
      return json(
        {
          error:
            channelId > 0
              ? "Informe o ID do site Wix deste canal (Canais → Editar canal)."
              : "Informe o ID do site (Wix Site ID) em Canais de Vendas.",
        },
        400
      );
    }
    const wixSiteId = wixConfig.siteId;

    if (action === "preview_delete") {
      if (channelId <= 0) {
        return json({ error: "Escolha o canal Wix para ver o que será apagado." }, 400);
      }
      const wixProducts = await queryWixProducts(wixApiKey, wixSiteId, 50);
      const read = await queryWixCategories(wixApiKey, wixSiteId);
      return json({
        ok: true,
        productsTotal: wixProducts.length,
        productNames: wixProducts.slice(0, 40).map((p) => String(p.name || p.id || "")),
        categories: read.categories.slice(0, 100).map((c) => ({ id: c.id, name: c.name })),
        categoriesTotal: read.categories.length,
        categoriesApi: read.api ? read.api.listPath : null,
        categoriesApiMethod: read.api ? read.api.listMethod : null,
        categoriesApiLabel: read.api ? read.api.label : null,
        categoriesCanDelete: read.api ? read.api.canDelete !== false : null,
        categoryAttempts: read.attempts,
        categoriesError: read.error,
      });
    }

    if (action === "delete_all") {
      if (channelId <= 0) {
        return json(
          { error: "Escolha o canal Wix cujos produtos serão apagados (abra o canal e use a zona de risco)." },
          400
        );
      }
      if (body.confirm !== true) {
        return json({ error: "Confirme a exclusão: esta ação apaga produtos no site Wix e não tem volta." }, 400);
      }
      const wipe = await wipeWixSite(admin, wixApiKey, wixSiteId, channelId, {
        alsoCategories: body.delete_categories !== false,
        maxItems: Math.min(Math.max(Number(body.max_items) || 200, 1), 500),
      });
      const msgParts = [
        `Exclusão no Wix: ${wipe.deleted} produto(s) apagado(s)`,
        wipe.failed ? `${wipe.failed} falha(s)` : "",
        wipe.pending ? `${wipe.pending} restante(s)` : "",
        wipe.categoriesDeleted ? `${wipe.categoriesDeleted} categoria(s) apagada(s)` : "",
        wipe.categoriesFailed ? `${wipe.categoriesFailed} categoria(s) com falha` : "",
      ].filter(Boolean);
      await logHistory(admin, {
        scope: "all",
        source: "manual",
        counts: {
          inserted: 0,
          updated: 0,
          pushed: 0,
          failed: wipe.failed,
          total: wipe.total,
        },
        status: wipe.failed > 0 || wipe.categoriesFailed > 0 ? "partial" : "success",
        action: "delete",
        affectedTable: "products",
        message: msgParts.join(", ").concat(".").concat(
          wipe.failures.length ? ` Ex.: ${wipe.failures.map((f) => `${f.name}: ${f.reason}`).join(" | ")}` : ""
        ),
        triggeredBy,
      });
      await admin
        .from("channel_sites")
        .update({ last_synced_at: new Date().toISOString() })
        .eq("id", channelId);
      return json({ ok: true, ...wipe });
    }

    if (action === "pull") {
      const r = await pullProducts(admin, wixApiKey, wixSiteId, channelId);
      await logHistory(admin, {
        scope: "all",
        source: "manual",
        counts: { inserted: r.inserted, updated: r.updated, pushed: 0, failed: 0, total: r.total },
        status: "success",
        action: "receive",
        affectedTable: "products",
        message: "Importação do Wix concluída.",
        triggeredBy,
      });
      return json({ ok: true, ...r });
    }

    if (action === "push") {
      const r = await pushProducts(admin, wixApiKey, wixSiteId, channelId);
      await logHistory(admin, {
        scope: "all",
        source: "manual",
        counts: { inserted: 0, updated: 0, pushed: r.created + r.updated, failed: r.failed, total: r.total },
        status: r.failed > 0 || r.invalid > 0 ? "partial" : "success",
        action: "send",
        affectedTable: "products",
        message: pushSummary(r),
        triggeredBy,
      });
      return json({ ok: true, ...r });
    }

    if (action === "products") {
      const pulled = await pullProducts(admin, wixApiKey, wixSiteId, channelId);
      const pushed = await pushProducts(admin, wixApiKey, wixSiteId, channelId);
      const counts: SyncCounts = {
        inserted: pulled.inserted,
        updated: pulled.updated,
        pushed: pushed.created + pushed.updated,
        failed: pushed.failed,
        total: pulled.total + pushed.total,
      };
      await logHistory(admin, {
        scope: "all",
        source: "manual",
        counts,
        status: counts.failed > 0 || pushed.invalid > 0 ? "partial" : "success",
        action: "sync",
        affectedTable: "products",
        message: `Sincronização completa nos dois sentidos. ${pushSummary(pushed)}`,
        triggeredBy,
      });
      return json({
        ok: true,
        ...counts,
        skipped: pulled.skipped,
        invalid: pushed.invalid,
        failures: pushed.failures,
      });
    }

    if (action === "sync_product") {
      const id = Number(body.product_id);
      if (!id) return json({ error: "Produto inválido." }, 400);
      const source = String(body.source || "manual");
      const filter = await getCategoryFilter(admin);
      const counts = await syncSingleProduct(admin, wixApiKey, wixSiteId, id, filter);
      if (counts.blocked) {
        return json({
          ok: false,
          blocked: true,
          error:
            "Este produto pertence a uma categoria que não está liberada para sincronizar. Ajuste as categorias em Integração Wix.com.",
          ...counts,
        });
      }
      await logHistory(admin, {
        scope: `product:${id}`,
        source,
        counts,
        status: counts.failed > 0 ? "error" : "success",
        action: "sync",
        affectedTable: "products",
        message:
          counts.failed > 0
            ? `Falha ao sincronizar o produto. ${counts.errorMessage || ""}`.trim()
            : "Produto sincronizado.",
        triggeredBy,
      });
      if (counts.failed > 0) {
        return json({
          ok: false,
          error: counts.errorMessage
            ? `Falha ao sincronizar o produto com o Wix: ${counts.errorMessage}`
            : "Falha ao sincronizar o produto com o Wix.",
          ...counts,
        });
      }
      return json({ ok: true, ...counts });
    }

    if (action === "set_price_and_push") {
      const id = Number(body.product_id);
      const price = Number(body.price);
      if (!id) return json({ error: "Produto inválido." }, 400);
      if (!Number.isFinite(price) || price <= 0) {
        return json({ error: "Informe um preço maior que zero (ex.: 129.90)." }, 400);
      }

      const { data: localRow } = await admin
        .from("product_items")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (!localRow) return json({ error: "Produto não encontrado." }, 400);

      const updated = { ...(localRow as Record<string, unknown>), price };
      const problem = validateForWixPush(updated);
      if (problem) return json({ error: problem }, 400);

      const { error: saveError } = await admin
        .from("product_items")
        .update({ price, updated_at: new Date().toISOString() })
        .eq("id", id);
      if (saveError) return json({ error: saveError.message }, 500);

      const { count: skuCount } = await admin
        .from("product_skus")
        .select("id", { count: "exact", head: true })
        .eq("product_id", id);
      const omitVariants = (skuCount ?? 0) > 0;

      // Vínculo deste canal (quando existe) é quem manda no envio.
      let externalId = "";
      if (channelId > 0) {
        const { data: link } = await admin
          .from("product_channel_links")
          .select("external_id")
          .eq("channel_id", channelId)
          .eq("product_id", id)
          .maybeSingle();
        externalId = String(link?.external_id || "");
      } else {
        externalId = String(localRow.external_id || "");
      }

      try {
        let sentId = externalId;
        if (externalId) {
          await withWixRetry(() =>
            updateWixProduct(wixApiKey, wixSiteId, externalId, updated, { omitVariants })
          );
        } else {
          sentId = await withWixRetry(() => createWixProduct(wixApiKey, wixSiteId, updated));
        }
        if (!sentId) return json({ error: "O Wix não devolveu o identificador do produto." }, 500);

        await saveProductLink(admin, id, sentId, channelId);
        await admin
          .from("product_items")
          .update({
            external_source: "wix",
            external_id: sentId,
            external_updated_at: new Date().toISOString(),
          })
          .eq("id", id);

        return json({ ok: true, product_id: id, external_id: sentId, price });
      } catch (e) {
        return json(
          { ok: false, error: e instanceof Error ? e.message : "O Wix recusou o produto." },
          200
        );
      }
    }

    if (action === "sync_automatic") {
      const filter = await getCategoryFilter(admin);
      const { data: autoProducts } = await admin
        .from("product_items")
        .select("id, category_id")
        .eq("auto_sync", true);
      const list = (
        (autoProducts || []) as Array<{ id: number; category_id: number | null }>
      ).filter((p) => isCategoryAllowed(filter, p.category_id));
      const counts: SyncCounts = { inserted: 0, updated: 0, pushed: 0, failed: 0, total: list.length };
      for (const p of list) {
        const r = await syncSingleProduct(admin, wixApiKey, wixSiteId, p.id, filter);
        counts.updated += r.updated;
        counts.pushed += r.pushed;
        counts.failed += r.failed;
      }
      await logHistory(admin, {
        scope: "automatic",
        source: "automatic",
        counts,
        status: counts.failed > 0 ? "partial" : "success",
        action: "sync",
        affectedTable: "products",
        message: `Sincronização automática de ${counts.total} produto(s).`,
        triggeredBy,
      });
      return json({ ok: true, ...counts });
    }

    return json({ error: "Ação desconhecida." }, 400);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Erro interno." }, 500);
  }
});
