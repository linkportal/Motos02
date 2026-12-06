import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.7";

const SUPABASE_URL = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
const SERVICE_KEY =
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

function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

const DEFAULT_CONFIG = {
  replenishment_enabled: false,
  default_min_stock: 3,
  auto_create_orders: false,
  payment_sync_enabled: false,
  payment_allocation_percent: 60,
  payment_source_account_id: null,
};

function configKey(store_code: string): string {
  return `automation_config:${store_code}`;
}

async function getConfig(db: any, store_code: string): Promise<Record<string, unknown>> {
  const { data } = await db
    .from("settings")
    .select("value")
    .eq("key", configKey(store_code))
    .maybeSingle();
  if (!data?.value) return { ...DEFAULT_CONFIG };
  try {
    const parsed = JSON.parse(String(data.value));
    return { ...DEFAULT_CONFIG, ...parsed };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

async function saveConfig(db: any, store_code: string, cfg: Record<string, unknown>): Promise<void> {
  const merged = { ...(await getConfig(db, store_code)), ...cfg };
  const key = configKey(store_code);
  const { data: existing } = await db.from("settings").select("key").eq("key", key).maybeSingle();
  const payload = { value: JSON.stringify(merged) };
  if (existing) {
    await db.from("settings").update(payload).eq("key", key);
  } else {
    await db.from("settings").insert({ key, ...payload });
  }
}

function isPaid(o: { status?: string }): boolean {
  return o?.status === "paid";
}

function computeParentStatus(rows: { status?: string }[]): string {
  if (rows.length === 0) return "open";
  const allPaid = rows.every(isPaid);
  const anyPaid = rows.some(isPaid);
  if (allPaid) return "paid";
  if (anyPaid) return "partial";
  return "open";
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

    let body: Record<string, unknown> = {};
    try { body = await req.json(); } catch { body = {}; }
    const action = String(body.action || "");
    const store_code = String(body.store_code || "moto");

    // ---------- Config ----------
    if (action === "getConfig") {
      const cfg = await getConfig(admin, store_code);
      return json({ ok: true, config: cfg });
    }

    if (action === "saveConfig") {
      await saveConfig(admin, store_code, (body.config as Record<string, unknown>) || {});
      return json({ ok: true });
    }

    if (action === "setProductMinStock") {
      const productId = num(body.product_id);
      if (!productId) return json({ error: "Produto inválido." }, 400);
      const min = body.min_stock === null || body.min_stock === undefined || body.min_stock === ""
        ? null
        : Math.max(0, Math.floor(num(body.min_stock)));
      const { error } = await admin
        .from("product_items")
        .update({ replenish_min_stock: min, updated_at: new Date().toISOString() })
        .eq("id", productId)
        .eq("store_code", store_code);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true });
    }

    // ---------- Reposição automática de estoque (somente produtos de ESTOQUE PRÓPRIO) ----------
    if (action === "getReplenishment") {
      const cfg = await getConfig(admin, store_code);
      const [products, links, suppliers] = await Promise.all([
        admin.from("product_items")
          .select("id, name, stock, replenish_min_stock, operation_model, currency, price, media")
          .eq("store_code", store_code)
          .eq("status", "active")
          .eq("operation_model", "own_stock")
          .order("name"),
        admin.from("product_suppliers")
          .select("*")
          .eq("store_code", store_code),
        admin.from("suppliers")
          .select("id, name, country, platform")
          .eq("store_code", store_code),
      ]);
      if (products.error) return json({ error: products.error.message }, 500);

      const supMap = new Map<number, Record<string, unknown>>();
      for (const s of suppliers.data || []) supMap.set(s.id as number, s);

      const primaryLinkByProduct = new Map<number, Record<string, unknown>>();
      const linksByProduct = new Map<number, Record<string, unknown>[]>();
      for (const l of links.data || []) {
        const pid = num(l.product_id);
        if (!linksByProduct.has(pid)) linksByProduct.set(pid, []);
        linksByProduct.get(pid)!.push(l);
        if ((l.is_primary as boolean) && !primaryLinkByProduct.has(pid)) primaryLinkByProduct.set(pid, l);
      }

      const defaultMin = num(cfg.default_min_stock) || 3;
      const rows = (products.data || []).map((p: any) => {
        const pid = num(p.id);
        const minStock = p.replenish_min_stock != null ? num(p.replenish_min_stock) : null;
        const effectiveMin = minStock != null ? minStock : defaultMin;
        const stock = num(p.stock);
        const primary = primaryLinkByProduct.get(pid);
        const linkList = linksByProduct.get(pid) || [];
        const needsOrder = effectiveMin > 0 && stock < effectiveMin;
        const suggestedQty = needsOrder
          ? Math.max(
              num(primary?.min_order_quantity) || 1,
              effectiveMin - stock
            )
          : 0;
        return {
          id: pid,
          name: String(p.name || ""),
          operation_model: String(p.operation_model || "own_stock"),
          stock,
          min_stock_set: minStock,
          effective_min_stock: effectiveMin,
          needs_order: needsOrder,
          suggested_quantity: suggestedQty,
          currency: String(p.currency || "BRL"),
          price: num(p.price),
          media: Array.isArray(p.media) && p.media.length ? p.media : [],
          supplier: primary ? { ...primary, supplier: supMap.get(num(primary.supplier_id)) || null } : null,
          supplier_count: linkList.length,
        };
      });

      const needsOrder = rows.filter((r: any) => r.needs_order);
      return json({ ok: true, config: cfg, products: rows, needs_order: needsOrder });
    }

    if (action === "createReplenishmentOrders") {
      const orders = Array.isArray(body.orders) ? body.orders : [];
      if (orders.length === 0) return json({ error: "Nenhuma ordem para criar." }, 400);
      const created: { id: number; order_number: string; supplier_name: string; items: number; total: number }[] = [];

      for (const o of orders) {
        const supplierId = num(o.supplier_id);
        const items = Array.isArray(o.items) ? o.items : [];
        if (!supplierId || items.length === 0) continue;

        const { data: supplier } = await admin
          .from("suppliers").select("id, name").eq("id", supplierId).eq("store_code", store_code).maybeSingle();
        if (!supplier) continue;

        const subtotal = items.reduce((s: number, it: any) => s + num(it.quantity) * num(it.unit_price), 0);
        const today = new Date().toISOString().slice(0, 10);
        const { data: header, error: hErr } = await admin
          .from("purchase_orders")
          .insert({
            supplier_id: supplierId,
            status: body.status ? String(body.status) : "rascunho",
            order_date: today,
            currency: String(body.currency || "BRL"),
            subtotal: round2(subtotal),
            total_amount: round2(subtotal),
            shipping_cost: 0,
            insurance_cost: 0,
            customs_cost: 0,
            other_costs: 0,
            notes: String(body.notes || "Gerada automaticamente pela reposição de estoque."),
            store_code,
          })
          .select("id")
          .single();
        if (hErr) return json({ error: hErr.message }, 500);

        const itemRows = items.map((it: any) => ({
          purchase_order_id: Number(header?.id),
          product_id: num(it.product_id) || null,
          product_name: String(it.product_name || ""),
          quantity: num(it.quantity) || 1,
          unit_price: num(it.unit_price) || 0,
          total_price: round2(num(it.quantity) * num(it.unit_price)),
          received_quantity: 0,
          notes: it.notes ? String(it.notes) : null,
          store_code,
        }));
        const { error: iErr } = await admin.from("purchase_order_items").insert(itemRows);
        if (iErr) return json({ error: iErr.message }, 500);

        created.push({
          id: Number(header?.id),
          order_number: `OC #${header?.id}`,
          supplier_name: String(supplier.name || ""),
          items: itemRows.length,
          total: round2(subtotal),
        });
      }

      return json({ ok: true, created });
    }

    // ---------- Cadastro em 1 clique a partir do item garimpado ----------
    if (action === "getProductCreation") {
      const { data: listings, error } = await admin
        .from("supplier_listings")
        .select("*")
        .eq("store_code", store_code)
        .order("created_at", { ascending: false });
      if (error) return json({ error: error.message }, 500);

      const supplierIds = [...new Set((listings || []).map((l) => num(l.supplier_id)))];
      const suppliersMap = new Map<number, Record<string, unknown>>();
      if (supplierIds.length) {
        const { data: sups } = await admin.from("suppliers").select("*").eq("store_code", store_code);
        for (const s of sups || []) suppliersMap.set(num(s.id), s);
      }

      const { data: cats } = await admin.from("product_categories").select("id, name").eq("store_code", store_code).order("sort_order");

      const unlinked = (listings || []).map((l) => ({
        ...l,
        supplier: suppliersMap.get(num(l.supplier_id)) || null,
      })).filter((l: any) => !l.product_id);

      return json({ ok: true, unlinked, categories: cats || [] });
    }

    if (action === "createProductFromListing") {
      const listingId = num(body.listing_id);
      if (!listingId) return json({ error: "Item inválido." }, 400);

      const { data: listing, error: lErr } = await admin
        .from("supplier_listings").select("*").eq("id", listingId).eq("store_code", store_code).maybeSingle();
      if (lErr) return json({ error: lErr.message }, 500);
      if (!listing) return json({ error: "Item garimpado não encontrado." }, 404);
      if (listing.product_id) return json({ error: "Este item já está vinculado a um produto." }, 409);

      const categoryId = body.category_id ? num(body.category_id) : null;
      const markup = body.markup_percentage ? num(body.markup_percentage) : 40;
      const cost = num(listing.price);
      const sellPrice = round2(cost * (1 + markup / 100));
      const currency = String(listing.currency || "BRL");
      const operationModel = String(body.operation_model || "dropshipping");

      const { data: product, error: pErr } = await admin
        .from("product_items")
        .insert({
          name: String(listing.product_name || ""),
          category_id: categoryId,
          status: "draft",
          description: String(listing.notes || ""),
          currency,
          price: sellPrice,
          stock: 0,
          operation_model: operationModel,
          discount_enabled: false,
          media: [],
          store_code,
        })
        .select("id")
        .single();
      if (pErr) return json({ error: pErr.message }, 500);

      await admin.from("product_suppliers").insert({
        product_id: Number(product?.id),
        supplier_id: num(listing.supplier_id),
        cost_price: cost,
        markup_percentage: markup,
        currency,
        supplier_sku: listing.sku ? String(listing.sku) : null,
        supplier_url: listing.url ? String(listing.url) : null,
        min_order_quantity: listing.min_order_qty ? num(listing.min_order_qty) : null,
        lead_time_days: listing.lead_time_days ? num(listing.lead_time_days) : null,
        is_primary: true,
        notes: String(listing.notes || ""),
        store_code,
      });

      await admin
        .from("supplier_listings")
        .update({ product_id: Number(product?.id), status: "vinculado", updated_at: new Date().toISOString() })
        .eq("id", listingId)
        .eq("store_code", store_code);

      return json({ ok: true, product_id: Number(product?.id), product_name: String(listing.product_name || "") });
    }

    // ---------- Sincronização de pagamentos: fornecedor <-> recebimentos ----------
    if (action === "getPaymentSync") {
      const cfg = await getConfig(admin, store_code);
      const [receivables, rInst, payables, pInst, accounts] = await Promise.all([
        admin.from("receivables").select("*").eq("store_code", store_code),
        admin.from("receivable_installments").select("*").eq("store_code", store_code),
        admin.from("payables").select("*").eq("store_code", store_code),
        admin.from("payable_installments").select("*").eq("store_code", store_code).order("due_date"),
        admin.from("finance_accounts").select("*").eq("store_code", store_code).eq("status", "active"),
      ]);
      for (const r of [receivables, rInst, payables, pInst, accounts]) {
        if (r.error) return json({ error: r.error.message }, 500);
      }

      const rMap = new Map<number, Record<string, unknown>>();
      for (const r of receivables.data || []) rMap.set(num(r.id), r);

      const received = (rInst.data || [])
        .filter((i: any) => i.status === "paid")
        .map((i: any) => ({
          id: num(i.id),
          amount: num(i.amount),
          paid_at: i.paid_at ? String(i.paid_at) : null,
          due_date: i.due_date ? String(i.due_date) : null,
          receivable_id: num(i.receivable_id),
          description: rMap.get(num(i.receivable_id))?.description ? String(rMap.get(num(i.receivable_id))?.description) : "Recebimento da loja",
        }))
        .sort((a: any, b: any) => (a.paid_at || "").localeCompare(b.paid_at || ""));

      const pMap = new Map<number, Record<string, unknown>>();
      for (const p of payables.data || []) pMap.set(num(p.id), p);

      const pending = (pInst.data || [])
        .filter((i: any) => i.status !== "paid")
        .map((i: any) => ({
          id: num(i.id),
          payable_id: num(i.payable_id),
          installment_number: num(i.installment_number),
          due_date: i.due_date ? String(i.due_date) : null,
          amount: num(i.amount),
          remaining: round2(num(i.amount) - num(i.paid_amount || 0)),
          description: pMap.get(num(i.payable_id))?.description ? String(pMap.get(num(i.payable_id))?.description) : "Conta a pagar",
          supplier_name: pMap.get(num(i.payable_id))?.supplier_name ? String(pMap.get(num(i.payable_id))?.supplier_name) : null,
        }))
        .sort((a: any, b: any) => (a.due_date || "9999").localeCompare(b.due_date || "9999"));

      const totalReceived = round2(received.reduce((s, i) => s + num(i.amount), 0));
      const allocationPercent = num(cfg.payment_allocation_percent) || 60;
      const allocatable = round2(totalReceived * allocationPercent / 100);
      const totalPending = round2(pending.reduce((s, i) => s + i.remaining, 0));
      const plan: { installment_id: number; amount: number; payable_id: number; description: string }[] = [];
      let budget = allocatable;
      for (const p of pending) {
        if (budget <= 0) break;
        const pay = Math.min(p.remaining, budget);
        plan.push({ installment_id: p.id, amount: round2(pay), payable_id: p.payable_id, description: p.description });
        budget = round2(budget - pay);
      }

      return json({
        ok: true,
        config: cfg,
        received,
        total_received: totalReceived,
        allocatable,
        allocation_percent: allocationPercent,
        pending,
        total_pending: totalPending,
        plan,
        accounts: accounts.data || [],
      });
    }

    if (action === "applyPaymentSync") {
      const payments = Array.isArray(body.payments) ? body.payments : [];
      if (payments.length === 0) return json({ error: "Nenhum pagamento selecionado." }, 400);
      const accountId = num(body.account_id);
      if (!accountId) return json({ error: "Selecione a conta bancária para pagar o fornecedor." }, 400);

      const done: { id: number; amount: number; description: string }[] = [];
      for (const raw of payments) {
        const instId = num(raw.installment_id);
        const amount = num(raw.amount);
        if (!instId || amount <= 0) continue;

        const { data: inst, error: instErr } = await admin
          .from("payable_installments").select("*").eq("id", instId).eq("store_code", store_code).maybeSingle();
        if (instErr || !inst) continue;
        if (inst.status === "paid") continue;

        const payableId = num(inst.payable_id);
        const { data: parent } = await admin
          .from("payables").select("*").eq("id", payableId).eq("store_code", store_code).maybeSingle();
        if (!parent) continue;

        const newPaid = round2(num(inst.paid_amount || 0) + amount);
        const finalPaid = Math.min(num(inst.amount), newPaid);
        const newStatus = finalPaid >= num(inst.amount) ? "paid" : "partial";

        await admin.from("payable_installments").update({
          paid_amount: round2(finalPaid),
          status: newStatus,
          paid_at: newStatus === "paid" ? new Date().toISOString() : inst.paid_at,
          account_id: accountId,
        }).eq("id", instId).eq("store_code", store_code);

        await admin.from("finance_transactions").insert({
          account_id: accountId,
          type: "out",
          category: "pagar",
          reference_type: "payable",
          reference_id: String(instId),
          description: `${String(parent.description || "Pagamento fornecedor")} - Parcela ${inst.installment_number}`,
          amount: round2(finalPaid - num(inst.paid_amount || 0)),
          date: new Date().toISOString(),
          store_code,
        });

        const { data: allInst } = await admin
          .from("payable_installments").select("status").eq("payable_id", payableId).eq("store_code", store_code);
        await admin.from("payables").update({
          status: computeParentStatus(allInst || []),
          updated_at: new Date().toISOString(),
        }).eq("id", payableId).eq("store_code", store_code);

        done.push({ id: instId, amount: round2(finalPaid - num(inst.paid_amount || 0)), description: String(parent.description || "") });
      }

      return json({ ok: true, paid: done });
    }

    return json({ error: "Ação inválida." }, 400);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Erro interno." }, 500);
  }
});
