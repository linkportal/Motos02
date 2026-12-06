import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.7";

const SUPABASE_URL = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
const SERVICE_KEY =
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ||
  Deno.env.get("SUPABASE_ANON_KEY") ||
  "";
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

async function requireAdmin(authDb: any, db: any, token: string): Promise<boolean> {
  if (!token) return false;
  const { data: userData, error } = await authDb.auth.getUser(token);
  if (error || !userData?.user) return false;
  const { data: profile } = await db
    .from("contacts")
    .select("role")
    .eq("user_id", userData.user.id)
    .maybeSingle();
  return profile?.role === "admin";
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace("Bearer ", "").trim();

    const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    // Cliente SOMENTE com a chave anônima para validar o token do usuário.
    const authClient = createClient(SUPABASE_URL, ANON_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    if (!(await requireAdmin(authClient, admin, token))) {
      return json({ error: "Não autorizado." }, 401);
    }

    let body: Record<string, unknown> = {};
    try { body = await req.json(); } catch { body = {}; }
    const action = String(body.action || "");

    // -------- Status do fulfillment (dropshipping + estoque próprio) --------
    if (action === "status") {
      const orderId = num(body.order_id);
      if (!orderId) return json({ error: "ID do pedido inválido." }, 400);

      const { data: order } = await admin
        .from("order_headers")
        .select("id, status, store_code")
        .eq("id", orderId)
        .maybeSingle();
      if (!order) return json({ error: "Pedido não encontrado." }, 404);
      const store = String(order.store_code || "moto");

      const { data: pos } = await admin
        .from("purchase_orders")
        .select("id, order_number, supplier_id, status, total_amount, notes")
        .eq("source_order_id", orderId)
        .order("id", { ascending: true });

      const supplierIds = [...new Set((pos || []).map((p) => num(p.supplier_id)))];
      const supMap = new Map<number, Record<string, unknown>>();
      if (supplierIds.length) {
        const { data: sups } = await admin
          .from("suppliers")
          .select("id, name, country, contact_email, contact_phone, website_url, platform")
          .in("id", supplierIds);
        for (const s of sups || []) supMap.set(num(s.id), s);
      }

      const { data: items } = await admin
        .from("order_items")
        .select("product_id, product_name, quantity");

      const productIds = (items || []).map((i) => num(i.product_id));
      let modelMap = new Map<number, string>();
      const priceMap = new Map<number, number>();
      const costMap = new Map<number, number>();
      if (productIds.length) {
        const { data: prods } = await admin
          .from("product_items")
          .select("id, operation_model, price, cost_price")
          .in("id", productIds);
        for (const pr of prods || []) {
          modelMap.set(num(pr.id), String(pr.operation_model || "dropshipping"));
          priceMap.set(num(pr.id), num(pr.price));
          costMap.set(num(pr.id), num(pr.cost_price));
        }
      }

      const { data: links } = await admin
        .from("product_suppliers")
        .select("product_id, cost_price, freight_cost")
        .eq("store_code", store)
        .eq("is_primary", true);

      const primaryProducts = new Set((links || []).map((l) => String(l.product_id)));
      const supplierCostMap = new Map<number, number>();
      for (const l of links || []) {
        // Custo do dropship = custo do fornecedor + frete (sem estoque)
        supplierCostMap.set(num(l.product_id), num(l.cost_price) + num(l.freight_cost));
      }
      const itemBreakdown = (items || []).map((i) => {
        const pid = String(i.product_id);
        const model = modelMap.get(num(i.product_id)) || "dropshipping";
        const hasSupplier = primaryProducts.has(pid);
        const needsSupplier = model === "dropshipping" || (model === "own_stock" && hasSupplier);
        const salePrice = priceMap.get(num(i.product_id)) || 0;
        const dropCost = supplierCostMap.get(num(i.product_id)) || 0;
        // No dropship não há estoque; o custo é o do fornecedor primário + frete.
        // Margem = venda − custo (taxas de pagamento/plataforma entram à parte).
        const marginPercent = salePrice > 0 && dropCost > 0 ? ((salePrice - dropCost) / salePrice) * 100 : 0;
        return {
          product_id: num(i.product_id),
          product_name: String(i.product_name || ""),
          quantity: num(i.quantity),
          operation_model: model,
          has_primary_supplier: hasSupplier,
          fulfilled_by: model === "own_stock" ? "estoque_proprio" : "dropshipping",
          missing_supplier: needsSupplier && !hasSupplier,
          sale_price: salePrice,
          real_cost: costMap.get(num(i.product_id)) || 0,
          drop_cost: dropCost,
          margin_percent: Number(marginPercent.toFixed(1)),
        };
      });

      const missingSupplier = itemBreakdown
        .filter((i) => i.missing_supplier)
        .map((i) => i.product_name)
        .filter((n) => n.length > 0);

      // OC de reposição criada para os produtos deste pedido (estoque próprio)
      const itemProductIds = itemBreakdown.map((i) => i.product_id).filter(Boolean);
      let replenishment: Array<Record<string, unknown>> = [];
      if (itemProductIds.length) {
        const { data: repl } = await admin
          .from("purchase_order_items")
          .select("purchase_order_id, product_id, quantity")
          .in("product_id", itemProductIds);
        const replPoIds = [...new Set((repl || []).map((r) => num(r.purchase_order_id)))];
        if (replPoIds.length) {
          const { data: rpos } = await admin
            .from("purchase_orders")
            .select("id, order_number, supplier_id, status, total_amount, notes")
            .in("id", replPoIds)
            .ilike("notes", "%Reposição%")
            .order("id", { ascending: true });
          replenishment = (rpos || []).map((p) => ({
            po_id: num(p.id),
            order_number: String(p.order_number || `OC #${p.id}`),
            supplier_name: supMap.get(num(p.supplier_id))?.name
              ? String(supMap.get(num(p.supplier_id))?.name)
              : "Fornecedor",
            status: String(p.status || ""),
            total: num(p.total_amount),
          }));
        }
      }

      // Itens de cada OC gerada (para montar a mensagem de acionamento do fornecedor)
      const poIdList = (pos || []).map((p) => num(p.id));
      const itemsByPo = new Map<number, Array<Record<string, unknown>>>();
      if (poIdList.length) {
        const { data: poItems } = await admin
          .from("purchase_order_items")
          .select("purchase_order_id, product_name, quantity, unit_price, total_price")
          .in("purchase_order_id", poIdList);
        for (const it of poItems || []) {
          const k = num(it.purchase_order_id);
          if (!itemsByPo.has(k)) itemsByPo.set(k, []);
          (itemsByPo.get(k) as Array<Record<string, unknown>>).push({
            product_name: String(it.product_name || ""),
            quantity: num(it.quantity),
            unit_price: num(it.unit_price),
            total_price: num(it.total_price),
          });
        }
      }

      return json({
        ok: true,
        order_id: orderId,
        order_status: String(order.status),
        items: itemBreakdown,
        generated: (pos || []).map((p) => {
          const sup = supMap.get(num(p.supplier_id));
          return {
            po_id: num(p.id),
            order_number: String(p.order_number || ""),
            supplier_id: num(p.supplier_id),
            supplier_name: sup?.name ? String(sup.name) : "Fornecedor",
            supplier_email: sup?.contact_email ? String(sup.contact_email) : "",
            supplier_phone: sup?.contact_phone ? String(sup.contact_phone) : "",
            supplier_website: sup?.website_url ? String(sup.website_url) : "",
            status: String(p.status || ""),
            total: num(p.total_amount),
            items: itemsByPo.get(num(p.id)) || [],
          };
        }),
        replenishment,
        missing_supplier_items: missingSupplier,
      });
    }

    // -------- Processar um pedido específico (manual) --------
    if (action === "processOrder") {
      const orderId = num(body.order_id);
      if (!orderId) return json({ error: "ID do pedido inválido." }, 400);
      const { data: r, error: rpcErr } = await admin.rpc("process_dropshipping_for_order", {
        p_order_id: orderId,
      });
      if (rpcErr) return json({ error: rpcErr.message }, 500);
      const result = (r || {}) as Record<string, unknown>;
      if (result.ok === false) return json({ error: String(result.error || "Falha ao processar.") }, 400);
      return json({ ok: true, ...result });
    }

    // -------- Processar em lote todos os pedidos pagos ainda não processados --------
    if (action === "processPending") {
      const { data: orders } = await admin
        .from("order_headers")
        .select("id, status")
        .eq("status", "paid")
        .order("id", { ascending: true });

      const processed: { order_id: number; po_ids: number[] }[] = [];
      for (const o of orders || []) {
        const { data: pos } = await admin
          .from("purchase_orders")
          .select("id")
          .eq("source_order_id", num(o.id));
        if (pos && pos.length > 0) continue;

        const { data: r, error: rpcErr } = await admin.rpc("process_dropshipping_for_order", {
          p_order_id: num(o.id),
        });
        if (rpcErr) continue;
        const result = (r || {}) as Record<string, unknown>;
        const poIds = Array.isArray(result.po_ids) ? result.po_ids.map((x) => num(x)) : [];
        processed.push({ order_id: num(o.id), po_ids: poIds });
      }
      return json({ ok: true, processed });
    }

    return json({ error: "Ação inválida." }, 400);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Erro interno." }, 500);
  }
});