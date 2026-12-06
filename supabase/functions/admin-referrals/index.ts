import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.7";

const SUPABASE_URL = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
const SUPABASE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") || "";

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

const num = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const round2 = (n: number): number => Math.round(n * 100) / 100;

const SETTINGS_KEYS = [
  "referral_enabled",
  "referral_reward_type",
  "referral_reward_value",
  "referral_min_order",
  "referral_instructions",
];

function buildReferralPayload(body: Record<string, unknown>): Record<string, unknown> {
  const status = String(body.status || "pending");
  const rewardType = String(body.reward_type || "percent");
  const orderTotal = num(body.order_total);
  const rewardValue = num(body.reward_value);

  let rewardAmount = 0;
  if (status === "converted" || status === "rewarded") {
    rewardAmount = rewardType === "fixed"
      ? rewardValue
      : round2(orderTotal * (rewardValue / 100));
  }

  return {
    referrer_name: body.referrer_name ? String(body.referrer_name).trim() : null,
    referrer_email: body.referrer_email ? String(body.referrer_email).trim().toLowerCase() : null,
    referral_code: body.referral_code ? String(body.referral_code).trim().toUpperCase() : null,
    referred_name: body.referred_name ? String(body.referred_name).trim() : null,
    referred_email: body.referred_email ? String(body.referred_email).trim().toLowerCase() : null,
    status,
    reward_type: rewardType,
    reward_value: rewardValue,
    reward_amount: rewardAmount,
    order_id: body.order_id ? num(body.order_id) : null,
    order_total: orderTotal,
    notes: body.notes ? String(body.notes).trim() : null,
    converted_at: status !== "pending" ? new Date().toISOString() : null,
    updated_at: new Date().toISOString(),
  };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ error: "Método não permitido." }, 405);
  }

  try {
    const admin = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const token = (req.headers.get("Authorization") || "").replace("Bearer ", "").trim();
    if (!token) return json({ error: "Não autorizado." }, 401);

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

    const body = await req.json();
    const action = String(body.action || "list");

    if (action === "list") {
      const { data: referrals, error: rErr } = await admin
        .from("referrals")
        .select("*")
        .order("id", { ascending: false });
      if (rErr) return json({ error: rErr.message }, 500);

      const { data: settings, error: sErr } = await admin
        .from("settings")
        .select("key,value")
        .in("key", SETTINGS_KEYS);
      if (sErr) return json({ error: sErr.message }, 500);

      return json({
        ok: true,
        referrals: referrals || [],
        settings: settings || [],
      });
    }

    if (action === "saveSettings") {
      const entries = SETTINGS_KEYS
        .filter((k) => body[k] !== undefined)
        .map((k) => ({
          key: k,
          value: String(body[k] ?? ""),
          updated_at: new Date().toISOString(),
        }));
      if (entries.length === 0) return json({ error: "Nenhuma configuração enviada." }, 400);
      const { error } = await admin.from("settings").upsert(entries, { onConflict: "key" });
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true });
    }

    if (action === "save") {
      const payload = buildReferralPayload(body);
      const id = num(body.id);
      if (id) {
        const { error } = await admin.from("referrals").update(payload).eq("id", id);
        if (error) return json({ error: error.message }, 500);
        return json({ ok: true, id });
      }
      delete payload.updated_at;
      payload.created_at = new Date().toISOString();
      const { data, error } = await admin.from("referrals").insert(payload).select("id").single();
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true, id: data?.id });
    }

    if (action === "setStatus") {
      const id = num(body.id);
      if (!id) return json({ error: "ID inválido." }, 400);
      const status = String(body.status || "pending");
      const referral: Record<string, unknown> = { status, updated_at: new Date().toISOString() };
      if (status !== "pending") referral.converted_at = new Date().toISOString();
      else referral.converted_at = null;
      const { error } = await admin.from("referrals").update(referral).eq("id", id);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true, id });
    }

    if (action === "delete") {
      const id = num(body.id);
      if (!id) return json({ error: "ID inválido." }, 400);
      const { error } = await admin.from("referrals").delete().eq("id", id);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true, id });
    }

    return json({ error: "Ação desconhecida." }, 400);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Erro interno." }, 500);
  }
});
