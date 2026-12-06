import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.7";
import postgres from "https://deno.land/x/postgresjs/mod.js";

const SUPABASE_URL = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
const SUPABASE_KEY =
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ||
  Deno.env.get("SUPABASE_ANON_KEY") ||
  "";
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") || "";
const DB_URL =
  Deno.env.get("SUPABASE_DB_URL") ||
  Deno.env.get("POSTGRES_URL") ||
  Deno.env.get("DATABASE_URL") ||
  "";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
};

const MAX_ROWS = 1000;

const FORBIDDEN = /\b(drop\s+database|alter\s+system|create\s+role|alter\s+role|drop\s+role|set\s+role|copy\s+[\s\S]*?\bprogram\b|pg_read_file|pg_write_file|pg_ls_dir|pg_terminate_backend|pg_cancel_backend|lo_import|lo_export|dblink)\b/i;

const READ_ONLY = /^\s*(select|with|explain|show|values|table)\b/i;

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

/** Divide o texto em comandos, respeitando aspas, comentários e blocos $$. */
function splitStatements(input: string): string[] {
  const out: string[] = [];
  let current = "";
  let i = 0;
  let mode: "normal" | "single" | "double" | "line" | "block" | "dollar" = "normal";
  let dollarTag = "";

  while (i < input.length) {
    const ch = input[i];
    const next = input[i + 1];

    if (mode === "normal") {
      if (ch === "'") {
        mode = "single";
        current += ch;
        i += 1;
        continue;
      }
      if (ch === '"') {
        mode = "double";
        current += ch;
        i += 1;
        continue;
      }
      if (ch === "-" && next === "-") {
        mode = "line";
        current += ch;
        i += 1;
        continue;
      }
      if (ch === "/" && next === "*") {
        mode = "block";
        current += ch;
        i += 1;
        continue;
      }
      if (ch === "$") {
        const rest = input.slice(i);
        const match = rest.match(/^\$[A-Za-z_0-9]*\$/);
        if (match) {
          dollarTag = match[0];
          mode = "dollar";
          current += dollarTag;
          i += dollarTag.length;
          continue;
        }
      }
      if (ch === ";") {
        const trimmed = current.trim();
        if (trimmed) out.push(trimmed);
        current = "";
        i += 1;
        continue;
      }
      current += ch;
      i += 1;
      continue;
    }

    if (mode === "single") {
      current += ch;
      if (ch === "'" && next === "'") {
        current += next;
        i += 2;
        continue;
      }
      if (ch === "'") mode = "normal";
      i += 1;
      continue;
    }

    if (mode === "double") {
      current += ch;
      if (ch === '"') mode = "normal";
      i += 1;
      continue;
    }

    if (mode === "line") {
      current += ch;
      if (ch === "\n") mode = "normal";
      i += 1;
      continue;
    }

    if (mode === "block") {
      current += ch;
      if (ch === "*" && next === "/") {
        current += next;
        i += 2;
        mode = "normal";
        continue;
      }
      i += 1;
      continue;
    }

    if (mode === "dollar") {
      if (input.startsWith(dollarTag, i)) {
        current += dollarTag;
        i += dollarTag.length;
        mode = "normal";
        continue;
      }
      current += ch;
      i += 1;
      continue;
    }
  }

  const tail = current.trim();
  if (tail) out.push(tail);
  return out;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  let sqlClient: ReturnType<typeof postgres> | null = null;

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

    if (String(body.action || "") === "ping") {
      return json({ ok: true, connected: Boolean(DB_URL) });
    }

    const sqlText = String(body.sql || "").trim();
    if (!sqlText) return json({ ok: false, error: "Escreva um comando SQL.", code: "EMPTY_SQL" });

    if (!DB_URL) {
      return json({
        ok: false,
        error:
          "O Backend não disponibilizou a conexão direta de banco (SUPABASE_DB_URL) para esta função. O console precisa dessa variável para executar SQL livre.",
        code: "NO_DB_URL",
      });
    }

    const allowWrite = body.allowWrite === true;
    const statements = splitStatements(sqlText);
    if (statements.length === 0) return json({ ok: false, error: "Escreva um comando SQL.", code: "EMPTY_SQL" });
    if (statements.length > 20) {
      return json({ ok: false, error: "Máximo de 20 comandos por execução.", code: "TOO_MANY" });
    }

    for (const stmt of statements) {
      if (FORBIDDEN.test(stmt)) {
        return json({
          ok: false,
          error: `Comando bloqueado por segurança: ${stmt.slice(0, 60)}...`,
          code: "FORBIDDEN",
        });
      }
      if (!allowWrite && !READ_ONLY.test(stmt)) {
        return json({
          ok: false,
          error:
            "Este comando altera a estrutura ou os dados do banco. Marque a opção \"permitir escrita\" no topo do console e execute novamente.",
          code: "WRITE_REQUIRED",
        });
      }
    }

    sqlClient = postgres(DB_URL, {
      max: 1,
      prepare: false,
      idle_timeout: 5,
      connect_timeout: 15,
      onnotice: () => {},
    });

    const results: Record<string, unknown>[] = [];

    for (const stmt of statements) {
      const started = Date.now();
      // deno-lint-ignore no-explicit-any
      const raw = await (sqlClient as any).unsafe(stmt);
      const elapsed = Date.now() - started;

      // deno-lint-ignore no-explicit-any
      const list = Array.isArray(raw) ? (raw as any[]) : [];
      const columns = list.length > 0 ? Object.keys(list[0]) : [];
      const rows = list.slice(0, MAX_ROWS).map((row) => ({ ...row }));

      results.push({
        statement: stmt.length > 180 ? `${stmt.slice(0, 180)}...` : stmt,
        columns,
        rows,
        rowCount: typeof raw?.count === "number" ? raw.count : list.length,
        returned: list.length,
        truncated: list.length > MAX_ROWS,
        ms: elapsed,
        readOnly: READ_ONLY.test(stmt),
      });
    }

    return json({ ok: true, results });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const hint = /depend/i.test(message)
      ? " A tabela ainda é usada por outra tabela (chave estrangeira) ou por uma view. Use DROP TABLE ... CASCADE para remover também essas dependências, ou apague primeiro a ligação."
      : /does not exist/i.test(message)
        ? " Confira o nome exato da tabela em information_schema.tables antes de executar."
        : /permission denied/i.test(message)
          ? " A conexão do console não tem permissão para esse comando."
          : "";
    return json({ ok: false, error: `${message}${hint}`, code: "SQL_ERROR" });
  } finally {
    if (sqlClient) {
      try {
        await sqlClient.end({ timeout: 3 });
      } catch {
        // ignora falha ao encerrar a conexão
      }
    }
  }
});
