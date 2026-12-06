import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.7";

/**
 * AUTORIZACAO DO BLING (API v3 - OAuth 2.0)
 * Os tokens ficam criptografados dentro do proprio canal, em channel_sites.
 */

const SUPABASE_URL = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
const SUPABASE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") || "";

const AUTHORIZE_URL = "https://www.bling.com.br/Api/v3/oauth/authorize";
const TOKEN_URL = "https://www.bling.com.br/Api/v3/oauth/token";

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

const str = (v: unknown): string => (v == null ? "" : String(v));
const num = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const asObj = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" ? (v as Record<string, unknown>) : {};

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

interface BlingCreds {
  clientId: string;
  clientSecret: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

function emptyCreds(clientId = ""): BlingCreds {
  return { clientId, clientSecret: "", accessToken: "", refreshToken: "", expiresAt: 0 };
}

function parseCreds(plain: string, clientId: string): BlingCreds {
  const base = emptyCreds(clientId);
  const text = str(plain).trim();
  if (!text) return base;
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
  return { ...base, clientSecret: text };
}

function serializeCreds(creds: BlingCreds): string {
  return JSON.stringify({
    client_id: creds.clientId,
    client_secret: creds.clientSecret,
    access_token: creds.accessToken,
    refresh_token: creds.refreshToken,
    expires_at: creds.expiresAt,
  });
}

interface ChannelRow {
  id: number;
  site_id: string;
  api_key_encrypted: string | null;
  api_key_last4: string | null;
}

async function readChannel(admin: SupabaseClient, channelId: number): Promise<ChannelRow | null> {
  let query = admin.from("channel_sites").select("id, site_id, api_key_encrypted, api_key_last4");
  query = channelId > 0
    ? query.eq("id", channelId)
    : query
        .eq("channel_type", "sales")
        .eq("channel_key", "bling")
        .order("is_primary", { ascending: false })
        .order("id", { ascending: true })
        .limit(1);
  const { data } = await query.maybeSingle();
  if (!data) return null;
  return {
    id: num(data.id),
    site_id: str(data.site_id),
    api_key_encrypted: (data.api_key_encrypted as string | null) || null,
    api_key_last4: (data.api_key_last4 as string | null) || null,
  };
}

async function readCreds(admin: SupabaseClient, row: ChannelRow): Promise<BlingCreds> {
  if (!row.api_key_encrypted) return emptyCreds(row.site_id);
  try {
    return parseCreds(await decryptSecret(row.api_key_encrypted), row.site_id);
  } catch {
    return emptyCreds(row.site_id);
  }
}

async function saveCreds(admin: SupabaseClient, channelId: number, creds: BlingCreds): Promise<void> {
  await admin
    .from("channel_sites")
    .update({
      api_key_encrypted: await encryptSecret(serializeCreds(creds)),
      updated_at: new Date().toISOString(),
    })
    .eq("id", channelId);
}

function basicAuth(clientId: string, clientSecret: string): string {
  return `Basic ${btoa(`${clientId}:${clientSecret}`)}`;
}

function blingError(status: number, text: string): string {
  let detail = text.slice(0, 300);
  try {
    const parsed = asObj(JSON.parse(text));
    const err = asObj(parsed.error);
    const message = str(err.message || err.description || parsed.message);
    if (message) detail = message;
  } catch {
    // mantem o texto cru
  }
  if (status === 401) {
    return `O Bling recusou o acesso (401). A autorizacao pode ter expirado - gere um novo codigo e conecte de novo. Detalhe: ${detail}`;
  }
  if (status === 403) {
    return `O Bling negou o acesso (403). Confira se o aplicativo tem as permissoes necessarias. Detalhe: ${detail}`;
  }
  return `Bling ${status}: ${detail}`;
}

async function requestToken(creds: BlingCreds, form: Record<string, string>): Promise<BlingCreds> {
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: {
      Authorization: basicAuth(creds.clientId, creds.clientSecret),
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
    },
    body: new URLSearchParams(form).toString(),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(blingError(res.status, text));
  const data = asObj(JSON.parse(text));
  const accessToken = str(data.access_token);
  if (!accessToken) throw new Error(`O Bling nao devolveu o token de acesso. ${text.slice(0, 200)}`);
  const expiresIn = num(data.expires_in) || 3600;
  return {
    ...creds,
    accessToken,
    refreshToken: str(data.refresh_token) || creds.refreshToken,
    expiresAt: Date.now() + expiresIn * 1000,
  };
}

async function ensureFresh(admin: SupabaseClient, row: ChannelRow, creds: BlingCreds): Promise<BlingCreds> {
  const valid = creds.accessToken && creds.expiresAt - Date.now() > 120000;
  if (valid) return creds;
  if (!creds.refreshToken) {
    throw new Error(
      "O Bling ainda nao foi autorizado para este canal. Gere o link de autorizacao, autorize e cole o codigo."
    );
  }
  const renewed = await requestToken(creds, {
    grant_type: "refresh_token",
    refresh_token: creds.refreshToken,
  });
  await saveCreds(admin, row.id, renewed);
  return renewed;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Metodo nao permitido." }, 405);

  try {
    const admin = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const authClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const token = (req.headers.get("Authorization") || "").replace("Bearer ", "").trim();
    if (!token) return json({ error: "Nao autorizado." }, 401);

    const { data: userData, error: userErr } = await authClient.auth.getUser(token);
    if (userErr || !userData?.user) return json({ error: "Nao autorizado." }, 401);

    const { data: profile } = await admin
      .from("contacts")
      .select("role")
      .eq("user_id", userData.user.id)
      .maybeSingle();
    if (profile?.role !== "admin") return json({ error: "Acesso restrito a administradores." }, 403);

    const body = asObj(await req.json().catch(() => null));
    const action = str(body.action || "status");
    const channelId = num(body.channel_id);

    const row = await readChannel(admin, channelId);
    if (!row) {
      return json({ error: "Salve o canal Bling antes de autorizar o acesso." }, 400);
    }
    const creds = await readCreds(admin, row);

    if (action === "status") {
      const authorized = !!creds.accessToken && creds.expiresAt > Date.now();
      if (creds.accessToken && !authorized && creds.refreshToken) {
        try {
          const renewed = await ensureFresh(admin, row, creds);
          return json({
            ok: true,
            authorized: true,
            expires_at: new Date(renewed.expiresAt).toISOString(),
            has_client_id: !!renewed.clientId,
            has_secret: !!renewed.clientSecret,
            channel_id: row.id,
          });
        } catch {
          // segue reportando o estado vencido
        }
      }
      return json({
        ok: true,
        authorized,
        expires_at: authorized ? new Date(creds.expiresAt).toISOString() : null,
        has_client_id: !!creds.clientId,
        has_secret: !!creds.clientSecret,
        channel_id: row.id,
      });
    }

    if (action === "auth_url") {
      if (!creds.clientId) {
        return json({ error: "Informe o Client ID do aplicativo do Bling e salve o canal." }, 400);
      }
      const state = crypto.randomUUID();
      const url = `${AUTHORIZE_URL}?response_type=code&client_id=${encodeURIComponent(creds.clientId)}&state=${state}`;
      return json({ ok: true, url });
    }

    if (action === "exchange") {
      const code = str(body.code).trim();
      if (!code) return json({ error: "Cole o codigo de autorizacao que apareceu no endereco." }, 400);
      if (!creds.clientId || !creds.clientSecret) {
        return json(
          { error: "Informe o Client ID e o Client Secret do aplicativo do Bling e salve o canal antes de autorizar." },
          400
        );
      }
      try {
        const authorized = await requestToken(creds, { grant_type: "authorization_code", code });
        await saveCreds(admin, row.id, authorized);
        return json({
          ok: true,
          authorized: true,
          expires_at: new Date(authorized.expiresAt).toISOString(),
        });
      } catch (e) {
        return json(
          { error: e instanceof Error ? e.message : "Nao foi possivel trocar o codigo pelo token de acesso." },
          400
        );
      }
    }

    if (action === "disconnect") {
      const cleared: BlingCreds = {
        clientId: creds.clientId,
        clientSecret: creds.clientSecret,
        accessToken: "",
        refreshToken: "",
        expiresAt: 0,
      };
      await saveCreds(admin, row.id, cleared);
      return json({ ok: true, authorized: false });
    }

    return json({ error: "Acao desconhecida." }, 400);
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Erro interno." }, 500);
  }
});
