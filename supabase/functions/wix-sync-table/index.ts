import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.7";

/**
 * SINCRONIZAÇÃO POR TABELA — canal Wix
 *
 * Cada assunto tem a sua própria rotina, para que o painel mostre botões
 * separados: Categorias, Cadastro (contatos), Pedidos e Inbox.
 * Produtos já são tratados pela função `wix-products`.
 *
 * Regras:
 *  - nada local é apagado por aqui; a exclusão acontece SEMPRE no site Wix;
 *  - quando o Wix não permite apagar algo, a resposta diz o motivo real;
 *  - o vínculo guardado (external_id) evita duplicar registros.
 */

const SUPABASE_URL = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
const SUPABASE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") || "";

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

const str = (v: unknown): string => (v == null ? "" : String(v)).trim();

// ---------------------------------------------------------------------------
// Credencial do canal (mesma criptografia usada nas demais funções)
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

async function decryptKey(enc: string): Promise<string> {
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

async function getWixConfig(
  admin: SupabaseClient,
  channelId: number
): Promise<{ key: string; siteId: string }> {
  if (channelId <= 0) return { key: "", siteId: "" };
  const { data } = await admin
    .from("channel_sites")
    .select("api_key_encrypted, site_id")
    .eq("id", channelId)
    .maybeSingle();
  const enc = (data?.api_key_encrypted as string | null) || null;
  const siteId = str(data?.site_id);
  if (!enc) return { key: "", siteId };
  return { key: await decryptKey(enc), siteId };
}

// ---------------------------------------------------------------------------
// Chamadas ao Wix com resposta real (nunca engolimos o erro)
// ---------------------------------------------------------------------------
interface WixCallResult {
  ok: boolean;
  status: number;
  data: Record<string, unknown>;
  raw: string;
}

async function wixCall(
  apiKey: string,
  siteId: string,
  path: string,
  init?: RequestInit
): Promise<WixCallResult> {
  const res = await fetch(`${WIX_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      "wix-site-id": siteId,
      ...(init?.headers || {}),
    },
  });
  const raw = await res.text();
  let data: Record<string, unknown> = {};
  try {
    data = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
  } catch {
    data = {};
  }
  return { ok: res.ok, status: res.status, data, raw };
}

function wixReason(r: WixCallResult): string {
  if (r.status === 401 || r.status === 403) {
    return `O Wix negou o acesso (${r.status}). A chave de API precisa ter permissão de leitura e escrita para este assunto. ${r.raw.slice(0, 200)}`;
  }
  if (r.status === 404) {
    return `Este endereço não existe neste site (404). ${r.raw.slice(0, 200)}`;
  }
  if (r.status === 501) {
    return `Este site usa outro formato de catálogo e não aceita esta operação (501). ${r.raw.slice(0, 200)}`;
  }
  return `Wix ${r.status}: ${r.raw.slice(0, 240)}`;
}

// ---------------------------------------------------------------------------
// CATEGORIAS
// ---------------------------------------------------------------------------
interface CategorySource {
  listPath: string;
  listKey: "categories" | "collections";
  createPath: string;
  createBody: (name: string) => Record<string, unknown>;
  deleteRoot: string;
  label: string;
  listBody: Record<string, unknown>;
}

const CATEGORY_SOURCES: CategorySource[] = [
  {
    listPath: "/categories/v1/categories/query",
    listKey: "categories",
    createPath: "/categories/v1/categories",
    createBody: (name) => ({
      category: { name, treeReference: { appNamespace: "@wix/stores", treeKey: null } },
    }),
    deleteRoot: "/categories/v1/categories",
    label: "Categorias (catálogo novo)",
    listBody: {
      query: { cursorPaging: { limit: 100 } },
      treeReference: { appNamespace: "@wix/stores", treeKey: null },
    },
  },
  {
    listPath: "/stores-reader/v1/collections/query",
    listKey: "collections",
    createPath: "/stores/v1/collections",
    createBody: (name) => ({ collection: { name } }),
    deleteRoot: "/stores/v1/collections",
    label: "Coleções (catálogo antigo)",
    listBody: { query: { paging: { limit: 100, offset: 0 } }, includeNumberOfProducts: false },
  },
];

interface Attempt {
  path: string;
  status: number | null;
  ok: boolean;
  detail: string | null;
}

interface CategoryRead {
  items: { id: string; name: string }[];
  source: CategorySource | null;
  attempts: Attempt[];
}

async function readWixCategories(apiKey: string, siteId: string): Promise<CategoryRead> {
  const attempts: Attempt[] = [];
  for (const source of CATEGORY_SOURCES) {
    const r = await wixCall(apiKey, siteId, source.listPath, {
      method: "POST",
      body: JSON.stringify(source.listBody),
    });
    if (r.ok) {
      const raw = r.data[source.listKey];
      const list = (Array.isArray(raw) ? raw : []) as Record<string, unknown>[];
      const items = list
        .map((c) => ({ id: str(c.id || c._id), name: str(c.name || c.title) }))
        .filter((c) => c.id);
      return { items, source, attempts };
    }
    attempts.push({
      path: source.listPath,
      status: r.status,
      ok: false,
      detail: r.raw.slice(0, 200) || null,
    });
  }
  return { items: [], source: null, attempts };
}

async function pullCategories(
  admin: SupabaseClient,
  apiKey: string,
  siteId: string,
  channelId: number
): Promise<Record<string, unknown>> {
  const read = await readWixCategories(apiKey, siteId);
  if (!read.source) {
    return {
      ok: false,
      error: `Não foi possível ler as categorias no Wix. ${read.attempts
        .map((a) => `${a.path} (${a.status ?? "sem resposta"})`)
        .join("; ")}`,
      attempts: read.attempts,
    };
  }

  const { data: locals } = await admin
    .from("product_categories")
    .select("id, name, channel_id, external_id");
  const localRows = (locals || []) as Array<{
    id: number;
    name: string;
    channel_id: number | null;
    external_id: string | null;
  }>;
  const byExternal = new Map<string, number>();
  const byName = new Map<string, number>();
  for (const row of localRows) {
    if (row.external_id) byExternal.set(str(row.external_id), num(row.id));
    if (row.name && row.channel_id == null) byName.set(row.name.toLowerCase(), num(row.id));
  }

  let inserted = 0;
  let linked = 0;
  let skipped = 0;
  for (const item of read.items) {
    const known = byExternal.get(item.id);
    if (known) {
      const row = localRows.find((r) => num(r.id) === known);
      if (row && row.name !== item.name) {
        await admin.from("product_categories").update({ name: item.name }).eq("id", known);
      }
      skipped++;
      continue;
    }
    const sameName = byName.get(item.name.toLowerCase());
    if (sameName) {
      await admin
        .from("product_categories")
        .update({ external_id: item.id, external_source: "wix" })
        .eq("id", sameName);
      linked++;
      continue;
    }
    const { error } = await admin.from("product_categories").insert({
      name: item.name || "Categoria",
      channel_id: channelId,
      external_id: item.id,
      external_source: "wix",
    });
    if (error) {
      skipped++;
      continue;
    }
    inserted++;
  }

  return {
    ok: true,
    inserted,
    linked,
    skipped,
    total: read.items.length,
    source: read.source.label,
    attempts: read.attempts,
  };
}

interface CategoryCreateCandidate {
  path: string;
  label: string;
  body: Record<string, unknown>;
}

/**
 * Endereços e corpos de criação de categoria.
 *
 * O mesmo cuidado que já existe na leitura e na exclusão vale aqui: o Wix muda
 * o endereço e o formato conforme a geração do catálogo do site. Por isso a
 * criação testa as combinações conhecidas, começando pelo endereço que a
 * LEITURA confirmou funcionar neste site, e aceita a primeira que responder.
 */
function categoryCreateCandidates(
  name: string,
  preferredPath: string | null
): CategoryCreateCandidate[] {
  const treeReference = { appNamespace: "@wix/stores" };
  const list: CategoryCreateCandidate[] = [
    {
      path: "/categories/v1/categories",
      label: "categorias com referência de árvore",
      body: { category: { name, treeReference } },
    },
    {
      path: "/categories/v1/categories",
      label: "categorias",
      body: { category: { name } },
    },
    {
      path: "/categories/v1/categories",
      label: "categorias (corpo simples)",
      body: { name },
    },
    {
      path: "/stores/v1/collections",
      label: "coleções (catálogo antigo)",
      body: { collection: { name } },
    },
    {
      path: "/stores/v1/collections",
      label: "coleções (corpo simples)",
      body: { name },
    },
  ];
  if (!preferredPath) return list;
  const preferred = list.filter((c) => c.path === preferredPath);
  const rest = list.filter((c) => c.path !== preferredPath);
  return [...preferred, ...rest];
}

async function pushCategories(
  admin: SupabaseClient,
  apiKey: string,
  siteId: string,
  channelId: number
): Promise<Record<string, unknown>> {
  const { data } = await admin
    .from("product_categories")
    .select("id, name, channel_id, external_id")
    .order("sort_order", { ascending: true });
  const list = ((data || []) as Array<{
    id: number;
    name: string;
    channel_id: number | null;
    external_id: string | null;
  }>).filter((c) => c.channel_id == null || num(c.channel_id) === channelId);

  // Descoberta do endereço: a mesma busca usada para ler e excluir.
  const read = await readWixCategories(apiKey, siteId);
  const preferredPath = read.source ? read.source.createPath : null;
  const existingByName = new Map<string, string>();
  for (const item of read.items) {
    if (item.name) existingByName.set(item.name.trim().toLowerCase(), item.id);
  }

  let created = 0;
  let linked = 0;
  let failed = 0;
  const failures: { name: string; reason: string }[] = [];
  let lastReason = "";

  for (const cat of list) {
    if (cat.external_id) {
      linked++;
      continue;
    }
    const name = str(cat.name) || "Categoria";

    // Já existe no Wix com o mesmo nome: vincula em vez de duplicar.
    const known = existingByName.get(name.trim().toLowerCase());
    if (known) {
      await admin
        .from("product_categories")
        .update({ external_id: known, external_source: "wix" })
        .eq("id", cat.id);
      linked++;
      continue;
    }

    let done = false;
    for (const candidate of categoryCreateCandidates(name, preferredPath)) {
      const r = await wixCall(apiKey, siteId, candidate.path, {
        method: "POST",
        body: JSON.stringify(candidate.body),
      });
      if (r.ok) {
        const payload = (r.data.category || r.data.collection || r.data || {}) as Record<string, unknown>;
        const newId = str(payload.id || payload._id);
        if (newId) {
          await admin
            .from("product_categories")
            .update({ external_id: newId, external_source: "wix" })
            .eq("id", cat.id);
          existingByName.set(name.trim().toLowerCase(), newId);
        }
        created++;
        done = true;
        break;
      }
      if (/already exists|already_exists|duplicate/i.test(r.raw) || r.status === 409) {
        done = true;
        linked++;
        break;
      }
      lastReason = `${candidate.label}: ${wixReason(r)}`;
      // Falta de permissão não melhora trocando de endereço.
      if (r.status === 401 || r.status === 403) break;
    }

    if (!done) {
      failed++;
      if (failures.length < 3) failures.push({ name, reason: lastReason });
    }
  }

  return {
    ok: failed === 0,
    created,
    linked,
    failed,
    total: list.length,
    failures,
    source: read.source ? read.source.label : null,
    note:
      failed > 0
        ? "Algumas categorias não puderam ser criadas no Wix. O motivo real de cada uma está na lista abaixo."
        : null,
  };
}

// ---------------------------------------------------------------------------
// CADASTRO (contatos)
// ---------------------------------------------------------------------------
async function pushContacts(
  admin: SupabaseClient,
  apiKey: string,
  siteId: string,
  channelId: number
): Promise<Record<string, unknown>> {
  const { data } = await admin
    .from("contacts")
    .select("id, name, email, phone, channel_id, external_id, external_source")
    .order("id", { ascending: true });
  const list = ((data || []) as Array<{
    id: number;
    name: string | null;
    email: string | null;
    phone: string | null;
    channel_id: number | null;
    external_id: string | null;
    external_source: string | null;
  }>).filter((c) => {
    const owner = c.channel_id == null ? 0 : num(c.channel_id);
    if (owner !== 0 && owner !== channelId) return false;
    if (c.external_source === "wix" && c.external_id) return false;
    return Boolean(str(c.email) || str(c.phone));
  });

  let created = 0;
  let failed = 0;
  const failures: { name: string; reason: string }[] = [];

  for (const contact of list.slice(0, 200)) {
    const full = str(contact.name) || str(contact.email) || str(contact.phone);
    const parts = full.split(/\s+/).filter(Boolean);
    const info: Record<string, unknown> = {
      name: { first: parts[0] || "", last: parts.slice(1).join(" ") },
    };
    if (str(contact.email)) info.emails = [{ email: str(contact.email) }];
    if (str(contact.phone)) info.phones = [{ phone: str(contact.phone) }];

    const r = await wixCall(apiKey, siteId, "/contacts/v4/contacts", {
      method: "POST",
      body: JSON.stringify({ info }),
    });
    if (r.ok) {
      const payload = (r.data.contact || {}) as Record<string, unknown>;
      const newId = str(payload.id);
      if (newId) {
        await admin
          .from("contacts")
          .update({ external_id: newId, external_source: "wix" })
          .eq("id", contact.id);
      }
      created++;
    } else {
      failed++;
      if (failures.length < 3) failures.push({ name: full, reason: wixReason(r) });
    }
  }

  return {
    ok: failed === 0,
    created,
    failed,
    total: list.length,
    failures,
    note:
      failed > 0
        ? "Alguns cadastros não foram aceitos pelo Wix — veja o motivo em cada um."
        : null,
  };
}

// ---------------------------------------------------------------------------
// EXCLUSÃO NO SITE (por tabela)
// ---------------------------------------------------------------------------
interface DeleteResult {
  deleted: number;
  failed: number;
  total: number;
  failures: { name: string; reason: string }[];
  note: string | null;
  attempts?: Attempt[];
}

function emptyDelete(): DeleteResult {
  return { deleted: 0, failed: 0, total: 0, failures: [], note: null };
}

async function deleteCategories(apiKey: string, siteId: string): Promise<DeleteResult> {
  const result = emptyDelete();
  const read = await readWixCategories(apiKey, siteId);
  result.attempts = read.attempts;
  if (!read.source) {
    result.note = `Não foi possível localizar as categorias neste site. Endereços testados: ${read.attempts
      .map((a) => `${a.path} (${a.status ?? "sem resposta"})`)
      .join("; ")}`;
    return result;
  }
  result.total = read.items.length;

  // A leitura pode ter acontecido por um endereço que NÃO apaga. Então a
  // exclusão tenta todos os endereços de remoção conhecidos, começando pelo
  // que respondeu à leitura, e considera apagada a primeira resposta 2xx.
  const roots: string[] = [];
  const push = (root: string) => {
    if (root && !roots.includes(root)) roots.push(root);
  };
  push(read.source.deleteRoot);
  push("/categories/v3/categories");
  push("/categories/v1/categories");
  push("/stores/v1/collections");
  push("/stores/v3/collections");

  for (const item of read.items) {
    let done = false;
    let lastReason = "";
    for (const root of roots) {
      const r = await wixCall(
        apiKey,
        siteId,
        `${root}/${encodeURIComponent(item.id)}`,
        { method: "DELETE" }
      );
      if (r.ok) {
        done = true;
        break;
      }
      if (r.status === 404 && root !== read.source.deleteRoot) {
        // Endereço errado para este item: apenas tenta o próximo.
        lastReason = `DELETE ${root} → 404 (endereço não serve para este item)`;
        continue;
      }
      lastReason = `DELETE ${root} → ${r.status}: ${r.raw.slice(0, 160)}`;
    }
    if (done) {
      result.deleted++;
    } else {
      result.failed++;
      if (result.failures.length < 5) {
        result.failures.push({
          name: item.name || item.id,
          reason: lastReason || "O Wix recusou a exclusão sem informar o motivo.",
        });
      }
    }
  }

  if (result.failed > 0) {
    result.note =
      'Estas categorias o Wix recusou apagar. O motivo devolvido pelo Wix está em cada linha. A coleção interna "All Products" nunca pode ser apagada — ela é do próprio Wix.';
  }
  if (result.deleted === 0 && result.failed === 0) {
    result.note = "O Wix não devolveu nenhuma categoria para apagar neste site.";
  }
  return result;
}

async function deleteContacts(apiKey: string, siteId: string): Promise<DeleteResult> {
  const result = emptyDelete();
  const search = await wixCall(apiKey, siteId, "/contacts/v4/contacts/query", {
    method: "POST",
    body: JSON.stringify({ query: { paging: { limit: 100, offset: 0 } } }),
  });
  if (!search.ok) {
    result.note = wixReason(search);
    return result;
  }
  const contacts = (search.data.contacts || []) as Record<string, unknown>[];
  result.total = contacts.length;
  for (const c of contacts) {
    const id = str(c.id);
    if (!id) continue;
    const info = (c.info || {}) as Record<string, unknown>;
    const nameObj = (info.name || {}) as Record<string, unknown>;
    const name = [str(nameObj.first), str(nameObj.last)].filter(Boolean).join(" ") || id;
    const r = await wixCall(apiKey, siteId, `/contacts/v4/contacts/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (r.ok || r.status === 404) {
      result.deleted++;
    } else {
      result.failed++;
      if (result.failures.length < 3) result.failures.push({ name, reason: wixReason(r) });
    }
  }
  return result;
}

async function deleteOrders(apiKey: string, siteId: string): Promise<DeleteResult> {
  const result = emptyDelete();
  const search = await wixCall(apiKey, siteId, "/ecom/v1/orders/search", {
    method: "POST",
    body: JSON.stringify({ search: { cursorPaging: { limit: 100 } } }),
  });
  if (!search.ok) {
    result.note = wixReason(search);
    return result;
  }
  const orders = (search.data.orders || []) as Record<string, unknown>[];
  result.total = orders.length;
  for (const o of orders) {
    const id = str(o.id);
    if (!id) continue;
    const label = `#${str(o.number) || id}`;
    const del = await wixCall(apiKey, siteId, `/ecom/v1/orders/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (del.ok || del.status === 404) {
      result.deleted++;
      continue;
    }
    const cancel = await wixCall(
      apiKey,
      siteId,
      `/ecom/v1/orders/${encodeURIComponent(id)}/cancel`,
      { method: "POST", body: JSON.stringify({}) }
    );
    if (cancel.ok) {
      result.deleted++;
      continue;
    }
    result.failed++;
    if (result.failures.length < 3) {
      result.failures.push({ name: label, reason: wixReason(cancel) });
    }
  }
  if (result.deleted > 0 && result.failed === 0) {
    result.note =
      "Pedidos: o Wix não exclui pedidos definitivamente. Eles foram cancelados no site.";
  }
  return result;
}

async function deleteInbox(apiKey: string, siteId: string): Promise<DeleteResult> {
  const result = emptyDelete();
  const list = await wixCall(apiKey, siteId, "/inbox/v2/conversations?limit=50", {
    method: "GET",
  });
  if (!list.ok) {
    result.note = wixReason(list);
    return result;
  }
  const conversations = (list.data.conversations || []) as Record<string, unknown>[];
  result.total = conversations.length;
  for (const c of conversations) {
    const id = str(c.id);
    if (!id) continue;
    const r = await wixCall(
      apiKey,
      siteId,
      `/inbox/v2/conversations/${encodeURIComponent(id)}`,
      { method: "DELETE" }
    );
    if (r.ok || r.status === 404) {
      result.deleted++;
    } else {
      result.failed++;
      if (result.failures.length < 3) {
        result.failures.push({ name: str(c.preview) || id, reason: wixReason(r) });
      }
    }
  }
  if (result.failed > 0) {
    result.note =
      "O Wix pode não permitir apagar conversas já finalizadas — veja o motivo em cada uma.";
  }
  return result;
}

// ---------------------------------------------------------------------------
// CONTAGEM LOCAL (o que existe aqui, por canal)
// ---------------------------------------------------------------------------
async function channelCounts(
  admin: SupabaseClient,
  channelId: number
): Promise<Record<string, unknown>> {
  const count = async (table: string, column: string, value: number | null): Promise<number> => {
    try {
      let query = admin.from(table).select("id", { count: "exact", head: true });
      query = value == null ? query.is(column, null) : query.eq(column, value);
      const { count: total } = await query;
      return total ?? 0;
    } catch {
      return 0;
    }
  };

  // Categorias podem existir como registro do canal (channel_id) ou como
  // categoria do sistema vinculada ao Wix (channel_id nulo + external_source).
  const countCategories = async (): Promise<number> => {
    try {
      const { count: own } = await admin
        .from("product_categories")
        .select("id", { count: "exact", head: true })
        .eq("channel_id", channelId);
      const { count: linked } = await admin
        .from("product_categories")
        .select("id", { count: "exact", head: true })
        .is("channel_id", null)
        .eq("external_source", "wix");
      return (own ?? 0) + (linked ?? 0);
    } catch {
      return 0;
    }
  };

  const [categories, links, contacts, orders, inbox] = await Promise.all([
    countCategories(),
    count("product_channel_links", "channel_id", channelId),
    count("contacts", "channel_id", channelId),
    count("order_headers", "channel_id", channelId),
    count("crm_interactions", "channel_id", channelId),
  ]);

  return { ok: true, categories, products: links, contacts, orders, inbox };
}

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

    const body = await req.json();
    const action = str(body.action);
    const channelId = num(body.channel_id);
    if (channelId <= 0) {
      return json(
        { error: "Escolha o canal Wix (abra o canal e use a integração por tabela)." },
        400
      );
    }

    if (action === "counts") {
      return json(await channelCounts(admin, channelId));
    }

    const config = await getWixConfig(admin, channelId);
    if (!config.key) {
      return json(
        {
          error:
            "Este canal ainda não tem chave de API do Wix. Edite o canal e cole a chave dele.",
        },
        400
      );
    }
    if (!config.siteId) {
      return json({ error: "Informe o ID do site Wix deste canal (Canais → Editar canal)." }, 400);
    }

    if (action === "pull_categories") {
      return json(await pullCategories(admin, config.key, config.siteId, channelId));
    }

    if (action === "push_categories") {
      return json(await pushCategories(admin, config.key, config.siteId, channelId));
    }

    if (action === "push_contacts") {
      return json(await pushContacts(admin, config.key, config.siteId, channelId));
    }

    if (action === "delete_entity") {
      if (body.confirm !== true) {
        return json({ error: "Confirme a exclusão no site Wix." }, 400);
      }
      const entity = str(body.entity);
      if (entity === "categories") {
        const r = await deleteCategories(config.key, config.siteId);
        await admin
          .from("product_categories")
          .update({ external_id: null, external_source: null })
          .eq("external_source", "wix");
        return json({ ok: r.failed === 0, ...r });
      }
      if (entity === "contacts") {
        const r = await deleteContacts(config.key, config.siteId);
        await admin.from("contacts").update({ external_id: null }).eq("external_source", "wix");
        return json({ ok: r.failed === 0, ...r });
      }
      if (entity === "orders") {
        const r = await deleteOrders(config.key, config.siteId);
        return json({ ok: r.failed === 0, ...r });
      }
      if (entity === "inbox") {
        const r = await deleteInbox(config.key, config.siteId);
        return json({ ok: r.failed === 0, ...r });
      }
      return json({ error: "Tabela desconhecida." }, 400);
    }

    return json({ error: "Ação desconhecida." }, 400);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Erro interno." }, 500);
  }
});
