import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.7";

const SUPABASE_URL = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") || "";
const SUPABASE_JWT_SECRET = Deno.env.get("SUPABASE_JWT_SECRET") || "";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, x-user-token, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function decodeBase64Url(input: string): string {
  const b64 = input.replace(/-/g, "+").replace(/_/g, "/");
  const pad = b64.length % 4 === 0 ? "" : "=".repeat(4 - (b64.length % 4));
  return atob(b64 + pad);
}

async function verifyUserToken(token: string): Promise<{ userId: string; email?: string } | null> {
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(decodeBase64Url(parts[1]));
  } catch {
    return null;
  }

  const sub = typeof payload.sub === "string" ? payload.sub : "";
  if (!sub) return null;

  const exp = Number(payload.exp || 0);
  if (exp && Date.now() / 1000 > exp) return null;

  if (SUPABASE_JWT_SECRET) {
    try {
      const data = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
      const sigB64 = parts[2].replace(/-/g, "+").replace(/_/g, "/");
      const pad = sigB64.length % 4 === 0 ? "" : "=".repeat(4 - (sigB64.length % 4));
      const sigBytes = Uint8Array.from(atob(sigB64 + pad), (c) => c.charCodeAt(0));
      const key = await crypto.subtle.importKey(
        "raw",
        new TextEncoder().encode(SUPABASE_JWT_SECRET),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["verify"]
      );
      const ok = await crypto.subtle.verify("HMAC", key, sigBytes, data);
      if (!ok) return null;
    } catch {
      return null;
    }
  }

  return {
    userId: sub,
    email: typeof payload.email === "string" ? payload.email : undefined,
  };
}

async function resolveUserId(req: Request): Promise<{ userId: string | null; error?: string }> {
  const rawHeader = req.headers.get("x-user-token") || req.headers.get("Authorization") || "";
  const token = rawHeader.replace("Bearer ", "").trim();
  if (!token) return { userId: null, error: "Não autorizado: nenhum token de sessão foi enviado." };

  const verified = await verifyUserToken(token);
  if (verified) return { userId: verified.userId };

  const authClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: userData, error: userErr } = await authClient.auth.getUser(token);
  if (userErr || !userData?.user) {
    const reason = userErr?.message ? ` (${userErr.message})` : "";
    return { userId: null, error: `Sessão inválida ou expirada${reason}. Faça login novamente e tente de novo.` };
  }
  return { userId: userData.user.id };
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405);

  try {
    if (!SUPABASE_SERVICE_ROLE_KEY) {
      return json({ error: "Chave de serviço do backend ausente. Verifique os secrets da função." }, 500);
    }

    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { userId, error: authError } = await resolveUserId(req);
    if (!userId) {
      return json({ error: authError || "Não autorizado." }, 401);
    }

    const { data: profile } = await admin
      .from("contacts")
      .select("role")
      .eq("user_id", userId)
      .maybeSingle();

    if (profile?.role !== "admin") return json({ error: "Acesso restrito a administradores." }, 403);

    const body = await req.json();
    const action = body.action as string;
    const store_code = String(body.store_code || "moto");

    const toNumberOrNull = (v: unknown): number | null => {
      if (v === null || v === undefined || v === "") return null;
      const n = Number(v);
      return Number.isNaN(n) ? null : n;
    };

    const buildProduct = (p: Record<string, unknown>) => ({
      name: String(p.name || "").trim(),
      reference: p.reference != null && String(p.reference).trim() !== "" ? String(p.reference).trim() : null,
      category_id: toNumberOrNull(p.category_id),
      status: String(p.status || "draft"),
      description: String(p.description || ""),
      pricing_mode: toNumberOrNull(p.pricing_mode) ?? 0,
      currency: String(p.currency || "BRL"),
      price: toNumberOrNull(p.price) ?? 0,
      stock: toNumberOrNull(p.stock),
      operation_model: String(p.operation_model || "dropshipping"),
      replenish_min_stock: toNumberOrNull(p.replenish_min_stock),
      tax_profile_id: toNumberOrNull(p.tax_profile_id),
      discount_enabled: !!p.discount_enabled,
      discount_price: toNumberOrNull(p.discount_price),
      weight_kg: toNumberOrNull(p.weight_kg),
      length_cm: toNumberOrNull(p.length_cm),
      width_cm: toNumberOrNull(p.width_cm),
      height_cm: toNumberOrNull(p.height_cm),
      bom: Array.isArray(p.bom) ? p.bom : [],
      media: Array.isArray(p.media) ? p.media : [],
      store_code,
    });

    const upsertValues = async (productId: number, values: unknown[]) => {
      if (!Array.isArray(values) || values.length === 0) return;
      const rows = values
        .filter((v) => v && typeof v === "object" && (v as { field_id?: unknown }).field_id)
        .map((v) => ({
          product_id: productId,
          field_id: Number((v as { field_id?: unknown }).field_id),
          value: String((v as { value?: unknown }).value ?? ""),
        }));
      if (rows.length === 0) return;
      const { error } = await admin.from("product_custom_values").upsert(rows, { onConflict: "product_id,field_id" });
      if (error) throw error;
    };

    const saveVariants = async (productId: number) => {
      const delSku = await admin.from("product_skus").delete().eq("product_id", productId);
      if (delSku.error) throw delSku.error;
      const delVar = await admin.from("product_variants").delete().eq("product_id", productId);
      if (delVar.error) throw delVar.error;

      const variants: Record<string, unknown>[] = Array.isArray(body.variants) ? body.variants : [];
      if (variants.length > 0) {
        const vRows = variants
          .filter((v) => v && (v as { name?: unknown }).name)
          .map((v, idx) => ({
            product_id: productId,
            name: String((v as { name?: unknown }).name),
            options: Array.isArray((v as { options?: unknown }).options) ? (v as { options: unknown[] }).options : [],
            sort_order: idx,
          }));
        if (vRows.length > 0) {
          const { error } = await admin.from("product_variants").insert(vRows);
          if (error) throw error;
        }
      }

      const skus: Record<string, unknown>[] = Array.isArray(body.skus) ? body.skus : [];
      if (skus.length > 0) {
        const sRows = skus
          .filter((s) => s && (s as { label?: unknown }).label)
          .map((s) => ({
            product_id: productId,
            label: String((s as { label?: unknown }).label),
            options: Array.isArray((s as { options?: unknown }).options) ? (s as { options: unknown[] }).options : [],
            price: toNumberOrNull((s as { price?: unknown }).price),
            stock: toNumberOrNull((s as { stock?: unknown }).stock),
          }));
        if (sRows.length > 0) {
          const { error } = await admin.from("product_skus").insert(sRows);
          if (error) throw error;
        }
      }
    };

    switch (action) {
      case "create_product": {
        const { data, error } = await admin
          .from("product_items")
          .insert(buildProduct(body.product))
          .select("id")
          .single();
        if (error) return json({ error: `Falha ao criar produto: ${error.message}` }, 400);
        try {
          await upsertValues(data.id, body.custom_values);
          await saveVariants(data.id);
        } catch (e) {
          return json(
            { error: `Produto criado, mas falhou ao salvar ficha técnica/variações: ${e instanceof Error ? e.message : String(e)}` },
            400
          );
        }
        return json({ ok: true, id: data.id });
      }

      case "update_product": {
        const id = toNumberOrNull(body.id);
        if (!id) return json({ error: "ID do produto inválido." }, 400);
        const { data: existing } = await admin
          .from("product_items")
          .select("id")
          .eq("id", id)
          .maybeSingle();
        if (!existing) {
          return json({ error: `Produto #${id} não encontrado. Recarregue a página e tente salvar de novo.` }, 404);
        }
        const { error } = await admin.from("product_items").update(buildProduct(body.product)).eq("id", id);
        if (error) return json({ error: `Falha ao atualizar produto: ${error.message}` }, 400);
        try {
          await upsertValues(id, body.custom_values);
          await saveVariants(id);
        } catch (e) {
          return json(
            { error: `O produto foi atualizado, mas falhou ao salvar ficha técnica/variações: ${e instanceof Error ? e.message : String(e)}` },
            400
          );
        }
        return json({ ok: true, id });
      }

      case "set_product_status": {
        const id = toNumberOrNull(body.id);
        if (!id) return json({ error: "ID do produto inválido." }, 400);
        const status = String(body.status || "draft");
        const { data: existing } = await admin.from("product_items").select("id").eq("id", id).eq("store_code", store_code).maybeSingle();
        if (!existing) return json({ error: "Produto não encontrado neste store_code." }, 404);
        const { error } = await admin.from("product_items").update({ status }).eq("id", id).eq("store_code", store_code);
        if (error) return json({ error: `Falha ao atualizar status: ${error.message}` }, 400);
        return json({ ok: true, id });
      }

      case "delete_product": {
        const id = toNumberOrNull(body.id);
        if (!id) return json({ error: "ID do produto inválido." }, 400);
        const { error } = await admin.from("product_items").delete().eq("id", id).eq("store_code", store_code);
        if (error) return json({ error: error.message }, 400);
        return json({ ok: true });
      }

      case "save_category": {
        const id = toNumberOrNull(body.id);
        const name = String(body.name || "").trim();
        if (!name) return json({ error: "Informe o nome da categoria." }, 400);
        const payload = { name, sort_order: Number(body.sort_order) || 0, store_code };
        if (id) {
          const { error } = await admin.from("product_categories").update(payload).eq("id", id).eq("store_code", store_code);
          if (error) return json({ error: error.message }, 400);
        } else {
          const { error } = await admin.from("product_categories").insert(payload);
          if (error) return json({ error: error.message }, 400);
        }
        return json({ ok: true });
      }

      case "delete_category": {
        const id = toNumberOrNull(body.id);
        if (!id) return json({ error: "ID da categoria inválido." }, 400);
        await admin.from("product_items").update({ category_id: null }).eq("category_id", id).eq("store_code", store_code);
        const { error } = await admin.from("product_categories").delete().eq("id", id).eq("store_code", store_code);
        if (error) return json({ error: error.message }, 400);
        return json({ ok: true });
      }

      case "import_categories": {
        const items = Array.isArray(body.items) ? body.items : [];
        let created = 0;
        let updated = 0;
        const errors: string[] = [];
        for (let i = 0; i < items.length; i++) {
          const raw = (items[i] || {}) as Record<string, unknown>;
          const name = String(raw.name || "").trim();
          if (!name) {
            errors.push(`Linha ${i + 1}: nome vazio.`);
            continue;
          }
          const id = toNumberOrNull(raw.id);
          const payload = { name, sort_order: Number(raw.sort_order) || 0, store_code };
          try {
            if (id) {
              const { data: existing } = await admin
                .from("product_categories")
                .select("id")
                .eq("id", id)
                .eq("store_code", store_code)
                .maybeSingle();
              if (existing) {
                const { error } = await admin.from("product_categories").update(payload).eq("id", id).eq("store_code", store_code);
                if (error) throw error;
                updated++;
              } else {
                const { error } = await admin.from("product_categories").insert(payload);
                if (error) throw error;
                created++;
              }
            } else {
              const { error } = await admin.from("product_categories").insert(payload);
              if (error) throw error;
              created++;
            }
          } catch (e) {
            errors.push(`Linha ${i + 1}: ${e instanceof Error ? e.message : "erro"}`);
          }
        }
        return json({ ok: true, created, updated, errors });
      }

      case "import_products": {
        const items = Array.isArray(body.items) ? body.items : [];
        let created = 0;
        let updated = 0;
        const errors: string[] = [];
        for (let i = 0; i < items.length; i++) {
          const raw = (items[i] || {}) as Record<string, unknown>;
          const name = String(raw.name || "").trim();
          if (!name) {
            errors.push(`Linha ${i + 1}: nome vazio.`);
            continue;
          }
          try {
            let category_id: number | null = toNumberOrNull(raw.category_id);
            const catName = String(raw.category_name || "").trim();
            if (!category_id && catName) {
              const { data: cat } = await admin
                .from("product_categories")
                .select("id")
                .eq("name", catName)
                .eq("store_code", store_code)
                .maybeSingle();
              if (cat) category_id = cat.id;
            }
            const discountPrice = toNumberOrNull(raw.discount_price);
            const price = toNumberOrNull(raw.price) ?? 0;
            const product = buildProduct({
              ...raw,
              name,
              category_id,
              discount_enabled: !!raw.discount_enabled || (discountPrice != null && discountPrice > 0 && discountPrice < price),
              discount_price: discountPrice,
            });
            const id = toNumberOrNull(raw.id);
            if (id) {
              const { data: existing } = await admin
                .from("product_items")
                .select("id")
                .eq("id", id)
                .eq("store_code", store_code)
                .maybeSingle();
              if (existing) {
                const { error } = await admin.from("product_items").update(product).eq("id", id).eq("store_code", store_code);
                if (error) throw error;
                updated++;
              } else {
                const { error } = await admin.from("product_items").insert(product);
                if (error) throw error;
                created++;
              }
            } else {
              const { error } = await admin.from("product_items").insert(product);
              if (error) throw error;
              created++;
            }
          } catch (e) {
            errors.push(`Linha ${i + 1}: ${e instanceof Error ? e.message : "erro"}`);
          }
        }
        return json({ ok: true, created, updated, errors });
      }

      case "save_field": {
        const id = toNumberOrNull(body.id);
        const name = String(body.name || "").trim();
        if (!name) return json({ error: "Informe o nome do campo." }, 400);
        const payload = {
          name,
          field_type: String(body.field_type || "text"),
          options: Array.isArray(body.options) ? body.options : [],
          required: !!body.required,
          sort_order: Number(body.sort_order) || 0,
        };
        if (id) {
          const { error } = await admin.from("product_custom_fields").update(payload).eq("id", id);
          if (error) return json({ error: error.message }, 400);
        } else {
          const { error } = await admin.from("product_custom_fields").insert(payload);
          if (error) return json({ error: error.message }, 400);
        }
        return json({ ok: true });
      }

      case "delete_field": {
        const id = toNumberOrNull(body.id);
        if (!id) return json({ error: "ID do campo inválido." }, 400);
        const { error } = await admin.from("product_custom_fields").delete().eq("id", id);
        if (error) return json({ error: error.message }, 400);
        return json({ ok: true });
      }

      default:
        return json({ error: "Ação desconhecida." }, 400);
    }
  } catch (error) {
    return json({ error: `Erro interno: ${error instanceof Error ? error.message : String(error)}` }, 500);
  }
});