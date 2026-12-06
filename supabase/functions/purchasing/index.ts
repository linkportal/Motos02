import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.7";

const SUPABASE_URL = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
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

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405);

  try {
    if (!SUPABASE_SERVICE_ROLE_KEY) {
      return json({ error: "Chave de serviço do backend ausente." }, 500);
    }
    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    // Cliente de autenticação usa SOMENTE a chave anônima para validar o token do usuário.
    const authClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace("Bearer ", "").trim();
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
    const action = String(body.action || "");
    const store_code = String(body.store_code || "moto");

    switch (action) {
      case "receive_items": {
        const purchaseOrderId = Number(body.purchase_order_id);
        if (!purchaseOrderId) return json({ error: "ID da ordem inválido." }, 400);
        const items = Array.isArray(body.items) ? body.items : [];
        if (items.length === 0) return json({ error: "Nenhum item para receber." }, 400);

        // Cabeçalho da ordem: custos, impostos e origem (importação x nacional)
        const { data: order, error: orderErr } = await admin
          .from("purchase_orders")
          .select("id, supplier_id, currency, shipping_cost, insurance_cost, customs_cost, other_costs, ii_amount, ipi_amount, icms_amount, afrmm_amount, is_import, source_country")
          .eq("id", purchaseOrderId)
          .eq("store_code", store_code)
          .maybeSingle();
        if (orderErr) return json({ error: orderErr.message }, 400);
        if (!order) return json({ error: "Ordem não encontrada." }, 400);

        // Todos os itens da ordem (para ratear frete/seguro/impostos proporcionalmente)
        const { data: allItems } = await admin
          .from("purchase_order_items")
          .select("id, quantity, unit_price, total_price")
          .eq("purchase_order_id", purchaseOrderId)
          .eq("store_code", store_code);

        const merchTotal = (allItems || []).reduce(
          (s, i) => s + (Number(i.total_price) || Number(i.quantity) * Number(i.unit_price)),
          0
        );
        const extras =
          Number(order.shipping_cost || 0) + Number(order.insurance_cost || 0) +
          Number(order.customs_cost || 0) + Number(order.other_costs || 0) +
          Number(order.ii_amount || 0) + Number(order.ipi_amount || 0) +
          Number(order.icms_amount || 0) + Number(order.afrmm_amount || 0);

        // Detecta importação pelo país do fornecedor (sem campo de tipo)
        let isImport = Boolean(order.is_import);
        let sourceCountry: string | null = order.source_country || null;
        if (order.supplier_id) {
          const { data: sup } = await admin
            .from("suppliers")
            .select("country")
            .eq("id", order.supplier_id)
            .maybeSingle();
          if (sup?.country) {
            sourceCountry = String(sup.country);
            const c = sourceCountry.trim().toLowerCase();
            isImport = !["brasil", "brazil", "br"].includes(c);
          }
        }

        for (const raw of items) {
          const itemId = Number(raw.purchase_order_item_id);
          if (!itemId) return json({ error: "Item inválido." }, 400);
          const newReceived = Number(raw.received_quantity) || 0;

          const { data: existing, error: exErr } = await admin
            .from("purchase_order_items")
            .select("id, purchase_order_id, product_id, quantity, unit_price, total_price, received_quantity")
            .eq("id", itemId)
            .eq("store_code", store_code)
            .maybeSingle();
          if (exErr) return json({ error: exErr.message }, 400);
          if (!existing || existing.purchase_order_id !== purchaseOrderId) {
            return json({ error: "Item não encontrado na ordem." }, 400);
          }

          const oldReceived = Number(existing.received_quantity || 0);
          const delta = newReceived - oldReceived;

          // CUSTO REAL unitário do item (custo landed) = mercadoria + rateio de custos/impostos
          const itemMerch = Number(existing.total_price) || Number(existing.quantity) * Number(existing.unit_price);
          const share = merchTotal > 0 ? itemMerch / merchTotal : 1 / Math.max(1, (allItems || []).length);
          const qty = Number(existing.quantity) || 1;
          const unitCost = (itemMerch + extras * share) / qty;

          const { error: upErr } = await admin
            .from("purchase_order_items")
            .update({ received_quantity: newReceived, unit_cost: Number(unitCost.toFixed(2)) })
            .eq("id", itemId)
            .eq("store_code", store_code);
          if (upErr) return json({ error: upErr.message }, 400);

          if (existing.product_id && delta !== 0) {
            const { data: prod, error: prodErr } = await admin
              .from("product_items")
              .select("id, stock, cost_price")
              .eq("id", existing.product_id)
              .eq("store_code", store_code)
              .maybeSingle();
            if (prodErr) return json({ error: prodErr.message }, 400);
            if (prod) {
              const stockBefore = Number(prod.stock || 0);
              const costBefore = Number(prod.cost_price || 0);
              const newStock = Math.max(0, stockBefore + delta);

              // CUSTO MÉDIO PONDERADO MÓVEL — só recalcula em entradas
              let newAvgCost = costBefore;
              if (delta > 0) {
                const q = Math.max(0, stockBefore);
                const totalQty = q + delta;
                newAvgCost = totalQty > 0 ? (q * costBefore + delta * unitCost) / totalQty : unitCost;
              }

              const { error: stErr } = await admin
                .from("product_items")
                .update({
                  stock: newStock,
                  cost_price: Number(newAvgCost.toFixed(2)),
                  cost_updated_at: new Date().toISOString(),
                  updated_at: new Date().toISOString(),
                })
                .eq("id", existing.product_id)
                .eq("store_code", store_code);
              if (stErr) return json({ error: stErr.message }, 400);

              // Livro de custos (movimentações)
              await admin.from("product_cost_movements").insert({
                product_id: existing.product_id,
                movement_type: delta > 0 ? "entrada" : "saida",
                source_type: isImport ? "importacao" : "compra",
                source_id: purchaseOrderId,
                quantity: Math.abs(delta),
                unit_cost: Number(unitCost.toFixed(2)),
                direction: delta > 0 ? "in" : "out",
                qty_before: stockBefore,
                avg_cost_before: costBefore,
                qty_after: newStock,
                avg_cost_after: Number(newAvgCost.toFixed(2)),
                notes: `Recebimento da ordem #${purchaseOrderId}`,
                store_code,
              });
            }
          }
        }

        const { data: poItems } = await admin
          .from("purchase_order_items")
          .select("id, quantity, received_quantity")
          .eq("purchase_order_id", purchaseOrderId)
          .eq("store_code", store_code);
        const allReceived = Array.isArray(poItems) && poItems.length > 0 &&
          poItems.every((i) => Number(i.received_quantity || 0) >= Number(i.quantity || 0));

        await admin
          .from("purchase_orders")
          .update({
            status: allReceived ? "entregue" : "entregue",
            is_import: isImport,
            source_country: sourceCountry,
            updated_at: new Date().toISOString(),
          })
          .eq("id", purchaseOrderId)
          .eq("store_code", store_code);

        return json({ ok: true, allReceived });
      }

      case "list_supplier_links": {
        const [links, suppliers] = await Promise.all([
          admin.from("product_suppliers").select("*").eq("store_code", store_code).order("product_id"),
          admin.from("suppliers").select("*").eq("store_code", store_code).order("name"),
        ]);
        if (links.error) return json({ error: links.error.message }, 400);
        const supMap = new Map<number, Record<string, unknown>>();
        for (const s of suppliers.data || []) supMap.set(s.id as number, s);
        const enriched = (links.data || []).map((l) => ({
          ...l,
          supplier: supMap.get(l.supplier_id as number) || null,
        }));
        return json({ links: enriched });
      }

      case "save_supplier_link": {
        const productId = Number(body.product_id);
        const supplierId = Number(body.supplier_id);
        if (!productId || !supplierId) return json({ error: "Produto e fornecedor são obrigatórios." }, 400);
        const payload = {
          product_id: productId,
          supplier_id: supplierId,
          cost_price: Number(body.cost_price) || 0,
          markup_percentage: Number(body.markup_percentage) || 0,
          currency: String(body.currency || "BRL"),
          supplier_sku: body.supplier_sku ? String(body.supplier_sku) : null,
          supplier_url: body.supplier_url ? String(body.supplier_url) : null,
          min_order_quantity: body.min_order_quantity ? Number(body.min_order_quantity) : null,
          lead_time_days: body.lead_time_days ? Number(body.lead_time_days) : null,
          is_primary: !!body.is_primary,
          notes: body.notes ? String(body.notes) : null,
          exchange_rate: body.exchange_rate != null ? Number(body.exchange_rate) : 1,
          freight_cost: Number(body.freight_cost) || 0,
          insurance_cost: Number(body.insurance_cost) || 0,
          other_import_costs: Number(body.other_import_costs) || 0,
          import_quantity: body.import_quantity ? Number(body.import_quantity) : 1,
          ii_percentage: Number(body.ii_percentage) || 0,
          ipi_percentage: Number(body.ipi_percentage) || 0,
          icms_percentage: Number(body.icms_percentage) || 0,
          afrmm_percentage: Number(body.afrmm_percentage) || 0,
          landed_cost: Number(body.landed_cost) || 0,
          store_code,
        };
        const id = Number(body.id);
        if (id) {
          const { error } = await admin.from("product_suppliers").update(payload).eq("id", id).eq("store_code", store_code);
          if (error) return json({ error: error.message }, 400);
        } else {
          const { error } = await admin.from("product_suppliers").insert(payload);
          if (error) return json({ error: error.message }, 400);
        }

        // Preço de venda = custo do fornecedor (convertido) + markup → grava no produto.
        let appliedPrice: number | null = null;
        if (body.apply_price) {
          const rate = payload.currency === "BRL" ? 1 : Number(payload.exchange_rate) || 1;
          const unitCost = Number(payload.cost_price || 0) * rate;
          const salePrice = Number(
            (unitCost * (1 + Number(payload.markup_percentage || 0) / 100)).toFixed(2)
          );
          if (salePrice > 0) {
            const { error: priceErr } = await admin
              .from("product_items")
              .update({ price: salePrice, updated_at: new Date().toISOString() })
              .eq("id", productId)
              .eq("store_code", store_code);
            if (priceErr) return json({ error: priceErr.message }, 400);
            appliedPrice = salePrice;
          }
        }

        return json({ ok: true, product_id: productId, price: appliedPrice });
      }

      case "delete_supplier_link": {
        const id = Number(body.id);
        if (!id) return json({ error: "ID inválido." }, 400);
        const { error } = await admin.from("product_suppliers").delete().eq("id", id).eq("store_code", store_code);
        if (error) return json({ error: error.message }, 400);
        return json({ ok: true });
      }

      case "link_po_items": {
        const updates = Array.isArray(body.updates) ? body.updates : [];
        for (const u of updates) {
          const itemId = Number(u.purchase_order_item_id);
          if (!itemId) continue;
          const productId = u.product_id ? Number(u.product_id) : null;
          const { error } = await admin
            .from("purchase_order_items")
            .update({ product_id: productId })
            .eq("id", itemId)
            .eq("store_code", store_code);
          if (error) return json({ error: error.message }, 400);
        }
        return json({ ok: true });
      }

      case "update_product_cost": {
        const productId = Number(body.product_id);
        if (!productId) return json({ error: "Produto inválido." }, 400);
        const costPrice = Number(body.cost_price) || 0;
        const costMethod = String(body.cost_method || "moving_average");
        const markup =
          body.markup_percentage != null && body.markup_percentage !== ""
            ? Number(body.markup_percentage)
            : null;
        const applyPrice = !!body.apply_price;

        const patch: Record<string, unknown> = {
          cost_price: costPrice,
          cost_method: costMethod,
          cost_updated_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        let appliedPrice: number | null = null;
        if (applyPrice && markup != null && markup >= 0) {
          const salePrice = Number((costPrice * (1 + markup / 100)).toFixed(2));
          if (salePrice > 0) {
            patch.price = salePrice;
            appliedPrice = salePrice;
          }
        }

        const { error } = await admin
          .from("product_items")
          .update(patch)
          .eq("id", productId)
          .eq("store_code", store_code);
        if (error) return json({ error: error.message }, 400);
        return json({ ok: true, product_id: productId, price: appliedPrice });
      }

      case "apply_revaluation": {
        const purchaseOrderId = Number(body.purchase_order_id);
        const amount = Number(body.amount) || 0;
        if (!purchaseOrderId) return json({ error: "Ordem de compra inválida." }, 400);
        if (amount <= 0) return json({ error: "Informe um valor de reavaliação maior que zero." }, 400);
        const method = String(body.method || "by_value");
        const reason = body.reason ? String(body.reason) : null;

        // Itens da ordem de compra para ratear o valor extra (landed cost tardio).
        const { data: items, error: itemsErr } = await admin
          .from("purchase_order_items")
          .select("id, product_id, quantity, unit_price, total_price")
          .eq("purchase_order_id", purchaseOrderId)
          .eq("store_code", store_code);
        if (itemsErr) return json({ error: itemsErr.message }, 400);
        const list = items || [];
        const weightTotal = list.reduce(
          (s, i) => s + (Number(i.total_price) || Number(i.quantity) * Number(i.unit_price)),
          0
        );
        let affected = 0;

        for (const item of list) {
          if (item.product_id == null) continue;
          const itemWeight = Number(item.total_price) || Number(item.quantity) * Number(item.unit_price);
          const share = weightTotal > 0 ? amount * (itemWeight / weightTotal) : amount / (list.length || 1);

          const { data: prod } = await admin
            .from("product_items")
            .select("id, stock, cost_price")
            .eq("id", item.product_id)
            .maybeSingle();
          if (!prod) continue;

          const stock = Number(prod.stock || 0);
          const before = Number(prod.cost_price || 0);
          if (stock <= 0) continue;
          const after = before + share / stock;
          if (after === before) continue;

          await admin
            .from("product_items")
            .update({
              cost_price: Number(after.toFixed(2)),
              cost_updated_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            })
            .eq("id", item.product_id)
            .eq("store_code", store_code);

          await admin.from("product_cost_movements").insert({
            product_id: item.product_id,
            movement_type: "revaluation",
            source_type: "revaluation",
            source_id: purchaseOrderId,
            quantity: stock,
            unit_cost: Number(share.toFixed(2)),
            direction: "in",
            qty_before: stock,
            avg_cost_before: before,
            qty_after: stock,
            avg_cost_after: Number(after.toFixed(2)),
            notes: reason || "Reavaliação de custo",
            store_code,
          });
          affected += 1;
        }

        await admin.from("cost_revaluations").insert({
          store_code,
          purchase_order_id: purchaseOrderId,
          amount,
          method,
          reason,
          items_count: affected,
          applied_at: new Date().toISOString(),
        });

        return json({ ok: true, affected });
      }

      case "run_closing": {
        const period = String(body.period || "");
        if (!period) return json({ error: "Período inválido." }, 400);
        const method = String(body.method || "moving_average");
        const { data: prods, error: prodErr } = await admin
          .from("product_items")
          .select("stock, cost_price")
          .eq("store_code", store_code);
        if (prodErr) return json({ error: prodErr.message }, 400);
        const rows = prods || [];
        const totalQty = rows.reduce((s, p) => s + Number(p.stock || 0), 0);
        const totalValue = rows.reduce((s, p) => s + Number(p.stock || 0) * Number(p.cost_price || 0), 0);
        const { error } = await admin.from("cost_closings").insert({
          store_code,
          period,
          method,
          products_count: rows.length,
          total_qty: totalQty,
          total_value: Number(totalValue.toFixed(2)),
          notes: `Fechamento automático (${rows.length} produtos)`,
        });
        if (error) return json({ error: error.message }, 400);
        return json({ ok: true });
      }

      default:
        return json({ error: "Ação desconhecida." }, 400);
    }
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Erro interno." }, 500);
  }
});
