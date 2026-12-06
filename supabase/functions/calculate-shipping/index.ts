import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const MELHOR_ENVIO_TOKEN = Deno.env.get("MELHOR_ENVIO_TOKEN");
const FROM_CEP_ENV = Deno.env.get("MELHOR_ENVIO_FROM_CEP");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

const fallbackOption = {
  id: 0,
  name: "Frete a calcular (contate a loja)",
  company: "Loja",
  price: 0,
  delivery_time: null,
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    let body: Record<string, unknown> = {};
    try {
      body = await req.json();
    } catch {
      body = {};
    }

    const fromCep = String(body?.from || "").replace(/\D/g, "") || FROM_CEP_ENV || "";
    const toCep = String(body?.to || "").replace(/\D/g, "");

    if (!MELHOR_ENVIO_TOKEN || !fromCep) {
      // Fallback: quando Melhor Envio não está configurado, retorna uma opção genérica
      // para não travar o checkout. A loja pode configurar frete manualmente depois.
      return json({
        options: [fallbackOption],
        warning:
          "Frete automático ainda não configurado. Defina o CEP de origem em Configurações e adicione o token do Melhor Envio nos segredos do backend.",
      });
    }

    if (toCep.length !== 8) {
      return json({
        error: "CEP de destino inválido. Informe um CEP com 8 dígitos.",
      });
    }

    const params = new URLSearchParams({
      from: fromCep,
      to: toCep,
      weight: String(body.weight || 100),
      width: String(body.width || 90),
      height: String(body.height || 120),
      length: String(body.length || 200),
      insurance_value: String(body.insurance_value || 0),
    });

    const res = await fetch(
      `https://www.melhorenvio.com.br/api/v2/me/shipment/calculate?${params.toString()}`,
      {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${MELHOR_ENVIO_TOKEN}`,
          "Content-Type": "application/json",
          "User-Agent": "Readdy Loja (contato@readdy.com)",
        },
      }
    );

    const rawText = await res.text();
    let data: unknown;
    try {
      data = JSON.parse(rawText);
    } catch {
      data = null;
    }

    if (!res.ok) {
      // Extrai o motivo real retornado pelo Melhor Envio para uma mensagem útil,
      // mas NUNCA bloqueia o checkout: devolve a opção fallback + aviso.
      let detail = "";
      if (data && typeof data === "object") {
        const d = data as Record<string, unknown>;
        const msg = Array.isArray(d.errors)
          ? (d.errors as any[]).map((e: any) => e.error || e || "").join("; ")
          : d.error || d.message || d.msg || "";
        if (msg) detail = `: ${String(msg).slice(0, 250)}`;
      }
      return json({
        options: [fallbackOption],
        warning: `Não foi possível calcular o frete automático (Melhor Envio status ${res.status}${detail}). O valor será ajustado manualmente pela loja.`,
      });
    }

    const list = Array.isArray(data) ? data : [];

    const options = list
      .filter((o: any) => o && !o.error && (o.price || o.custom_price))
      .map((o: any) => ({
        id: o.id,
        name: o.name,
        company: o.company?.name || "Transportadora",
        price: parseFloat(String(o.price || o.custom_price || "0").replace(",", ".")),
        delivery_time: o.delivery_time ?? o.custom_delivery_time ?? null,
      }))
      .sort((a: any, b: any) => a.price - b.price);

    return json({ options });
  } catch (error) {
    return json({
      options: [fallbackOption],
      warning: error instanceof Error
        ? `${error.message}. O valor será ajustado manualmente pela loja.`
        : "Erro ao calcular frete. O valor será ajustado manualmente pela loja.",
    });
  }
});
