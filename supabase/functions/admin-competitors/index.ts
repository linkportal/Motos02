import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.7";

const SUPABASE_URL = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") || "";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function num(v: unknown, fallback = 0): number {
  if (v === undefined || v === null || v === "") return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace("Bearer ", "").trim();
    if (!token) return json({ error: "Não autorizado." }, 401);

    const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const authClient = createClient(SUPABASE_URL, ANON_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: userData, error: userErr } = await authClient.auth.getUser(token);
    if (userErr || !userData?.user) return json({ error: "Não autorizado." }, 401);

    const { data: profile } = await admin
      .from("contacts")
      .select("role")
      .eq("user_id", userData.user.id)
      .maybeSingle();

    if (profile?.role !== "admin") {
      return json({ error: "Acesso restrito a administradores." }, 403);
    }

    let body: Record<string, unknown> = {};
    try {
      body = await req.json();
    } catch {
      body = {};
    }
    const action = String(body.action || "list");
    const store_code = String(body.store_code || "moto");

    if (action === "list") {
      const [compRes, linkRes, histRes] = await Promise.all([
        admin.from("competitors").select("*").eq("store_code", store_code).order("name"),
        admin.from("competitor_products").select("*").eq("store_code", store_code).order("product_name"),
        admin.from("competitor_price_history").select("*").eq("store_code", store_code).order("recorded_at"),
      ]);
      if (compRes.error) return json({ error: compRes.error.message }, 500);
      if (linkRes.error) return json({ error: linkRes.error.message }, 500);
      if (histRes.error) return json({ error: histRes.error.message }, 500);
      return json({
        competitors: compRes.data || [],
        links: linkRes.data || [],
        history: histRes.data || [],
      });
    }

    if (action === "save_competitor") {
      const id = body.id ? Number(body.id) : null;
      const name = String(body.name || "").trim();
      if (!name) return json({ error: "Informe o nome do concorrente." }, 400);

      const payload: Record<string, unknown> = {
        name,
        store_url: body.store_url ? String(body.store_url).trim() : null,
        platform: body.platform ? String(body.platform).trim() : null,
        country: body.country ? String(body.country).trim() : "Brasil",
        notes: body.notes ? String(body.notes).trim() : null,
        active: body.active === undefined ? true : Boolean(body.active),
        store_code,
        updated_at: new Date().toISOString(),
      };

      if (id) {
        const { error } = await admin.from("competitors").update(payload).eq("id", id).eq("store_code", store_code);
        if (error) return json({ error: error.message }, 500);
        return json({ ok: true, id });
      }

      const { data, error } = await admin.from("competitors").insert(payload).select("id").single();
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true, id: data?.id });
    }

    if (action === "delete_competitor") {
      const id = Number(body.id);
      if (!id) return json({ error: "ID inválido." }, 400);
      const { error } = await admin.from("competitors").delete().eq("id", id).eq("store_code", store_code);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true });
    }

    if (action === "save_link") {
      const id = body.id ? Number(body.id) : null;
      const competitorId = Number(body.competitor_id);
      if (!competitorId) return json({ error: "Selecione o concorrente." }, 400);

      const price = num(body.competitor_price, 0);
      const payload: Record<string, unknown> = {
        competitor_id: competitorId,
        product_id: body.product_id ? Number(body.product_id) : null,
        product_name: body.product_name ? String(body.product_name).trim() : null,
        competitor_product_name: body.competitor_product_name ? String(body.competitor_product_name).trim() : null,
        competitor_sku: body.competitor_sku ? String(body.competitor_sku).trim() : null,
        competitor_url: body.competitor_url ? String(body.competitor_url).trim() : null,
        competitor_price: price,
        currency: String(body.currency || "BRL"),
        ranking_position: body.ranking_position ? Number(body.ranking_position) : null,
        stock_note: body.stock_note ? String(body.stock_note).trim() : null,
        notes: body.notes ? String(body.notes).trim() : null,
        last_checked_at: body.last_checked_at ? String(body.last_checked_at) : new Date().toISOString(),
        store_code,
        updated_at: new Date().toISOString(),
      };

      let linkId = id;
      if (id) {
        const { error } = await admin.from("competitor_products").update(payload).eq("id", id).eq("store_code", store_code);
        if (error) return json({ error: error.message }, 500);
      } else {
        const { data, error } = await admin.from("competitor_products").insert(payload).select("id").single();
        if (error) return json({ error: error.message }, 500);
        linkId = data?.id as number;
      }

      if (linkId && price > 0) {
        await admin.from("competitor_price_history").insert({
          competitor_product_id: linkId,
          price,
          recorded_at: new Date().toISOString(),
          store_code,
        });
      }

      return json({ ok: true, id: linkId });
    }

    if (action === "delete_link") {
      const id = Number(body.id);
      if (!id) return json({ error: "ID inválido." }, 400);
      const { error } = await admin.from("competitor_products").delete().eq("id", id).eq("store_code", store_code);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true });
    }

    if (action === "record_price") {
      const id = Number(body.id);
      const price = num(body.competitor_price, 0);
      if (!id) return json({ error: "ID inválido." }, 400);
      if (price <= 0) return json({ error: "Informe um preço válido." }, 400);

      const { error } = await admin
        .from("competitor_products")
        .update({ competitor_price: price, last_checked_at: new Date().toISOString(), updated_at: new Date().toISOString() })
        .eq("id", id)
        .eq("store_code", store_code);
      if (error) return json({ error: error.message }, 500);

      const { error: hErr } = await admin.from("competitor_price_history").insert({
        competitor_product_id: id,
        price,
        recorded_at: new Date().toISOString(),
        store_code,
      });
      if (hErr) return json({ error: hErr.message }, 500);

      return json({ ok: true });
    }

    return json({ error: "Ação desconhecida." }, 400);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Erro interno." }, 500);
  }
});
