import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(data: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(data), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
    status,
  });
}

async function createStripeSession(apiKey: string, form: URLSearchParams): Promise<Record<string, unknown>> {
  const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: form.toString(),
  });

  const rawText = await res.text();
  let data: Record<string, unknown> = {};
  try {
    data = JSON.parse(rawText);
  } catch {
    data = {};
  }

  if (!res.ok) {
    const errObj = (data?.error || {}) as Record<string, unknown>;
    const msg = errObj?.message
      ? String(errObj.message)
      : `A Stripe respondeu com status ${res.status}. Tente novamente.`;
    throw new Error(msg);
  }

  return data;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const apiKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!apiKey) {
      const message = "Pagamento não configurado. Conecte o Stripe nas integrações para ativar os pagamentos.";
      return json({ error: message, msg: message });
    }

    let body: Record<string, unknown> = {};
    try {
      body = await req.json();
    } catch {
      const message = "Requisição inválida. Tente novamente.";
      return json({ error: message, msg: message });
    }

    const items = Array.isArray(body?.items) ? (body.items as Array<Record<string, unknown>>) : [];
    if (items.length === 0) {
      const message = "Seu carrinho está vazio. Adicione um produto antes de pagar.";
      return json({ error: message, msg: message });
    }

    const invalid = items.some(
      (i) =>
        !i ||
        typeof i.name !== "string" ||
        !(i.name as string).trim() ||
        typeof i.price !== "number" ||
        !((i.price as number) > 0) ||
        typeof i.quantity !== "number" ||
        !((i.quantity as number) > 0)
    );
    if (invalid) {
      const message = "Um ou mais itens do carrinho estão com dados inválidos. Atualize o carrinho e tente novamente.";
      return json({ error: message, msg: message });
    }

    const requestedMethod = String(body.payment_method || "").toLowerCase();
    let types: string[] = [];
    if (requestedMethod === "pix") types = ["pix"];
    else if (requestedMethod === "card") types = ["card"];
    else types = ["card", "pix"];

    const buildForm = (methodTypes: string[]): URLSearchParams => {
      const form = new URLSearchParams();
      form.set("mode", "payment");
      form.set("success_url", String(body.success_url || ""));
      form.set("cancel_url", String(body.cancel_url || ""));
      if (body.customer_email) {
        form.set("customer_email", String(body.customer_email));
      }
      items.forEach((item, idx) => {
        form.append(`line_items[${idx}][quantity]`, String(item.quantity));
        form.append(`line_items[${idx}][price_data][currency]`, "brl");
        form.append(`line_items[${idx}][price_data][product_data][name]`, String(item.name).slice(0, 120));
        form.append(`line_items[${idx}][price_data][unit_amount]`, String(Math.round(Number(item.price) * 100)));
      });
      methodTypes.forEach((t, i) => {
        form.append(`payment_method_types[${i}]`, t);
      });
      if (methodTypes.includes("pix")) {
        form.append("payment_method_options[pix][expires_after_seconds]", "1800");
      }
      return form;
    };

    let session: Record<string, unknown> | null = null;

    try {
      session = await createStripeSession(apiKey, buildForm(types));
    } catch (pixErr) {
      if (types.includes("pix")) {
        session = await createStripeSession(apiKey, buildForm(["card"]));
      } else {
        throw pixErr;
      }
    }

    if (!session || !session.url) {
      const message = "A Stripe não retornou uma URL de pagamento. Tente novamente.";
      return json({ error: message, msg: message });
    }

    return json({ url: String(session.url), sessionId: String(session.id) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao criar a sessão de pagamento. Tente novamente.";
    return json({ error: message, msg: message });
  }
});