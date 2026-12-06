import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.7";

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

const str = (v: unknown, fallback = ""): string => (v === null || v === undefined) ? fallback : String(v).trim();

const SETTINGS_KEYS = [
  "posts_default_channel",
  "posts_fb_page",
  "posts_ig_account",
  "posts_tt_account",
  "posts_linkedin_page",
  "posts_default_hashtags",
];

function buildPostPayload(body: Record<string, unknown>): Record<string, unknown> {
  const rawTags = Array.isArray(body.hashtags)
    ? body.hashtags
    : str(body.hashtags).split(",").map((t) => t.trim()).filter(Boolean);
  return {
    title: str(body.title),
    content: str(body.content),
    image_url: body.image_url ? str(body.image_url) : null,
    channel: str(body.channel, "facebook"),
    platform: body.platform ? str(body.platform) : null,
    status: str(body.status, "draft"),
    scheduled_at: body.scheduled_at ? str(body.scheduled_at) : null,
    published_at: body.published_at ? str(body.published_at) : null,
    hashtags: JSON.stringify(rawTags),
    link: body.link ? str(body.link) : null,
    author: body.author ? str(body.author) : null,
    updated_at: new Date().toISOString(),
  };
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

    const token = (req.headers.get("Authorization") || "").replace("Bearer ", "").trim();
    if (!token) return json({ error: "Não autorizado." }, 401);

    const authClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: userData, error: userErr } = await authClient.auth.getUser(token);
    if (userErr || !userData?.user) return json({ error: "Não autorizado." }, 401);

    const { data: profile } = await admin
      .from("contacts")
      .select("role")
      .eq("user_id", userData.user.id)
      .maybeSingle();

    if (profile?.role !== "admin") return json({ error: "Acesso restrito a administradores." }, 403);

    const body = await req.json();
    const action = String(body.action || "list");

    if (action === "list") {
      const { data: posts, error: pErr } = await admin
        .from("marketing_posts")
        .select("*")
        .order("id", { ascending: false });
      if (pErr) return json({ error: pErr.message }, 500);

      const { data: settings, error: sErr } = await admin
        .from("settings")
        .select("key,value")
        .in("key", SETTINGS_KEYS);
      if (sErr) return json({ error: sErr.message }, 500);

      return json({
        ok: true,
        posts: (posts || []).map((p) => ({ ...p, hashtags: parseHashtags(p.hashtags) })),
        settings: settings || [],
      });
    }

    if (action === "saveSettings") {
      const entries = SETTINGS_KEYS
        .filter((k) => body[k] !== undefined)
        .map((k) => ({
          key: k,
          value: String(body[k] ?? ""),
          updated_at: new Date().toISOString(),
        }));
      if (entries.length === 0) return json({ error: "Nenhuma configuração enviada." }, 400);
      const { error } = await admin.from("settings").upsert(entries, { onConflict: "key" });
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true });
    }

    if (action === "save") {
      const payload = buildPostPayload(body);
      const id = num(body.id);
      if (id) {
        const { error } = await admin.from("marketing_posts").update(payload).eq("id", id);
        if (error) return json({ error: error.message }, 500);
        return json({ ok: true, id });
      }
      delete payload.updated_at;
      payload.created_at = new Date().toISOString();
      const { data, error } = await admin.from("marketing_posts").insert(payload).select("id").single();
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true, id: data?.id });
    }

    if (action === "setStatus") {
      const id = num(body.id);
      if (!id) return json({ error: "ID inválido." }, 400);
      const status = String(body.status || "draft");
      const update: Record<string, unknown> = { status, updated_at: new Date().toISOString() };
      if (status === "published") {
        update.published_at = new Date().toISOString();
        update.scheduled_at = null;
      }
      const { error } = await admin.from("marketing_posts").update(update).eq("id", id);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true, id });
    }

    if (action === "delete") {
      const id = num(body.id);
      if (!id) return json({ error: "ID inválido." }, 400);
      const { error } = await admin.from("marketing_posts").delete().eq("id", id);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true, id });
    }

    return json({ error: "Ação desconhecida." }, 400);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Erro interno." }, 500);
  }
});

function parseHashtags(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw;
  if (!raw) return [];
  try {
    const parsed = JSON.parse(String(raw));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return String(raw).split(",").map((t) => t.trim()).filter(Boolean);
  }
}
