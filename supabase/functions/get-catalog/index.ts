import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.7";

const SUPABASE_URL = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
const SUPABASE_KEY =
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ||
  Deno.env.get("SUPABASE_ANON_KEY") ||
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

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const admin = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    let body: Record<string, unknown> = {};
    if (req.method === "POST") {
      try {
        body = await req.json();
      } catch {
        body = {};
      }
    }

    const onlyActive = body.onlyActive !== false;
    const productId = body.productId ? Number(body.productId) : null;
    const includeFields = body.includeFields !== false;

    let query = admin.from("product_items").select("*");
    if (onlyActive) query = query.eq("status", "active");
    if (productId) query = query.eq("id", productId);
    query = query.order("id", { ascending: true });
    if (productId) query = query.limit(1);

    const { data: products, error: productsErr } = await query;
    if (productsErr) return json({ error: productsErr.message }, 500);

    const { data: categories, error: catsErr } = await admin
      .from("product_categories")
      .select("*")
      .order("sort_order");
    if (catsErr) return json({ error: catsErr.message }, 500);

    let customFields: Record<string, unknown>[] = [];
    let customValues: Record<string, unknown>[] = [];
    if (includeFields) {
      const { data: fields, error: fieldsErr } = await admin
        .from("product_custom_fields")
        .select("*")
        .order("sort_order");
      if (fieldsErr) return json({ error: fieldsErr.message }, 500);
      customFields = fields || [];

      if (products && products.length > 0) {
        const ids = products.map((p) => p.id);
        const { data: values, error: valuesErr } = await admin
          .from("product_custom_values")
          .select("*")
          .in("product_id", ids);
        if (valuesErr) return json({ error: valuesErr.message }, 500);
        customValues = values || [];
      }
    }

    const { data: settings } = await admin.from("settings").select("key, value");

    return json({
      products: products || [],
      categories: categories || [],
      custom_fields: customFields,
      custom_values: customValues,
      settings: settings || [],
    });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Erro interno." }, 500);
  }
});
