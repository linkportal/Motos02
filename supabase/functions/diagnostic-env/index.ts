import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

serve(async () => {
  const envKeys = Object.keys(Deno.env.toObject());
  const hasService = envKeys.includes("SUPABASE_SERVICE_ROLE_KEY");
  const hasAnon = envKeys.includes("SUPABASE_ANON_KEY");
  const hasUrl = envKeys.includes("SUPABASE_URL");

  let pgResult = "no-test";
  try {
    const url = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || Deno.env.get("SUPABASE_ANON_KEY") || "";
    const res = await fetch(`${url}/rest/v1/product_items?select=id&limit=1`, {
      method: "GET",
      headers: { apikey: key, Authorization: `Bearer ${key}` },
    });
    pgResult = `status=${res.status} body=${await res.text()}`;
  } catch (e) {
    pgResult = `ERR: ${e instanceof Error ? e.message : String(e)}`;
  }

  const body = [
    `ENV_KEYS: ${envKeys.join(", ")}`,
    `HAS_SERVICE: ${hasService}`,
    `HAS_ANON: ${hasAnon}`,
    `HAS_URL: ${hasUrl}`,
    `URL_LEN: ${(Deno.env.get("SUPABASE_URL") || "").length}`,
    `SERVICE_LEN: ${(Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "").length}`,
    `ANON_LEN: ${(Deno.env.get("SUPABASE_ANON_KEY") || "").length}`,
    `PG_RESULT: ${pgResult}`,
  ].join("\n");

  return new Response(body, { headers: { "Content-Type": "text/plain" } });
});
