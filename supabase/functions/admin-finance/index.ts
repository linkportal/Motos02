import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.7";

const SUPABASE_URL = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") || "";
const SUPABASE_KEY =
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ||
  SUPABASE_ANON_KEY ||
  "";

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
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace("Bearer ", "").trim();
    if (!token) return json({ error: "Não autorizado." }, 401);

    const admin = createClient(SUPABASE_URL, SUPABASE_KEY, {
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

    // ===================== LIST =====================
    if (action === "list") {
      const [accounts, conditions, receivables, rInstallments, payables, pInstallments, transactions] =
        await Promise.all([
          admin.from("finance_accounts").select("*").eq("store_code", store_code).order("id"),
          admin.from("payment_conditions").select("*").eq("store_code", store_code).order("id"),
          admin.from("receivables").select("*").eq("store_code", store_code).order("id", { ascending: false }),
          admin.from("receivable_installments").select("*").eq("store_code", store_code).order("installment_number"),
          admin.from("payables").select("*").eq("store_code", store_code).order("id", { ascending: false }),
          admin.from("payable_installments").select("*").eq("store_code", store_code).order("installment_number"),
          admin.from("finance_transactions").select("*").eq("store_code", store_code).order("date", { ascending: false }),
        ]);
      for (const r of [accounts, conditions, receivables, rInstallments, payables, pInstallments, transactions]) {
        if (r.error) return json({ error: r.error.message }, 500);
      }
      return json({
        accounts: accounts.data || [],
        conditions: conditions.data || [],
        receivables: receivables.data || [],
        receivableInstallments: rInstallments.data || [],
        payables: payables.data || [],
        payableInstallments: pInstallments.data || [],
        transactions: transactions.data || [],
      });
    }

    // ===================== ACCOUNTS =====================
    if (action === "createAccount") {
      const { error } = await admin.from("finance_accounts").insert({
        name: String(body.name || "").trim(),
        bank_name: body.bank_name ? String(body.bank_name).trim() : null,
        account_type: String(body.account_type || "corrente"),
        account_number: body.account_number ? String(body.account_number).trim() : null,
        opening_balance: num(body.opening_balance),
        currency: String(body.currency || "BRL"),
        is_default: !!body.is_default,
        status: "active",
        store_code,
      });
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true });
    }

    if (action === "updateAccount") {
      const id = num(body.id);
      if (!id) return json({ error: "id inválido." }, 400);
      const patch: Record<string, unknown> = {
        name: String(body.name || "").trim(),
        bank_name: body.bank_name ? String(body.bank_name).trim() : null,
        account_type: String(body.account_type || "corrente"),
        account_number: body.account_number ? String(body.account_number).trim() : null,
        currency: String(body.currency || "BRL"),
        updated_at: new Date().toISOString(),
      };
      if (body.opening_balance !== undefined) patch.opening_balance = num(body.opening_balance);
      if (body.status !== undefined) patch.status = String(body.status);
      const { error } = await admin.from("finance_accounts").update(patch).eq("id", id).eq("store_code", store_code);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true });
    }

    if (action === "deleteAccount") {
      const id = num(body.id);
      if (!id) return json({ error: "id inválido." }, 400);
      const { error } = await admin.from("finance_accounts").delete().eq("id", id).eq("store_code", store_code);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true });
    }

    // ===================== CONDITIONS =====================
    if (action === "createCondition") {
      const { error } = await admin.from("payment_conditions").insert({
        name: String(body.name || "").trim(),
        installments: Math.max(1, Math.floor(num(body.installments) || 1)),
        interest_rate: num(body.interest_rate),
        description: body.description ? String(body.description).trim() : null,
        is_default: !!body.is_default,
        status: "active",
        store_code,
      });
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true });
    }

    if (action === "updateCondition") {
      const id = num(body.id);
      if (!id) return json({ error: "id inválido." }, 400);
      const patch: Record<string, unknown> = {
        name: String(body.name || "").trim(),
        installments: Math.max(1, Math.floor(num(body.installments) || 1)),
        interest_rate: num(body.interest_rate),
        description: body.description ? String(body.description).trim() : null,
        updated_at: new Date().toISOString(),
      };
      if (body.status !== undefined) patch.status = String(body.status);
      const { error } = await admin.from("payment_conditions").update(patch).eq("id", id).eq("store_code", store_code);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true });
    }

    if (action === "deleteCondition") {
      const id = num(body.id);
      if (!id) return json({ error: "id inválido." }, 400);
      const { error } = await admin.from("payment_conditions").delete().eq("id", id).eq("store_code", store_code);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true });
    }

    // ===================== CREATE RECEIVABLE =====================
    if (action === "createReceivable") {
      const total = num(body.total_amount);
      const conditionId = num(body.payment_condition_id);
      const firstDate = String(body.first_due_date || new Date().toISOString().slice(0, 10));

      const { data: cond, error: condErr } = await admin
        .from("payment_conditions").select("*").eq("id", conditionId).eq("store_code", store_code).maybeSingle();
      if (condErr) return json({ error: condErr.message }, 500);
      if (!cond) return json({ error: "Condição de pagamento inválida." }, 400);
      const count = Math.max(1, Math.floor(num(cond.installments) || 1));

      const { data: header, error: headErr } = await admin
        .from("receivables")
        .insert({
          description: String(body.description || "").trim(),
          customer_name: body.customer_name ? String(body.customer_name).trim() : null,
          customer_email: body.customer_email ? String(body.customer_email).trim() : null,
          total_amount: total,
          payment_condition_id: conditionId,
          account_id: body.account_id ? num(body.account_id) : null,
          first_due_date: firstDate,
          status: "open",
          notes: body.notes ? String(body.notes).trim() : null,
          source_type: body.source_type ? String(body.source_type) : null,
          source_id: body.source_id ? String(body.source_id) : null,
          store_code,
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
        store_code,
      }));
      const { error: instErr } = await admin.from("receivable_installments").insert(rows);
      if (instErr) return json({ error: instErr.message }, 500);

      return json({ ok: true, id: Number(header?.id) });
    }

    // ===================== CREATE PAYABLE =====================
    if (action === "createPayable") {
      const total = num(body.total_amount);
      const conditionId = num(body.payment_condition_id);
      const firstDate = String(body.first_due_date || new Date().toISOString().slice(0, 10));

      const { data: cond, error: condErr } = await admin
        .from("payment_conditions").select("*").eq("id", conditionId).eq("store_code", store_code).maybeSingle();
      if (condErr) return json({ error: condErr.message }, 500);
      if (!cond) return json({ error: "Condição de pagamento inválida." }, 400);
      const count = Math.max(1, Math.floor(num(cond.installments) || 1));

      const { data: header, error: headErr } = await admin
        .from("payables")
        .insert({
          description: String(body.description || "").trim(),
          supplier_name: body.supplier_name ? String(body.supplier_name).trim() : null,
          total_amount: total,
          payment_condition_id: conditionId,
          account_id: body.account_id ? num(body.account_id) : null,
          first_due_date: firstDate,
          status: "open",
          notes: body.notes ? String(body.notes).trim() : null,
          source_type: body.source_type ? String(body.source_type) : null,
          source_id: body.source_id ? String(body.source_id) : null,
          store_code,
        })
        .select("id")
        .single();
      if (headErr) return json({ error: headErr.message }, 500);

      const amounts = splitInstallments(total, count);
      const rows = amounts.map((amount, i) => ({
        payable_id: Number(header?.id),
        installment_number: i + 1,
        due_date: addMonths(firstDate, i),
        amount,
        status: "pending",
        store_code,
      }));
      const { error: instErr } = await admin.from("payable_installments").insert(rows);
      if (instErr) return json({ error: instErr.message }, 500);

      return json({ ok: true, id: Number(header?.id) });
    }

    // ===================== UPDATE RECEIVABLE / PAYABLE =====================
    if (action === "updateReceivable" || action === "updatePayable") {
      const table = action === "updateReceivable" ? "receivables" : "payables";
      const instTable = action === "updateReceivable" ? "receivable_installments" : "payable_installments";
      const parentFk = action === "updateReceivable" ? "receivable_id" : "payable_id";
      const id = num(body.id);
      if (!id) return json({ error: "id inválido." }, 400);

      const { data: existing, error: exErr } = await admin.from(table).select("*").eq("id", id).eq("store_code", store_code).maybeSingle();
      if (exErr) return json({ error: exErr.message }, 500);
      if (!existing) return json({ error: "Registro não encontrado." }, 404);

      const conditionId = body.payment_condition_id !== undefined ? num(body.payment_condition_id) : num(existing.payment_condition_id);
      const total = body.total_amount !== undefined ? num(body.total_amount) : num(existing.total_amount);
      const firstDate = body.first_due_date ? String(body.first_due_date) : String(existing.first_due_date || new Date().toISOString().slice(0, 10));

      const { data: cond, error: condErr } = await admin
        .from("payment_conditions").select("*").eq("id", conditionId).eq("store_code", store_code).maybeSingle();
      if (condErr) return json({ error: condErr.message }, 500);
      if (!cond) return json({ error: "Condição de pagamento inválida." }, 400);
      const count = Math.max(1, Math.floor(num(cond.installments) || 1));

      const { data: existingInst, error: instErr0 } = await admin.from(instTable).select("*").eq(parentFk, id).eq("store_code", store_code);
      if (instErr0) return json({ error: instErr0.message }, 500);

      const hasPaid = (existingInst as { status?: string }[]).some(isPaid);
      if (hasPaid && (num(existing.total_amount) !== total || num(existing.payment_condition_id) !== conditionId)) {
        return json({ error: "Não é possível alterar valor ou condição após pagamentos realizados." }, 400);
      }

      const patch: Record<string, unknown> = {
        total_amount: total,
        payment_condition_id: conditionId,
        account_id: body.account_id !== undefined ? (body.account_id ? num(body.account_id) : null) : existing.account_id,
        first_due_date: firstDate,
        status: computeParentStatus(existingInst as { status?: string }[]),
        updated_at: new Date().toISOString(),
      };
      if (action === "updateReceivable") {
        patch.description = String(body.description ?? existing.description ?? "").trim();
        patch.customer_name = body.customer_name !== undefined ? (body.customer_name ? String(body.customer_name).trim() : null) : existing.customer_name;
        patch.customer_email = body.customer_email !== undefined ? (body.customer_email ? String(body.customer_email).trim() : null) : existing.customer_email;
        patch.notes = body.notes !== undefined ? (body.notes ? String(body.notes).trim() : null) : existing.notes;
      } else {
        patch.description = String(body.description ?? existing.description ?? "").trim();
        patch.supplier_name = body.supplier_name !== undefined ? (body.supplier_name ? String(body.supplier_name).trim() : null) : existing.supplier_name;
        patch.notes = body.notes !== undefined ? (body.notes ? String(body.notes).trim() : null) : existing.notes;
      }

      const { error: upErr } = await admin.from(table).update(patch).eq("id", id).eq("store_code", store_code);
      if (upErr) return json({ error: upErr.message }, 500);

      const { error: delErr } = await admin.from(instTable).delete().eq(parentFk, id).eq("store_code", store_code);
      if (delErr) return json({ error: delErr.message }, 500);

      const amounts = splitInstallments(total, count);
      const rows = amounts.map((amount, i) => ({
        [parentFk]: id,
        installment_number: i + 1,
        due_date: addMonths(firstDate, i),
        amount,
        status: "pending",
        store_code,
      }));
      const { error: reInsErr } = await admin.from(instTable).insert(rows);
      if (reInsErr) return json({ error: reInsErr.message }, 500);

      return json({ ok: true });
    }

    // ===================== DELETE =====================
    if (action === "deleteReceivable" || action === "deletePayable") {
      const table = action === "deleteReceivable" ? "receivables" : "payables";
      const instTable = action === "deleteReceivable" ? "receivable_installments" : "payable_installments";
      const parentFk = action === "deleteReceivable" ? "receivable_id" : "payable_id";
      const refType = action === "deleteReceivable" ? "receivable" : "payable";
      const id = num(body.id);
      if (!id) return json({ error: "id inválido." }, 400);

      const { error: tErr } = await admin.from("finance_transactions").delete().eq("reference_type", refType).eq("reference_id", String(id)).eq("store_code", store_code);
      if (tErr) return json({ error: tErr.message }, 500);
      const { error: iErr } = await admin.from(instTable).delete().eq(parentFk, id).eq("store_code", store_code);
      if (iErr) return json({ error: iErr.message }, 500);
      const { error: dErr } = await admin.from(table).delete().eq("id", id).eq("store_code", store_code);
      if (dErr) return json({ error: dErr.message }, 500);
      return json({ ok: true });
    }

    // ===================== PAY / UNDO INSTALLMENT =====================
    if (action === "payInstallment" || action === "undoInstallment") {
      const kind = String(body.kind || "receivable");
      const instId = num(body.instId);
      const accountId = num(body.account_id);
      if (!instId) return json({ error: "parcela inválida." }, 400);

      const instTable = kind === "receivable" ? "receivable_installments" : "payable_installments";
      const parentTable = kind === "receivable" ? "receivables" : "payables";
      const parentFk = kind === "receivable" ? "receivable_id" : "payable_id";
      const refType = kind === "receivable" ? "receivable" : "payable";

      const { data: inst, error: instErr } = await admin.from(instTable).select("*").eq("id", instId).eq("store_code", store_code).maybeSingle();
      if (instErr) return json({ error: instErr.message }, 500);
      if (!inst) return json({ error: "Parcela não encontrada." }, 404);

      const parentId = num(inst[parentFk]);
      const { data: parent, error: parentErr } = await admin.from(parentTable).select("*").eq("id", parentId).eq("store_code", store_code).maybeSingle();
      if (parentErr) return json({ error: parentErr.message }, 500);
      if (!parent) return json({ error: "Título não encontrado." }, 404);

      const { data: allInst, error: allErr } = await admin.from(instTable).select("*").eq(parentFk, parentId).eq("store_code", store_code);
      if (allErr) return json({ error: allErr.message }, 500);
      const totalCount = allInst.length;

      if (action === "payInstallment") {
        if (!accountId) return json({ error: "Selecione a conta para receber/pagar." }, 400);
        const type = kind === "receivable" ? "in" : "out";
        const { error: upErr } = await admin.from(instTable).update({
          paid_amount: num(inst.amount),
          status: "paid",
          paid_at: new Date().toISOString(),
          account_id: accountId,
        }).eq("id", instId).eq("store_code", store_code);
        if (upErr) return json({ error: upErr.message }, 500);

        await admin.from("finance_transactions").insert({
          account_id: accountId,
          type,
          category: kind === "receivable" ? "receber" : "pagar",
          reference_type: refType,
          reference_id: String(instId),
          description: `${String(parent.description || "Título")} - Parcela ${inst.installment_number}/${totalCount}`,
          amount: num(inst.amount),
          date: new Date().toISOString(),
          store_code,
        });
      } else {
        const { error: upErr } = await admin.from(instTable).update({
          paid_amount: 0,
          status: "pending",
          paid_at: null,
          account_id: null,
        }).eq("id", instId).eq("store_code", store_code);
        if (upErr) return json({ error: upErr.message }, 500);

        await admin.from("finance_transactions").delete().eq("reference_type", refType).eq("reference_id", String(instId)).eq("store_code", store_code);
      }

      await admin.from(parentTable).update({
        status: computeParentStatus(allInst as { status?: string }[]),
        updated_at: new Date().toISOString(),
      }).eq("id", parentId).eq("store_code", store_code);

      return json({ ok: true });
    }

    // ===================== MANUAL TRANSACTION =====================
    if (action === "manualTransaction") {
      const accountId = num(body.account_id);
      const type = String(body.type || "in");
      const amount = num(body.amount);
      if (!accountId || amount <= 0) return json({ error: "Dados inválidos." }, 400);
      const { error } = await admin.from("finance_transactions").insert({
        account_id: accountId,
        type,
        category: String(body.category || "manual"),
        reference_type: null,
        reference_id: null,
        description: String(body.description || (type === "in" ? "Entrada manual" : "Saída manual")),
        amount,
        date: new Date().toISOString(),
        store_code,
      });
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true });
    }

    return json({ error: "Ação inválida." }, 400);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Erro interno." }, 500);
  }
});
