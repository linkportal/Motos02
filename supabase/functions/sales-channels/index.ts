import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.7";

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

// ---- Criptografia da chave (AES-GCM) ----
// A chave de criptografia é derivada do segredo do Backend e nunca sai daqui.
// O navegador recebe apenas os 4 últimos dígitos (mascarado).

async function getEncKey(): Promise<CryptoKey> {
  const secret = `${SUPABASE_KEY}::readdy-sales-channels-v1`;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return crypto.subtle.importKey("raw", digest, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

function bytesToB64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function encryptSecret(plain: string): Promise<string> {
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
  return bytesToB64(combined);
}

async function decryptSecret(enc: string): Promise<string> {
  const key = await getEncKey();
  const raw = b64ToBytes(enc);
  const iv = raw.slice(0, 12);
  const cipher = raw.slice(12);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, cipher);
  return new TextDecoder().decode(plain);
}

/** Mensagem legível de um erro do banco (o erro do PostgREST não é um Error). */
function dbErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object") {
    const obj = error as Record<string, unknown>;
    const parts = [obj.message, obj.details, obj.hint]
      .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
      .map((v) => v.trim());
    if (parts.length > 0) return parts.join(" — ");
  }
  return "Erro interno.";
}

/**
 * Lê a chave e o ID do site de um canal (uso interno do Backend).
 * A credencial mora em `channel_sites` — um canal é exatamente um site.
 */
async function getChannelConfig(
  admin: SupabaseClient,
  channelKey: string
): Promise<{ key: string; siteId: string }> {
  const { data } = await admin
    .from("channel_sites")
    .select("api_key_encrypted, site_id")
    .eq("channel_type", "sales")
    .eq("channel_key", channelKey)
    .order("is_primary", { ascending: false })
    .order("id", { ascending: true })
    .limit(1)
    .maybeSingle();
  const enc = (data?.api_key_encrypted as string | null) || null;
  const siteId = (data?.site_id as string | null) || "";
  if (!enc) return { key: "", siteId };
  try {
    return { key: await decryptSecret(enc), siteId };
  } catch {
    return { key: "", siteId };
  }
}

const last4 = (value: string): string => value.slice(-4);

interface WixProductProbe {
  ok: boolean;
  version: "v1" | "v3";
}

/** Descobre a versão do catálogo e testa a leitura de produtos com a API correta. */
async function probeWixProducts(key: string, siteId: string): Promise<WixProductProbe> {
  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${key}`,
    "wix-site-id": siteId,
  };

  let version: "v1" | "v3" = "v3";
  try {
    const res = await fetch(`${WIX_BASE}/stores/v3/provision/version`, { method: "GET", headers });
    if (res.ok) {
      const text = (await res.text()).toUpperCase();
      if (text.includes("CATALOG_V1") || text.includes('"V1"')) version = "v1";
      else if (text.includes("CATALOG_V3") || text.includes('"V3"')) version = "v3";
    }
  } catch (_e) {
    // segue com o padrão
  }

  const tryVersion = async (v: "v1" | "v3"): Promise<{ ok: boolean; status: number; body: string }> => {
    const root = v === "v1" ? "/stores/v1/products" : "/stores/v3/products";
    const res = await fetch(`${WIX_BASE}${root}/query`, {
      method: "POST",
      headers,
      body: JSON.stringify({ query: { paging: { limit: 1 } } }),
    });
    return { ok: res.ok, status: res.status, body: res.ok ? "" : await res.text() };
  };

  let result = await tryVersion(version);
  if (!result.ok && (result.status === 428 || /CATALOG_V1/i.test(result.body))) {
    version = version === "v1" ? "v3" : "v1";
    result = await tryVersion(version);
  }

  if (result.ok) return { ok: true, version };
  throw new Error(translateWixError(result.status, result.body));
}

/** Traduz erros específicos do Wix em mensagens claras para o usuário. */
function translateWixError(status: number, body: string): string {
  const raw = body.slice(0, 400);
  if (status === 428 || /CATALOG_V1_SITE_CALLING_CATALOG_V3_API|wrong catalog version/i.test(body)) {
    return `O site do Wix usa a versão de catálogo CATALOG_V1, que tem uma API de produtos diferente. O sistema já troca de API automaticamente — tente novamente em instantes. Detalhe do Wix: ${raw}`;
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
  return `Wix ${status}: ${raw}`;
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

    const rawBody = await req.json().catch(() => null);
    const body = (rawBody || {}) as Record<string, unknown>;
    const action = String(body.action || "list");

    if (action === "list") {
      // Um registro por canal (preferindo o site principal de cada um).
      const { data, error } = await admin
        .from("channel_sites")
        .select("channel_key, name, site_url, site_id, api_key_last4, enabled, updated_at, is_primary")
        .eq("channel_type", "sales")
        .order("is_primary", { ascending: false })
        .order("id", { ascending: true });
      if (error) throw error;
      const seen = new Set<string>();
      const channels: Record<string, unknown>[] = [];
      for (const c of (data || []) as Record<string, unknown>[]) {
        const key = String(c.channel_key || "");
        if (!key || seen.has(key)) continue;
        seen.add(key);
        channels.push({
          key,
          name: String(c.name || key),
          siteUrl: (c.site_url as string | null) || "",
          siteId: (c.site_id as string | null) || "",
          apiKeyLast4: (c.api_key_last4 as string | null) || "",
          hasKey: !!c.api_key_last4,
          enabled: !!c.enabled,
          updatedAt: (c.updated_at as string | null) || null,
        });
      }
      return json({ ok: true, channels });
    }

    if (action === "save") {
      const channelKey = String(body.channel_key || "").trim();
      if (!channelKey) return json({ error: "Canal inválido." }, 400);

      const siteUrl = String(body.site_url ?? "").trim();
      const siteId = String(body.site_id ?? "").trim();
      const rawKey = body.api_key;
      const payload: Record<string, unknown> = {
        channel_key: channelKey,
        name: String(body.name || channelKey),
        site_url: siteUrl || null,
        site_id: siteId || null,
        updated_at: new Date().toISOString(),
      };

      // Só substitui a chave quando o usuário digita uma nova.
      if (typeof rawKey === "string" && rawKey.trim()) {
        payload.api_key_encrypted = await encryptSecret(rawKey.trim());
        payload.api_key_last4 = last4(rawKey.trim());
      }

      const { data: current } = await admin
        .from("channel_sites")
        .select("id")
        .eq("channel_type", "sales")
        .eq("channel_key", channelKey)
        .order("is_primary", { ascending: false })
        .order("id", { ascending: true })
        .limit(1)
        .maybeSingle();

      if (current?.id) {
        const { error } = await admin.from("channel_sites").update(payload).eq("id", current.id);
        if (error) throw error;
      } else {
        const { error } = await admin.from("channel_sites").insert({
          ...payload,
          channel_type: "sales",
          affected_tables: ["products", "categories", "contacts", "orders", "inbox"],
          enabled: true,
          is_primary: true,
        });
        if (error) throw error;
      }

      return json({ ok: true });
    }

    if (action === "clear_key") {
      const channelKey = String(body.channel_key || "").trim();
      if (!channelKey) return json({ error: "Canal inválido." }, 400);
      const { error } = await admin
        .from("channel_sites")
        .update({ api_key_encrypted: null, api_key_last4: null, updated_at: new Date().toISOString() })
        .eq("channel_type", "sales")
        .eq("channel_key", channelKey);
      if (error) throw error;
      return json({ ok: true });
    }

    // ------------------------------------------------------------------
    // SITES (multi-site por canal)
    // Cada canal pode ter vários sites e cada site tem a SUA própria chave.
    // A chave nunca volta para o navegador: só os 4 últimos dígitos.
    // ------------------------------------------------------------------
    if (action === "list_sites") {
      const { data, error } = await admin
        .from("channel_sites")
        .select(
          "id, channel_type, channel_key, name, site_url, site_id, api_key_last4, affected_tables, code_snippet, enabled, is_primary, last_synced_at, updated_at"
        )
        .order("channel_type", { ascending: true })
        .order("channel_key", { ascending: true })
        .order("id", { ascending: true });
      if (error) throw error;
      const sites = (data || []).map((s) => ({
        id: Number(s.id),
        channelType: (s.channel_type as string) || "sales",
        channelKey: s.channel_key as string,
        name: s.name as string,
        siteUrl: (s.site_url as string | null) || "",
        siteId: (s.site_id as string | null) || "",
        apiKeyLast4: (s.api_key_last4 as string | null) || "",
        hasKey: !!s.api_key_last4,
        affectedTables: Array.isArray(s.affected_tables) ? s.affected_tables : [],
        codeSnippet: (s.code_snippet as string | null) || "",
        enabled: !!s.enabled,
        isPrimary: !!s.is_primary,
        lastSyncedAt: (s.last_synced_at as string | null) || null,
        updatedAt: (s.updated_at as string | null) || null,
      }));
      return json({ ok: true, sites });
    }

    if (action === "save_site") {
      const channelType = String(body.channel_type || "sales").trim();
      const channelKey = String(body.channel_key || "").trim();
      const siteName = String(body.name || "").trim();
      if (!channelKey) return json({ error: "Informe o canal do site." }, 400);
      if (!siteName) return json({ error: "Informe um nome para o site." }, 400);

      const affected = Array.isArray(body.affected_tables)
        ? (body.affected_tables as unknown[]).map((t) => String(t)).filter(Boolean)
        : ["products"];

      const payload: Record<string, unknown> = {
        channel_type: channelType,
        channel_key: channelKey,
        name: siteName,
        site_url: String(body.site_url ?? "").trim() || null,
        site_id: String(body.site_id ?? "").trim() || null,
        affected_tables: affected,
        code_snippet: typeof body.code_snippet === "string" ? body.code_snippet : null,
        enabled: body.enabled === undefined ? true : !!body.enabled,
        is_primary: !!body.is_primary,
        updated_at: new Date().toISOString(),
      };

      // Só substitui a chave quando o usuário digita uma nova.
      const rawKey = body.api_key;
      if (typeof rawKey === "string" && rawKey.trim()) {
        payload.api_key_encrypted = await encryptSecret(rawKey.trim());
        payload.api_key_last4 = last4(rawKey.trim());
      }

      const id = Number(body.id || 0);
      let savedId = id;
      if (id > 0) {
        const { error } = await admin.from("channel_sites").update(payload).eq("id", id);
        if (error) throw error;
      } else {
        const { data, error } = await admin
          .from("channel_sites")
          .insert(payload)
          .select("id")
          .single();
        if (error) throw error;
        savedId = Number(data?.id || 0);
      }

      // Tudo o que é do canal fica em `channel_sites` — é a única fonte de
      // verdade. Não existe mais espelhamento em tabela separada.
      return json({ ok: true, id: savedId });
    }

    if (action === "touch_site") {
      const id = Number(body.id || 0);
      if (!id) return json({ error: "Site inválido." }, 400);
      const { error } = await admin
        .from("channel_sites")
        .update({ last_synced_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
      return json({ ok: true });
    }

    // ------------------------------------------------------------------
    // HISTÓRICO DE VERSÕES DO CÓDIGO SINCRONIZADO
    // Cada salvamento guarda uma cópia do trecho de código daquele site, para
    // que seja possível voltar a qualquer versão anterior.
    // ------------------------------------------------------------------
    if (action === "list_site_versions") {
      const id = Number(body.id || 0);
      if (!id) return json({ error: "Site inválido." }, 400);
      const { data, error } = await admin
        .from("channel_site_code_versions")
        .select("id, site_id, note, created_at, code")
        .eq("site_id", id)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      const versions = (data || []).map((v) => ({
        id: Number(v.id),
        siteId: Number(v.site_id),
        note: (v.note as string | null) || "",
        createdAt: v.created_at as string,
        code: (v.code as string | null) || "",
        length: ((v.code as string | null) || "").length,
      }));
      return json({ ok: true, versions });
    }

    if (action === "save_site_code") {
      const id = Number(body.id || 0);
      if (!id) return json({ error: "Site inválido." }, 400);
      const code = typeof body.code === "string" ? body.code : "";
      const note = String(body.note ?? "").trim() || null;
      const now = new Date().toISOString();

      const { error } = await admin
        .from("channel_sites")
        .update({ code_snippet: code, updated_at: now })
        .eq("id", id);
      if (error) throw error;

      const { data: version, error: versionError } = await admin
        .from("channel_site_code_versions")
        .insert({ site_id: id, code, note, created_by: userData.user.id })
        .select("id, created_at")
        .single();
      if (versionError) throw versionError;

      return json({ ok: true, versionId: Number(version?.id || 0), createdAt: version?.created_at });
    }

    if (action === "restore_site_version") {
      const id = Number(body.id || 0);
      const versionId = Number(body.version_id || 0);
      if (!id || !versionId) return json({ error: "Versão inválida." }, 400);
      const { data: version, error } = await admin
        .from("channel_site_code_versions")
        .select("id, code")
        .eq("id", versionId)
        .eq("site_id", id)
        .maybeSingle();
      if (error) throw error;
      if (!version) return json({ error: "Versão não encontrada." }, 404);

      const code = (version.code as string | null) || "";
      const now = new Date().toISOString();
      const { error: updateError } = await admin
        .from("channel_sites")
        .update({ code_snippet: code, updated_at: now })
        .eq("id", id);
      if (updateError) throw updateError;

      // A restauração também entra no histórico como uma nova versão.
      await admin.from("channel_site_code_versions").insert({
        site_id: id,
        code,
        note: `Restaurado da versão #${versionId}`,
        created_by: userData.user.id,
      });

      return json({ ok: true });
    }

    if (action === "delete_site") {
      const id = Number(body.id || 0);
      if (!id) return json({ error: "Site inválido." }, 400);
      const { error } = await admin.from("channel_sites").delete().eq("id", id);
      if (error) throw error;
      await admin.from("channel_site_code_versions").delete().eq("site_id", id);
      return json({ ok: true });
    }

    if (action === "clear_site_key") {
      const id = Number(body.id || 0);
      if (!id) return json({ error: "Site inválido." }, 400);
      const { error } = await admin
        .from("channel_sites")
        .update({ api_key_encrypted: null, api_key_last4: null, updated_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
      return json({ ok: true });
    }

    if (action === "test_site") {
      const id = Number(body.id || 0);
      if (!id) return json({ error: "Site inválido." }, 400);
      const { data } = await admin
        .from("channel_sites")
        .select("id, channel_type, channel_key, api_key_encrypted, site_id")
        .eq("id", id)
        .maybeSingle();
      const enc = (data?.api_key_encrypted as string | null) || null;
      if (!enc) return json({ ok: false, error: "Nenhuma chave salva para este site." });
      const channelKey = (data?.channel_key as string) || "";
      const isWix = (data?.channel_type as string) === "sales" && channelKey === "wix";

      // Bling: o que importa é saber se o aplicativo já foi autorizado, porque
      // sem o token OAuth nada é enviado nem lido.
      if ((data?.channel_type as string) === "sales" && channelKey === "bling") {
        let accessToken = "";
        let expiresAt = 0;
        try {
          const plain = await decryptSecret(enc);
          if (plain.trim().startsWith("{")) {
            const obj = JSON.parse(plain) as Record<string, unknown>;
            accessToken = String(obj.access_token || "");
            expiresAt = Number(obj.expires_at || 0);
          }
        } catch {
          accessToken = "";
        }
        const valid = !!accessToken && expiresAt > Date.now();
        if (valid) return json({ ok: true });
        return json({
          ok: false,
          error:
            "O aplicativo do Bling ainda não foi autorizado para este canal. Abra o canal e use o bloco \"Autorização do Bling\" para gerar o link, autorizar e colar o código.",
        });
      }

      if (!isWix) return json({ ok: true });
      const siteId = (data?.site_id as string | null) || "";
      if (!siteId) return json({ ok: false, error: "Informe o ID do site (Wix Site ID)." });
      const probe = await probeWixProducts(await decryptSecret(enc), siteId);
      return json({ ok: true, catalogVersion: probe.version === "v1" ? "CATALOG_V1" : "CATALOG_V3" });
    }

    if (action === "test") {
      const channelKey = String(body.channel_key || "wix").trim();
      const cfg = await getChannelConfig(admin, channelKey);
      const key = cfg.key;
      if (!key) return json({ ok: false, error: "Nenhuma chave salva para este canal." });

      if (channelKey === "wix") {
        if (!cfg.siteId) {
          return json({
            ok: false,
            error: "Informe o ID do site (Wix Site ID). A chave de API do Wix é da conta e precisa saber qual site acessar.",
          });
        }
        const probe = await probeWixProducts(key, cfg.siteId);
        return json({ ok: true, catalogVersion: probe.version === "v1" ? "CATALOG_V1" : "CATALOG_V3" });
      }

      return json({ ok: true });
    }

    return json({ error: "Ação desconhecida." }, 400);
  } catch (error) {
    const code = (error as Record<string, unknown>)?.code;
    if (code === "23505") {
      return json(
        { error: "Já existe um canal com esse nome. Escolha outro nome para este canal." },
        409
      );
    }
    return json({ error: dbErrorMessage(error) }, 500);
  }
});
