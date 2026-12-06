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
    // Cliente separado só para validar o JWT do chamador (nunca usar o
    // cliente service-role para auth.getUser).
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
      const { data: listings, error } = await admin
        .from("supplier_listings")
        .select("*, supplier:suppliers(id, name, country, platform, source_type, rating)")
        .eq("store_code", store_code)
        .order("created_at", { ascending: false });
      if (error) return json({ error: error.message }, 500);
      return json({ listings: listings || [] });
    }

    if (action === "list_products") {
      const { data: products, error } = await admin
        .from("product_items")
        .select("id, name, price, stock, category_id")
        .eq("status", "active")
        .eq("store_code", store_code)
        .order("name", { ascending: true });
      if (error) return json({ error: error.message }, 500);
      return json({ products: products || [] });
    }

    if (action === "list_suppliers") {
      const { data: suppliers, error } = await admin
        .from("suppliers")
        .select("id, name, country, platform, source_type, rating, active")
        .eq("active", true)
        .eq("store_code", store_code)
        .order("name", { ascending: true });
      if (error) return json({ error: error.message }, 500);
      return json({ suppliers: suppliers || [] });
    }

    if (action === "save") {
      const id = body.id ? Number(body.id) : null;
      const payload: Record<string, unknown> = {
        supplier_id: body.supplier_id ? Number(body.supplier_id) : null,
        product_name: String(body.product_name || "").trim(),
        sku: body.sku ? String(body.sku).trim() : null,
        price: body.price != null && body.price !== "" ? Number(body.price) : null,
        currency: String(body.currency || "BRL"),
        url: body.url ? String(body.url).trim() : null,
        platform: String(body.platform || "Direto"),
        source_type: String(body.source_type || "revenda"),
        min_order_qty: body.min_order_qty ? Number(body.min_order_qty) : 1,
        lead_time_days: body.lead_time_days ? Number(body.lead_time_days) : null,
        status: String(body.status || "novo"),
        product_id: body.product_id ? Number(body.product_id) : null,
        notes: body.notes ? String(body.notes).trim() : null,
        store_code,
      };

      if (!payload.product_name) return json({ error: "Informe o nome do item." }, 400);

      if (id) {
        const { error } = await admin.from("supplier_listings").update(payload).eq("id", id).eq("store_code", store_code);
        if (error) return json({ error: error.message }, 500);
        return json({ ok: true });
      }

      const { data, error } = await admin
        .from("supplier_listings")
        .insert(payload)
        .select("id")
        .single();
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true, id: data?.id });
    }

    if (action === "delete") {
      const id = Number(body.id);
      if (!id) return json({ error: "ID inválido." }, 400);
      const { error } = await admin.from("supplier_listings").delete().eq("id", id).eq("store_code", store_code);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true });
    }

    if (action === "link") {
      const id = Number(body.id);
      const productId = body.product_id ? Number(body.product_id) : null;
      if (!id) return json({ error: "ID inválido." }, 400);
      const { error } = await admin
        .from("supplier_listings")
        .update({ product_id: productId, status: productId ? "vinculado" : "novo" })
        .eq("id", id)
        .eq("store_code", store_code);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true });
    }

    if (action === "link_to_comparador") {
      const id = Number(body.id);
      const productId = body.product_id ? Number(body.product_id) : null;
      if (!id || !productId) return json({ error: "ID inválido ou produto não selecionado." }, 400);

      const { data: listing, error: lErr } = await admin
        .from("supplier_listings")
        .select("supplier_id, product_name, price, currency, url, sku, min_order_qty, lead_time_days")
        .eq("id", id)
        .eq("store_code", store_code)
        .maybeSingle();
      if (lErr) return json({ error: lErr.message }, 500);
      if (!listing || !listing.supplier_id) {
        return json({ error: "Item garimpado sem fornecedor vinculado." }, 400);
      }

      const markup = body.markup_percentage != null ? Number(body.markup_percentage) : 0;
      const payload: Record<string, unknown> = {
        product_id: productId,
        supplier_id: listing.supplier_id,
        cost_price: Number(listing.price) || 0,
        markup_percentage: markup,
        currency: String(listing.currency || "BRL"),
        supplier_sku: listing.sku || null,
        supplier_url: listing.url || null,
        min_order_quantity: listing.min_order_qty || null,
        lead_time_days: listing.lead_time_days || null,
        is_primary: false,
        notes: `Criada a partir do item garimpado (${listing.product_name}).`,
        store_code,
      };

      const { error: insErr } = await admin.from("product_suppliers").insert(payload);
      if (insErr) return json({ error: insErr.message }, 500);

      const { error: upErr } = await admin
        .from("supplier_listings")
        .update({ product_id: productId, status: "vinculado" })
        .eq("id", id)
        .eq("store_code", store_code);
      if (upErr) return json({ error: upErr.message }, 500);

      return json({ ok: true });
    }

    if (action === "create_purchase_order") {
      const id = Number(body.id);
      const quantity = body.quantity ? Number(body.quantity) : 1;
      if (!id) return json({ error: "ID inválido." }, 400);
      if (quantity <= 0) return json({ error: "Quantidade inválida." }, 400);

      const { data: listing, error: lErr } = await admin
        .from("supplier_listings")
        .select("supplier_id, product_name, price, currency, product_id, min_order_qty, lead_time_days")
        .eq("id", id)
        .eq("store_code", store_code)
        .maybeSingle();
      if (lErr) return json({ error: lErr.message }, 500);
      if (!listing || !listing.supplier_id) {
        return json({ error: "Item garimpado sem fornecedor vinculado." }, 400);
      }

      const unit = Number(listing.price) || 0;
      const subtotal = unit * quantity;
      const orderDate = new Date();
      const orderNumber = `OC-${orderDate.getFullYear()}-${String(orderDate.getMonth() + 1).padStart(2, "0")}-${String(orderDate.getDate()).padStart(2, "0")}-${id}`;

      const { data: order, error: oErr } = await admin
        .from("purchase_orders")
        .insert({
          supplier_id: listing.supplier_id,
          order_number: orderNumber,
          status: "rascunho",
          order_date: orderDate.toISOString().split("T")[0],
          currency: String(listing.currency || "BRL"),
          subtotal,
          total_amount: subtotal,
          shipping_cost: 0,
          insurance_cost: 0,
          customs_cost: 0,
          other_costs: 0,
          notes: `Criada automaticamente a partir do item garimpado.`,
          store_code,
        })
        .select("id")
        .single();
      if (oErr) return json({ error: oErr.message }, 500);

      const { error: itErr } = await admin.from("purchase_order_items").insert({
        purchase_order_id: order?.id,
        product_id: listing.product_id || null,
        product_name: listing.product_name,
        quantity,
        unit_price: unit,
        total_price: subtotal,
        received_quantity: 0,
        notes: listing.lead_time_days ? `Prazo estimado: ${listing.lead_time_days} dias.` : null,
        store_code,
      });
      if (itErr) return json({ error: itErr.message }, 500);

      const { error: upErr } = await admin
        .from("supplier_listings")
        .update({ status: "vinculado" })
        .eq("id", id)
        .eq("store_code", store_code);
      if (upErr) return json({ error: upErr.message }, 500);

      return json({ ok: true, purchase_order_id: order?.id });
    }

    if (action === "save_supplier_source") {
      const id = Number(body.id);
      const sourceType = String(body.source_type || "brasil");
      const tags = body.tags ? String(body.tags) : null;
      if (!id) return json({ error: "ID inválido." }, 400);
      const updates: Record<string, unknown> = { source_type: sourceType };
      if (tags !== null) updates.tags = tags;
      const { error } = await admin.from("suppliers").update(updates).eq("id", id).eq("store_code", store_code);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true });
    }

    return json({ error: "Ação desconhecida." }, 400);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Erro interno." }, 500);
  }
});
