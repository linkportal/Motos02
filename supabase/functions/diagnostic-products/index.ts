import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.7";

const SUPABASE_URL = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (d: unknown, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const report: Record<string, unknown> = {};
  report.url = SUPABASE_URL;
  report.hasServiceKey = SERVICE_KEY.length > 0;

  try {
    const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { autoRefreshToken: false, persistSession: false } });

    // 1) testa SELECT simples
    const sel = await admin.from("product_items").select("id").limit(1);
    report.selectOk = !sel.error;
    report.selectError = sel.error ? sel.error.message : null;

    // 2) testa INSERT real (produto de teste) e deleta em seguida
    const name = "__diag_test__";
    const ins = await admin.from("product_items").insert({ name, price: 1, status: "draft" }).select("id").single();
    report.insertOk = !ins.error;
    report.insertError = ins.error ? ins.error.message : null;
    if (ins.data?.id) {
      await admin.from("product_items").delete().eq("id", ins.data.id);
    }

    // 3) testa UPDATE sem match (com store_code)
    const upd = await admin.from("product_items").update({ name: "x" }).eq("id", 999999).eq("store_code", "moto");
    report.updateOk = !upd.error;
    report.updateError = upd.error ? upd.error.message : null;

    return json({ ok: true, report });
  } catch (e) {
    return json({ ok: false, report, catchError: e instanceof Error ? e.message : String(e) }, 500);
  }
});
