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

function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

interface ItemInput {
  product_id: number | null;
  product_name: string;
  quantity: number;
  unit_price: number;
  received_quantity?: number;
  notes?: string | null;
}

/** Custo aterrado unitário por item (rateio das despesas de importação). */
function computeLanded(
  order: Record<string, unknown>,
  items: ItemInput[]
): { unitLanded: number[]; merchandiseBrl: number; extraBrl: number; totalBrl: number } {
  const ex = num(order.exchange_rate) || 1;
  const valuesForeign = items.map((i) => num(i.unit_price) * num(i.quantity));
  const merchandiseBrl = valuesForeign.reduce((s, v) => s + v, 0) * ex;

  const freightBrl = (num(order.freight_cost) + num(order.insurance_cost)) * ex;
  const taxesBrl =
    num(order.ii_amount) + num(order.ipi_amount) + num(order.icms_amount) +
    num(order.afrmm_amount) + num(order.siscomex_amount);
  const otherBrl = num(order.other_costs);
  const extraBrl = freightBrl + taxesBrl + otherBrl;

  const byValue = String(order.distribution_method || "value") !== "quantity";
  const base = items.map((i) => (byValue ? num(i.unit_price) * num(i.quantity) : num(i.quantity)));
  const baseTotal = base.reduce((s, v) => s + v, 0);

  const unitLanded = items.map((i, idx) => {
    const share = baseTotal > 0 ? base[idx] / baseTotal : 0;
    const extraItem = extraBrl * share;
    const unitMerchBrl = num(i.unit_price) * ex;
    const qty = num(i.quantity) || 0;
    return unitMerchBrl + (qty > 0 ? extraItem / qty : 0);
  });

  return { unitLanded, merchandiseBrl, extraBrl, totalBrl: merchandiseBrl + extraBrl };
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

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
    if (profile?.role !== "admin") return json({ error: "Acesso restrito a administradores." }, 403);

    let body: Record<string, unknown> = {};
    try {
      body = await req.json();
    } catch {
      body = {};
    }
    const action = String(body.action || "list");
    const store_code = String(body.store_code || "moto");

    if (action === "list") {
      const { data: orders, error } = await admin
        .from("import_orders")
        .select("*")
        .eq("store_code", store_code)
        .order("created_at", { ascending: false });
      if (error) return json({ error: error.message }, 500);

      const ids = (orders || []).map((o) => o.id);
      let items: unknown[] = [];
      if (ids.length > 0) {
        const { data: it, error: itErr } = await admin
          .from("import_order_items")
          .select("*")
          .in("import_order_id", ids);
        if (itErr) return json({ error: itErr.message }, 500);
        items = it || [];
      }
      return json({ orders: orders || [], items });
    }

    if (action === "save") {
      const id = body.id ? Number(body.id) : null;
      const items = Array.isArray(body.items) ? (body.items as ItemInput[]) : [];
      const orderNumber =
        body.order_number ? String(body.order_number) :
        `IMP-${new Date().getFullYear()}-${String(Date.now()).slice(-5)}`;

      const payload: Record<string, unknown> = {
        store_code,
        supplier_id: body.supplier_id ? Number(body.supplier_id) : null,
        order_number: orderNumber,
        purchase_order_id: body.purchase_order_id ? Number(body.purchase_order_id) : null,
        status: String(body.status || "rascunho"),
        order_date: body.order_date || null,
        expected_delivery_date: body.expected_delivery_date || null,
        currency: String(body.currency || "USD"),
        exchange_rate: num(body.exchange_rate) || 5.4,
        invoice_value: num(body.invoice_value),
        freight_cost: num(body.freight_cost),
        insurance_cost: num(body.insurance_cost),
        ii_amount: num(body.ii_amount),
        ipi_amount: num(body.ipi_amount),
        icms_amount: num(body.icms_amount),
        afrmm_amount: num(body.afrmm_amount),
        siscomex_amount: num(body.siscomex_amount),
        other_costs: num(body.other_costs),
        distribution_method: String(body.distribution_method || "value"),
        di_number: body.di_number ? String(body.di_number) : null,
        di_date: body.di_date || null,
        notes: body.notes ? String(body.notes) : null,
        updated_at: new Date().toISOString(),
      };

      let orderId = id;
      if (id) {
        const { error } = await admin.from("import_orders").update(payload).eq("id", id).eq("store_code", store_code);
        if (error) return json({ error: error.message }, 500);
      } else {
        const { data, error } = await admin.from("import_orders").insert(payload).select("id").single();
        if (error) return json({ error: error.message }, 500);
        orderId = data?.id;
      }

      const { error: delErr } = await admin.from("import_order_items").delete().eq("import_order_id", orderId);
      if (delErr) return json({ error: delErr.message }, 500);

      if (items.length > 0) {
        const rows = items
          .filter((i) => (i.product_name || "").trim().length > 0)
          .map((i) => ({
            import_order_id: orderId,
            product_id: i.product_id ? Number(i.product_id) : null,
            product_name: String(i.product_name).trim(),
            quantity: num(i.quantity) || 1,
            unit_price: num(i.unit_price),
            received_quantity: num(i.received_quantity),
            notes: i.notes ? String(i.notes) : null,
            store_code,
          }));
        if (rows.length > 0) {
          const { error: insErr } = await admin.from("import_order_items").insert(rows);
          if (insErr) return json({ error: insErr.message }, 500);
        }
      }

      return json({ ok: true, id: orderId });
    }

    if (action === "delete") {
      const id = Number(body.id);
      if (!id) return json({ error: "ID inválido." }, 400);
      await admin.from("import_order_items").delete().eq("import_order_id", id);
      const { error } = await admin.from("import_orders").delete().eq("id", id).eq("store_code", store_code);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true });
    }

    if (action === "receive") {
      const id = Number(body.id);
      if (!id) return json({ error: "ID inválido." }, 400);

      const { data: order, error: oErr } = await admin
        .from("import_orders")
        .select("*")
        .eq("id", id)
        .eq("store_code", store_code)
        .maybeSingle();
      if (oErr) return json({ error: oErr.message }, 500);
      if (!order) return json({ error: "Ordem de importação não encontrada." }, 400);

      const { data: items, error: itErr } = await admin
        .from("import_order_items")
        .select("*")
        .eq("import_order_id", id);
      if (itErr) return json({ error: itErr.message }, 500);
      const list = (items || []) as ItemInput[];
      if (list.length === 0) return json({ error: "A ordem não tem itens." }, 400);

      const { unitLanded } = computeLanded(order as Record<string, unknown>, list);

      let updated = 0;
      for (let idx = 0; idx < list.length; idx++) {
        const it = list[idx];
        const productId = it.product_id ? Number(it.product_id) : null;
        const qty = num(it.quantity);
        const landed = unitLanded[idx];
        const itemId = Number((it as { id?: number }).id || 0);

        if (productId) {
          const { data: prod } = await admin
            .from("product_items")
            .select("id, stock, cost_price, cost_method")
            .eq("id", productId)
            .maybeSingle();
          if (prod) {
            const qtyBefore = num(prod.stock);
            const avgBefore = num(prod.cost_price);
            const qtyAfter = qtyBefore + qty;
            const method = String(prod.cost_method || "moving_average");
            const avgAfter =
              method === "last_entry" || method === "last"
                ? landed
                : qtyAfter > 0
                  ? (qtyBefore * avgBefore + qty * landed) / qtyAfter
                  : landed;

            await admin
              .from("product_items")
              .update({ stock: qtyAfter, cost_price: avgAfter })
              .eq("id", productId);

            await admin.from("product_cost_movements").insert({
              product_id: productId,
              movement_type: "import_receipt",
              source_type: "import_order",
              source_id: id,
              quantity: qty,
              unit_cost: landed,
              direction: "in",
              qty_before: qtyBefore,
              avg_cost_before: avgBefore,
              qty_after: qtyAfter,
              avg_cost_after: avgAfter,
              notes: `Recebimento da importação ${order.order_number || `#${id}`}`,
              store_code,
            });
          }
          if (itemId) {
            await admin
              .from("import_order_items")
              .update({ received_quantity: qty })
              .eq("id", itemId);
          }
          updated++;
        }
      }

      await admin
        .from("import_orders")
        .update({ status: "recebida", updated_at: new Date().toISOString() })
        .eq("id", id)
        .eq("store_code", store_code);

      return json({ ok: true, updated });
    }

    return json({ error: "Ação desconhecida." }, 400);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Erro interno." }, 500);
  }
});
