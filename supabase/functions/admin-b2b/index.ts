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
      const [custRes, priceRes] = await Promise.all([
        admin.from("contacts").select("*").eq("store_code", store_code).ilike("plataforma", "%B2B%").order("name"),
        admin.from("b2b_price_items").select("*").eq("store_code", store_code).order("product_name"),
      ]);
      if (custRes.error) return json({ error: custRes.error.message }, 500);
      if (priceRes.error) return json({ error: priceRes.error.message }, 500);
      return json({
        customers: custRes.data || [],
        priceItems: priceRes.data || [],
      });
    }

    if (action === "save_customer") {
      const id = body.id ? Number(body.id) : null;
      const name = String(body.name || "").trim();
      if (!name) return json({ error: "Informe o nome do cliente." }, 400);

      const payload: Record<string, unknown> = {
        name,
        store_code,
        plataforma: "B2B",
        contact_type: "cliente",
        document: body.document ? String(body.document).trim() : null,
        contact_name: body.contact_name ? String(body.contact_name).trim() : null,
        email: body.email ? String(body.email).trim() : null,
        phone: body.phone ? String(body.phone).trim() : null,
        city: body.city ? String(body.city).trim() : null,
        state: body.state ? String(body.state).trim() : null,
        country: body.country ? String(body.country).trim() : "Brasil",
        address: body.address ? String(body.address).trim() : null,
        payment_terms: body.payment_terms ? String(body.payment_terms).trim() : null,
        credit_limit: num(body.credit_limit, 0),
        min_order_value: num(body.min_order_value, 0),
        status: String(body.status || "active"),
        notes: body.notes ? String(body.notes).trim() : null,
        updated_at: new Date().toISOString(),
      };

      if (id) {
        const { error } = await admin.from("contacts").update(payload).eq("id", id).eq("store_code", store_code);
        if (error) return json({ error: error.message }, 500);
        return json({ ok: true, id });
      }

      const { data, error } = await admin.from("contacts").insert(payload).select("id").single();
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true, id: data?.id });
    }

    if (action === "delete_customer") {
      const id = Number(body.id);
      if (!id) return json({ error: "ID inválido." }, 400);
      const { error } = await admin.from("contacts").delete().eq("id", id).eq("store_code", store_code);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true });
    }

    if (action === "save_price_item") {
      const id = body.id ? Number(body.id) : null;
      const customerId = Number(body.customer_id);
      if (!customerId) return json({ error: "Selecione o cliente." }, 400);

      const payload: Record<string, unknown> = {
        customer_id: customerId,
        store_code,
        product_id: body.product_id ? Number(body.product_id) : null,
        product_name: body.product_name ? String(body.product_name).trim() : null,
        sku: body.sku ? String(body.sku).trim() : null,
        discount_percentage: num(body.discount_percentage, 0),
        unit_price: num(body.unit_price, 0),
        min_quantity: num(body.min_quantity, 0),
        min_value: num(body.min_value, 0),
        active: body.active === undefined ? true : Boolean(body.active),
        notes: body.notes ? String(body.notes).trim() : null,
        updated_at: new Date().toISOString(),
      };

      if (id) {
        const { error } = await admin.from("b2b_price_items").update(payload).eq("id", id).eq("store_code", store_code);
        if (error) return json({ error: error.message }, 500);
        return json({ ok: true, id });
      }

      const { data, error } = await admin.from("b2b_price_items").insert(payload).select("id").single();
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true, id: data?.id });
    }

    if (action === "delete_price_item") {
      const id = Number(body.id);
      if (!id) return json({ error: "ID inválido." }, 400);
      const { error } = await admin.from("b2b_price_items").delete().eq("id", id).eq("store_code", store_code);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true });
    }

    return json({ error: "Ação desconhecida." }, 400);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Erro interno." }, 500);
  }
});
