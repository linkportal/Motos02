import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.7";

const SUPABASE_URL = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
const SUPABASE_KEY =
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ||
  Deno.env.get("SUPABASE_ANON_KEY") ||
  "";
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") || "";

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

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace("Bearer ", "").trim();
    if (!token) {
      return json({ error: "Não autorizado." }, 401);
    }

    const admin = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const authClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: userData, error: userErr } = await authClient.auth.getUser(token);
    if (userErr || !userData?.user) {
      return json({ error: "Não autorizado." }, 401);
    }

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
      const [carts, profiles, orders, recoveries] = await Promise.all([
        admin.from("carts").select("*").eq("store_code", store_code).order("updated_at", { ascending: false }),
        admin.from("contacts").select("id:user_id, role, name, email, phone, cpf:document, city, state, created_at").not("user_id", "is", null),
        admin.from("order_headers").select("id, customer_id, status, subtotal_items, shipping_total, tax_total, discount_price, created_at").eq("store_code", store_code).order("created_at", { ascending: false }),
        admin.from("cart_recovery").select("*"),
      ]);

      if (carts.error) return json({ error: carts.error.message }, 500);
      if (profiles.error) return json({ error: profiles.error.message }, 500);
      if (orders.error) return json({ error: orders.error.message }, 500);
      if (recoveries.error) return json({ error: recoveries.error.message }, 500);

      return json({
        carts: carts.data || [],
        profiles: profiles.data || [],
        orders: orders.data || [],
        recoveries: recoveries.data || [],
      });
    }

    if (action === "updateRecovery") {
      const cartId = Number(body.cartId);
      const status = String(body.status || "pendente");
      if (!cartId || !["pendente", "em_contato", "recuperado"].includes(status)) {
        return json({ error: "Parâmetros inválidos." }, 400);
      }

      const now = new Date().toISOString();
      const data: Record<string, unknown> = { status, updated_at: now };
      if (status === "em_contato") data.contacted_at = now;
      if (status === "recuperado") data.recovered_at = now;
      if (body.notes) data.notes = String(body.notes);

      const { error } = await admin
        .from("cart_recovery")
        .upsert({ cart_id: cartId, ...data }, { onConflict: "cart_id" });
      if (error) return json({ error: error.message }, 500);

      return json({ ok: true });
    }

    if (action === "deleteCart") {
      const cartId = Number(body.cartId);
      if (!cartId) return json({ error: "cartId inválido." }, 400);

      const { error: errR } = await admin.from("cart_recovery").delete().eq("cart_id", cartId);
      if (errR) return json({ error: errR.message }, 500);

      const { error: errC } = await admin.from("carts").delete().eq("id", cartId);
      if (errC) return json({ error: errC.message }, 500);

      return json({ ok: true });
    }

    return json({ error: "Ação inválida." }, 400);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Erro interno." }, 500);
  }
});
