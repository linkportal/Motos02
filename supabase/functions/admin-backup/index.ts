import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.7";

const SUPABASE_URL = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
const SERVICE_KEY =
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ||
  Deno.env.get("SUPABASE_ANON_KEY") ||
  "";
const ANON_KEY =
  Deno.env.get("SUPABASE_ANON_KEY") ||
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ||
  "";

const TABLES = [
  "product_categories",
  "product_items",
  "product_variants",
  "product_skus",
  "product_custom_fields",
  "product_custom_values",
  "product_suppliers",
  "suppliers",
  "supplier_listings",
  "tax_profiles",
  "purchase_orders",
  "purchase_order_items",
  "import_orders",
  "import_order_items",
  "import_trackings",
  "channel_sites",
  "channel_site_code_versions",
  "sync_history",
  "marketing_posts",
  "referrals",
  "coupons",
  "promotions",
  "blog_posts",
  "videos",
  "crm_pipeline_stages",
  "contacts",
  "crm_deals",
  "crm_tasks",
  "crm_interactions",
  "finance_accounts",
  "payment_conditions",
  "receivables",
  "receivable_installments",
  "payables",
  "payable_installments",
  "finance_transactions",
  "order_headers",
  "order_items",
  "carts",
  "cart_recovery",
  "product_cost_movements",
  "stock_valuation_layers",
  "cost_closings",
  "cost_revaluations",
  "fulfillment_processed",
  "settings",
];

const PAGE_SIZE = 1000;
const CHUNK = 200;
const CONCURRENCY = 5;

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

async function readBody(req: Request): Promise<Record<string, unknown>> {
  try {
    const parsed = await req.json();
    return (parsed as Record<string, unknown>) || {};
  } catch {
    return {};
  }
}

/** Roda tarefas com limite de concorrência para nao estourar o banco. */
async function runLimited<T, R>(
  items: T[],
  limit: number,
  task: (item: T) => Promise<R>,
): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let cursor = 0;
  const size = Math.min(limit, items.length || 1);
  const workers = new Array(size).fill(null).map(async () => {
    while (true) {
      const index = cursor;
      cursor += 1;
      if (index >= items.length) return;
      out[index] = await task(items[index]);
    }
  });
  await Promise.all(workers);
  return out;
}

type TableResult = { rows: Record<string, unknown>[]; error?: string };

interface AdminClientLike {
  from: (table: string) => {
    select: (columns?: string, options?: Record<string, unknown>) => {
      range: (from: number, to: number) => Promise<{ data: unknown; error: { message: string; code?: string } | null }>;
      eq: (col: string, val: unknown) => {
        maybeSingle: () => Promise<{ data: unknown; error: unknown }>;
      };
      limit: (n: number) => Promise<{ data: unknown[]; error: unknown }>;
    };
  };
}

/** Le uma tabela inteira paginando. Nunca esconde erro: devolve o motivo. */
async function readTable(admin: AdminClientLike, table: string): Promise<TableResult> {
  const rows: Record<string, unknown>[] = [];
  let from = 0;
  let attempt = 0;

  while (true) {
    const { data, error } = await admin
      .from(table)
      .select("*")
      .range(from, from + PAGE_SIZE - 1);

    if (error) {
      if (attempt < 1) {
        attempt += 1;
        await new Promise((r) => setTimeout(r, 400));
        continue;
      }
      return {
        rows,
        error: "[" + table + "] " + error.message + (error.code ? " (" + error.code + ")" : ""),
      };
    }

    attempt = 0;
    const list = (data || []) as Record<string, unknown>[];
    if (list.length === 0) break;
    rows.push(...list);
    if (list.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }

  return { rows };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ error: "Metodo nao permitido." }, 405);
  }

  try {
    if (!SUPABASE_URL || !SERVICE_KEY) {
      return json(
        { error: "Funcao sem acesso ao banco: chaves do Backend nao configuradas." },
        500,
      );
    }

    const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const authClient = createClient(SUPABASE_URL, ANON_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const token = (req.headers.get("Authorization") || "").replace("Bearer ", "").trim();
    if (!token) return json({ error: "Sessao nao encontrada. Faca login novamente." }, 401);

    const { data: userData, error: userErr } = await authClient.auth.getUser(token);
    if (userErr || !userData?.user) {
      return json(
        { error: "Sessao invalida para o backup: " + (userErr?.message || "usuario nao identificado") },
        401,
      );
    }

    const { data: profile } = await admin
      .from("contacts")
      .select("role")
      .eq("user_id", userData.user.id)
      .maybeSingle();

    if ((profile as { role?: string } | null)?.role !== "admin") {
      return json({ error: "Acesso restrito a administradores." }, 403);
    }

    const body = await readBody(req);
    const action = String(body.action || "export");

    // ---- Diagnostico ----
    if (action === "diagnose") {
      const results = await runLimited(TABLES, CONCURRENCY, async (table) => {
        const { count, error } = await admin
          .from(table)
          .select("*", { count: "exact", head: true });
        return {
          table,
          count: (count as number | null) ?? 0,
          error: error ? (error as { message: string }).message : undefined,
        };
      });
      const failed = results.filter((r) => r.error);
      return json({
        ok: true,
        tables: results,
        failed: failed.length,
        total: results.reduce((s, r) => s + (r.error ? 0 : r.count), 0),
      });
    }

    // ---- Exportacao ----
    if (action === "export") {
      const results = await runLimited(TABLES, CONCURRENCY, (table) =>
        readTable(admin as unknown as AdminClientLike, table)
      );

      const tables: Record<string, unknown[]> = {};
      const summary: Record<string, number> = {};
      const errors: Record<string, string> = {};
      let totalRows = 0;
      let readableTables = 0;

      TABLES.forEach((table, i) => {
        const result = results[i];
        tables[table] = result.rows;
        summary[table] = result.rows.length;
        totalRows += result.rows.length;
        if (result.error) {
          errors[table] = result.error;
        } else {
          readableTables += 1;
        }
      });

      // Se nada pode ser lido, NAO devolvemos um backup vazio como sucesso.
      if (readableTables === 0) {
        const first = Object.values(errors)[0] || "erro desconhecido";
        return json(
          { error: "Nao foi possivel ler nenhuma tabela do banco. Detalhe: " + first },
          500,
        );
      }

      return json({
        ok: true,
        payload: {
          app: "readdy-backup",
          version: 1,
          created_at: new Date().toISOString(),
          tables,
        },
        summary,
        errors,
        total_rows: totalRows,
        readable_tables: readableTables,
        total_tables: TABLES.length,
      });
    }

    // ---- Restauracao ----
    if (action === "import") {
      const payload = body.payload as
        | { tables?: Record<string, Record<string, unknown>[]> }
        | undefined;
      if (!payload || typeof payload !== "object" || !payload.tables) {
        return json({ error: "Arquivo de backup invalido." }, 400);
      }

      const results: Record<string, { inserted: number; error?: string }> = {};

      for (const table of TABLES) {
        const rows = payload.tables[table];
        if (!rows) continue;
        if (!Array.isArray(rows) || rows.length === 0) {
          results[table] = { inserted: 0 };
          continue;
        }
        let ok = 0;
        let firstError: string | undefined;
        for (let i = 0; i < rows.length; i += CHUNK) {
          const chunk = rows.slice(i, i + CHUNK);
          const { error } = await admin.from(table).upsert(chunk, {
            onConflict: "id",
            ignoreDuplicates: false,
          });
          if (error) {
            // Tabelas cuja chave nao e "id" (ex.: settings) precisam de retry sem alvo.
            const retry = await admin.from(table).upsert(chunk);
            if (retry.error) {
              firstError = firstError || retry.error.message;
            } else {
              ok += chunk.length;
            }
          } else {
            ok += chunk.length;
          }
        }
        results[table] = { inserted: ok, ...(firstError ? { error: firstError } : {}) };
      }

      for (const table of Object.keys(payload.tables)) {
        if (!TABLES.includes(table)) {
          results[table] = { inserted: 0, error: "Tabela nao permitida no restore." };
        }
      }

      return json({ ok: true, results });
    }

    return json({ error: "Acao desconhecida." }, 400);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Erro interno." }, 500);
  }
});
