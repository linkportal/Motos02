import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.7";

const SUPABASE_URL = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
const SUPABASE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") || "";

const ALLOWED_TABLES = new Set(["coupons", "promotions", "blog_posts", "videos"]);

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

const toNum = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isNaN(n) ? null : n;
};

const toBool = (v: unknown): boolean => v === true || v === 1 || v === "1" || v === "true";

// Constrói o payload de acordo com a tabela, descartando campos inválidos
function buildPayload(table: string, raw: Record<string, unknown>): Record<string, unknown> {
  const base: Record<string, unknown> = {};
  if (raw.id != null && raw.id !== "") base.id = toNum(raw.id);

  if (table === "coupons") {
    base.code = String(raw.code || "").trim().toUpperCase();
    base.name = String(raw.name || "").trim();
    base.discount_type = String(raw.discount_type || "percentage");
    base.value = toNum(raw.value) ?? 0;
    base.min_subtotal = toNum(raw.min_subtotal);
    base.max_uses = toNum(raw.max_uses);
    base.per_user_limit = toNum(raw.per_user_limit);
    base.valid_from = raw.valid_from ? String(raw.valid_from) : null;
    base.valid_until = raw.valid_until ? String(raw.valid_until) : null;
    base.active = toBool(raw.active);
    if (raw.store_code) base.store_code = String(raw.store_code);
    return base;
  }

  if (table === "promotions") {
    base.name = String(raw.name || "").trim();
    base.description = String(raw.description || "");
    base.discount_type = String(raw.discount_type || "percentage");
    base.discount_value = toNum(raw.discount_value) ?? 0;
    base.applies_to = String(raw.applies_to || "all");
    base.category_id = toNum(raw.category_id);
    base.product_ids = Array.isArray(raw.product_ids) ? raw.product_ids : [];
    base.min_subtotal = toNum(raw.min_subtotal);
    base.valid_from = raw.valid_from ? String(raw.valid_from) : null;
    base.valid_until = raw.valid_until ? String(raw.valid_until) : null;
    base.active = toBool(raw.active);
    if (raw.store_code) base.store_code = String(raw.store_code);
    return base;
  }

  if (table === "blog_posts") {
    base.title = String(raw.title || "").trim();
    base.slug = String(raw.slug || "").trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
    base.excerpt = String(raw.excerpt || "");
    base.content = String(raw.content || "");
    base.cover_image = String(raw.cover_image || "");
    base.author = String(raw.author || "");
    base.category = String(raw.category || "");
    base.tags = Array.isArray(raw.tags) ? raw.tags : [];
    base.status = String(raw.status || "draft");
    base.published_at = raw.published_at ? String(raw.published_at) : new Date().toISOString();
    return base;
  }

  // videos
  base.title = String(raw.title || "").trim();
  base.description = String(raw.description || "");
  base.thumbnail = String(raw.thumbnail || "");
  base.video_url = String(raw.video_url || "");
  base.duration = String(raw.duration || "");
  base.status = String(raw.status || "published");
  base.sort_order = toNum(raw.sort_order) ?? 0;
  return base;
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

    const body = await req.json();
    const table = String(body.table || "");
    if (!ALLOWED_TABLES.has(table)) return json({ error: "Tabela não permitida." }, 400);

    const action = String(body.action || "list");

    if (action === "list") {
      const filters = body.filters && typeof body.filters === "object" ? (body.filters as Record<string, unknown>) : {};
      const orderColumn = String(body.orderColumn || "created_at");
      const ascending = body.ascending === true;

      let query = admin.from(table).select("*");
      for (const [col, val] of Object.entries(filters)) {
        if (val !== undefined && val !== null && val !== "") query = query.eq(col, val);
      }
      query = query.order(orderColumn, { ascending });
      const { data, error } = await query;
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true, rows: data || [] });
    }

    if (action === "save") {
      const payload = buildPayload(table, (body.item || {}) as Record<string, unknown>);
      const id = payload.id as number | undefined;

      if (table === "coupons" && !payload.code) return json({ error: "Informe o código do cupom." }, 400);
      if (table === "blog_posts" && !payload.title) return json({ error: "Informe o título do post." }, 400);
      if (table === "videos" && !payload.title) return json({ error: "Informe o título do vídeo." }, 400);

      if (id) {
        const { data, error } = await admin.from(table).update(payload).eq("id", id).select("id").maybeSingle();
        if (error) return json({ error: error.message }, 500);
        return json({ ok: true, id });
      }
      const { data, error } = await admin.from(table).insert(payload).select("id").single();
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true, id: data.id });
    }

    if (action === "toggle") {
      const id = toNum(body.id);
      if (!id) return json({ error: "ID inválido." }, 400);
      const col = table === "coupons" || table === "promotions" ? "active" : "status";
      const value = body.value;
      const payload = col === "status" ? { status: String(value || "draft") } : { active: value === true };
      const { error } = await admin.from(table).update(payload).eq("id", id);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true, id });
    }

    if (action === "delete") {
      const id = toNum(body.id);
      if (!id) return json({ error: "ID inválido." }, 400);
      const { error } = await admin.from(table).delete().eq("id", id);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true, id });
    }

    return json({ error: "Ação desconhecida." }, 400);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Erro interno." }, 500);
  }
});
