import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.7";

const SUPABASE_URL = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || Deno.env.get("SUPABASE_ANON_KEY") || "";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}

function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function addMonths(dateStr: string, months: number): string {
  const d = new Date(dateStr + "T00:00:00");
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
}

function splitInstallments(total: number, n: number): number[] {
  const count = Math.max(1, Math.floor(n));
  const base = round2(total / count);
  const out: number[] = [];
  let acc = 0;
  for (let i = 0; i < count; i++) {
    const v = i === count - 1 ? round2(total - acc) : base;
    out.push(v);
    acc += v;
  }
  return out;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const token = (req.headers.get("Authorization") || "").replace("Bearer ", "").trim();
    if (!token) return json({ error: "Não autorizado." }, 401);

    const client = createClient(SUPABASE_URL, SERVICE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: userData, error: userErr } = await client.auth.getUser(token);
    if (userErr || !userData?.user) return json({ error: "Não autorizado." }, 401);
    const uid = userData.user.id;

    let body: Record<string, unknown> = {};
    try { body = await req.json(); } catch { body = {}; }
    const action = String(body.action || "listConditions");

    // Lista condições de pagamento ativas (oferecidas no checkout)
    if (action === "listConditions") {
      const { data, error } = await client
        .from("payment_conditions")
        .select("id, name, installments, interest_rate, description, is_default")
        .eq("status", "active")
        .order("id");
      if (error) return json({ error: error.message }, 500);
      return json({ conditions: data || [] });
    }

    // Gera a conta a receber (com parcelas) a partir de um pedido parcelado
    if (action === "createReceivable") {
      const orderId = num(body.order_id);
      const conditionId = num(body.payment_condition_id);
      if (!orderId) return json({ error: "Pedido inválido." }, 400);

      const { data: order, error: orderErr } = await client
        .from("order_headers").select("*").eq("id", orderId).maybeSingle();
      if (orderErr) return json({ error: orderErr.message }, 500);
      if (!order) return json({ error: "Pedido não encontrado." }, 404);
      if (String(order.customer_id || "") !== String(uid)) {
        return json({ error: "Este pedido não pertence a você." }, 403);
      }

      // Evita duplicar a receita de um mesmo pedido
      const { data: existing } = await client
        .from("receivables")
        .select("id")
        .eq("source_type", "order")
        .eq("source_id", String(orderId))
        .limit(1);
      if ((existing || []).length > 0) {
        return json({ error: "Este pedido já possui parcelas a receber." }, 409);
      }

      if (!conditionId) return json({ error: "Selecione a condição de parcelamento." }, 400);
      const { data: cond, error: condErr } = await client
        .from("payment_conditions").select("*").eq("id", conditionId).eq("status", "active").maybeSingle();
      if (condErr) return json({ error: condErr.message }, 500);
      if (!cond) return json({ error: "Condição de parcelamento inválida." }, 400);

      const count = Math.max(1, Math.floor(num(cond.installments) || 1));
      const total = round2(
        num(order.subtotal_items) + num(order.shipping_total) + num(order.tax_total) - num(order.discount_price)
      );
      if (total <= 0) return json({ error: "Valor do pedido inválido." }, 400);

      const recipient = (order.recipient && typeof order.recipient === "object" ? order.recipient : {}) as Record<string, unknown>;
      const firstDate = new Date().toISOString().slice(0, 10);

      const { data: header, error: headErr } = await client
        .from("receivables")
        .insert({
          description: `Venda parcelada - Pedido #${String(orderId).padStart(6, "0")}`,
          customer_name: recipient.name ? String(recipient.name) : null,
          customer_email: recipient.email ? String(recipient.email) : null,
          total_amount: total,
          payment_condition_id: conditionId,
          account_id: null,
          first_due_date: firstDate,
          status: "open",
          notes: `Gerado automaticamente no pedido #${String(orderId).padStart(6, "0")}.`,
          source_type: "order",
          source_id: String(orderId),
        })
        .select("id")
        .single();
      if (headErr) return json({ error: headErr.message }, 500);

      const amounts = splitInstallments(total, count);
      const rows = amounts.map((amount, i) => ({
        receivable_id: Number(header?.id),
        installment_number: i + 1,
        due_date: addMonths(firstDate, i),
        amount,
        status: "pending",
      }));
      const { error: instErr } = await client.from("receivable_installments").insert(rows);
      if (instErr) return json({ error: instErr.message }, 500);

      return json({ ok: true, id: Number(header?.id) });
    }

    return json({ error: "Ação inválida." }, 400);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Erro interno." }, 500);
  }
});
