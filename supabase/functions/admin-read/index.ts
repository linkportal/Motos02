import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.7";

const SUPABASE_URL = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
const SUPABASE_KEY =
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ||
  Deno.env.get("SUPABASE_ANON_KEY") ||
  "";
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") || "";

const TABLE_LIST = [
  "contacts",
  "admin_users",
  "product_items",
  "product_categories",
  "product_variants",
  "product_skus",
  "product_custom_fields",
  "product_custom_values",
  "product_suppliers",
  "product_channel_links",
  "product_cost_movements",
  "order_headers",
  "order_items",
  "carts",
  "cart_recovery",
  "coupons",
  "promotions",
  "fulfillment_processed",
  "crm_deals",
  "crm_pipeline_stages",
  "crm_tasks",
  "crm_interactions",
  "b2b_price_items",
  "referrals",
  "suppliers",
  "supplier_listings",
  "purchase_orders",
  "purchase_order_items",
  "import_orders",
  "import_order_items",
  "import_trackings",
  "competitors",
  "competitor_products",
  "competitor_price_history",
  "stock_valuation_layers",
  "cost_closings",
  "cost_revaluations",
  "finance_accounts",
  "finance_transactions",
  "payables",
  "payable_installments",
  "receivables",
  "receivable_installments",
  "payment_conditions",
  "tax_profiles",
  "marketing_posts",
  "blog_posts",
  "videos",
  "channel_sites",
  "channel_site_code_versions",
  "sync_history",
  "settings",
];

const ALLOWED_TABLES = new Set(TABLE_LIST);

// Edição inline de célula liberada em TODAS as tabelas do Banco de Dados.
// Continua bloqueado o que é controle do registro (id, datas, user_id) e a
// coluna precisa existir de verdade na tabela — a conferência é feita lendo o
// registro antes de gravar. Só administrador autenticado chega até aqui.
const PROTECTED_COLUMNS = new Set(["id", "created_at", "updated_at", "user_id"]);

const NUMERIC_COLUMN_HINT =
  /(^|_)(price|cost|total|subtotal|amount|value|stock|qty|quantity|count|weight|length|width|height|sort_order|position|discount|shipping|tax|rate|percent|year|number|qtd|estoque|preco)$/;

const REQUIRED_COLUMNS: Record<string, Set<string>> = {
  product_items: new Set(["name"]),
  product_categories: new Set(["name"]),
  suppliers: new Set(["name"]),
};

const SEARCHABLE = new Set([
  "product_items",
  "product_categories",
  "suppliers",
  "order_headers",
  "purchase_orders",
  "contacts",
]);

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

    // Atualiza apenas os campos de classificação do contato (plataforma / canal)
    if (action === "updateContactMeta") {
      const id = Number(body.id);
      if (!Number.isFinite(id) || id <= 0) {
        return json({ error: "ID inválido." }, 400);
      }

      const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (body.plataforma !== undefined) {
        const plataforma = String(body.plataforma || "").trim();
        if (!plataforma) return json({ error: "Informe a plataforma." }, 400);
        patch.plataforma = plataforma;
      }
      if (body.canal !== undefined) {
        patch.canal = String(body.canal || "").trim() || null;
      }

      if (Object.keys(patch).length <= 1) {
        return json({ error: "Nada para atualizar." }, 400);
      }

      const { data: updated, error: upErr } = await admin
        .from("contacts")
        .update(patch)
        .eq("id", id)
        .select("id, plataforma, canal")
        .maybeSingle();

      if (upErr) return json({ error: upErr.message }, 500);
      if (!updated) return json({ error: "Contato não encontrado." }, 404);

      return json({ ok: true, contact: updated });
    }

    // Edição inline de uma célula (qualquer tabela/coluna simples do Banco de Dados)
    if (action === "updateCell") {
      const tableName = String(body.table || "");
      if (!ALLOWED_TABLES.has(tableName)) {
        return json({ error: "Tabela não permitida." }, 400);
      }

      const column = String(body.column || "");
      if (!/^[a-z][a-z0-9_]{0,62}$/.test(column)) {
        return json({ error: "Coluna inválida." }, 400);
      }
      if (PROTECTED_COLUMNS.has(column)) {
        return json({ error: "Este campo é de controle do registro e não pode ser editado." }, 400);
      }

      const id = Number(body.id);
      if (!Number.isFinite(id) || id <= 0) {
        return json({ error: "ID inválido." }, 400);
      }

      // Lê o registro antes de gravar: garante que a coluna existe e permite
      // converter o valor para o tipo real da coluna.
      const { data: current, error: readErr } = await admin
        .from(tableName)
        .select("*")
        .eq("id", id)
        .maybeSingle();

      if (readErr) return json({ error: readErr.message }, 500);
      if (!current) return json({ error: "Registro não encontrado." }, 404);

      const currentRow = current as Record<string, unknown>;
      if (!Object.prototype.hasOwnProperty.call(currentRow, column)) {
        return json({ error: "Esta coluna não existe nesta tabela." }, 400);
      }

      const existing = currentRow[column];
      const raw = body.value;
      const text = raw === null || raw === undefined ? "" : String(raw).trim();

      let value: unknown;
      if (text === "") {
        value = null;
      } else if (typeof existing === "boolean") {
        value = ["true", "1", "sim", "yes", "ativo"].includes(text.toLowerCase());
      } else if (Array.isArray(existing) || (existing !== null && typeof existing === "object")) {
        try {
          value = JSON.parse(text);
        } catch {
          return json({ error: "Valor inválido para este campo." }, 400);
        }
      } else if (typeof existing === "number" || NUMERIC_COLUMN_HINT.test(column)) {
        const parsed = Number(text.replace(",", "."));
        if (!Number.isFinite(parsed)) {
          return json({ error: "Valor numérico inválido." }, 400);
        }
        value = parsed;
      } else {
        value = text;
      }

      if (REQUIRED_COLUMNS[tableName]?.has(column) && !value) {
        return json({ error: "Este campo não pode ficar vazio." }, 400);
      }

      const patch: Record<string, unknown> = { [column]: value };
      if (Object.prototype.hasOwnProperty.call(currentRow, "updated_at")) {
        patch.updated_at = new Date().toISOString();
      }

      const { data: updated, error: upErr } = await admin
        .from(tableName)
        .update(patch)
        .eq("id", id)
        .select("*")
        .maybeSingle();

      if (upErr) return json({ error: upErr.message }, 500);
      if (!updated) return json({ error: "Registro não encontrado." }, 404);

      return json({ ok: true, row: updated });
    }

    // Contagem oficial de várias tabelas numa única chamada
    if (action === "counts") {
      const requested = Array.isArray(body.tables)
        ? (body.tables as unknown[]).map((t) => String(t)).filter((t) => ALLOWED_TABLES.has(t))
        : [];

      const counts: Record<string, number> = {};
      const BATCH = 8;
      for (let i = 0; i < requested.length; i += BATCH) {
        const slice = requested.slice(i, i + BATCH);
        const results = await Promise.all(
          slice.map(async (tableName) => {
            const { count, error } = await admin
              .from(tableName)
              .select("*", { count: "exact", head: true });
            return [tableName, error ? 0 : count ?? 0] as [string, number];
          })
        );
        results.forEach(([tableName, count]) => {
          counts[tableName] = count;
        });
      }

      return json({ counts });
    }

    const table = String(body.table || "");
    if (!ALLOWED_TABLES.has(table)) {
      return json({ error: "Tabela não permitida." }, 400);
    }

    // Devolve a tabela inteira numa única resposta, paginando aqui dentro.
    // Evita qualquer corte por limite de linhas na requisição do navegador.
    if (action === "listAll") {
      const rawOrder = body.orderColumn;
      const orderColumn = rawOrder === null || rawOrder === "" ? "" : String(rawOrder || "id");
      const ascending = body.orderAscending !== false;
      const maxRows = Number(body.maxRows) > 0 ? Math.min(Number(body.maxRows), 30000) : 30000;
      const CHUNK = 500;
      const all: Record<string, unknown>[] = [];
      const seen = new Set<string>();
      let from = 0;

      for (let step = 0; step < 80; step += 1) {
        let stepQuery = admin.from(table).select("*").range(from, from + CHUNK - 1);
        if (orderColumn) {
          stepQuery = stepQuery.order(orderColumn, { ascending });
        }

        const filtersAll = body.filters && typeof body.filters === "object"
          ? body.filters as Record<string, unknown>
          : {};
        for (const [col, val] of Object.entries(filtersAll)) {
          if (val !== undefined && val !== null && val !== "") {
            stepQuery = stepQuery.eq(col, val as string | number | boolean);
          }
        }

        const { data: batchData, error: batchErr } = await stepQuery;
        if (batchErr) {
          if (step === 0 && orderColumn && /column|order/i.test(batchErr.message)) {
            const { data: retryData, error: retryErr } = await admin
              .from(table)
              .select("*")
              .range(0, CHUNK - 1);
            if (retryErr) return json({ error: retryErr.message }, 500);
            return json({ rows: retryData || [], count: (retryData || []).length, ordered: false });
          }
          return json({ error: batchErr.message }, 500);
        }

        const batch = (batchData || []) as Record<string, unknown>[];
        if (batch.length === 0) break;

        let added = 0;
        for (const row of batch) {
          const rawId = row.id;
          const key = rawId !== undefined && rawId !== null
            ? String(rawId)
            : JSON.stringify(row);
          if (!seen.has(key)) {
            seen.add(key);
            all.push(row);
            added += 1;
          }
        }
        if (added === 0) break;
        if (all.length >= maxRows) break;
        from += batch.length;
      }

      return json({
        rows: all.slice(0, maxRows),
        count: all.length,
        truncated: all.length >= maxRows,
      });
    }

    const headOnly = body.headOnly === true;
    const wantCount = body.count === true || headOnly;

    let query = headOnly
      ? admin.from(table).select("*", { count: "exact", head: true })
      : admin.from(table).select("*");

    const filters = body.filters && typeof body.filters === "object"
      ? body.filters as Record<string, unknown>
      : {};
    for (const [col, val] of Object.entries(filters)) {
      if (val !== undefined && val !== null && val !== "") {
        query = query.eq(col, val as string | number | boolean);
      }
    }

    const search = body.search && typeof body.search === "object"
      ? body.search as { column?: string; value?: string }
      : null;
    if (search && search.column && search.value && SEARCHABLE.has(table)) {
      query = query.ilike(search.column, `%${search.value}%`);
    }

    if (body.orderColumn) {
      query = query.order(String(body.orderColumn), {
        ascending: body.orderAscending !== false,
      });
    }

    if (body.range && typeof body.range === "object") {
      const r = body.range as { from?: number; to?: number };
      const from = Number(r.from) || 0;
      const to = Number(r.to) ?? from;
      query = query.range(from, to);
    } else if (!headOnly && body.limit) {
      query = query.limit(Number(body.limit));
    }

    const { data, error, count } = await query;
    if (error) {
      return json({ error: error.message }, 500);
    }

    return json({ rows: data || [], count: count ?? (data || []).length });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Erro interno." }, 500);
  }
});
