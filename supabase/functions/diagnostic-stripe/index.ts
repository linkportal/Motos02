import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@14.21.0";

serve(async () => {
  const key = Deno.env.get("STRIPE_SECRET_KEY");
  if (!key) {
    return new Response("STRIPE_SECRET_KEY is MISSING in backend secrets", { status: 200 });
  }
  try {
    const stripe = new Stripe(key, {
      apiVersion: "2024-04-10",
      httpClient: Stripe.createFetchHttpClient(),
    });
    let info = "";
    try {
      const account = await stripe.account.retrieve();
      info = `account=${account.id} country=${account.country} charges_enabled=${account.charges_enabled} payouts_enabled=${account.payouts_enabled}\n`;
    } catch (e) {
      info = "ACCOUNT RETRIEVE ERROR: " + (e instanceof Error ? e.message : String(e)) + "\n";
    }
    let sessionResult = "";
    try {
      const session = await stripe.checkout.sessions.create({
        mode: "payment",
        line_items: [
          {
            price_data: {
              currency: "brl",
              product_data: { name: "Moto Teste" },
              unit_amount: 10000,
            },
            quantity: 1,
          },
        ],
        success_url: "https://example.com/success",
        cancel_url: "https://example.com/cancel",
        payment_method_types: ["card", "pix"],
        payment_method_options: { pix: { expires_after_seconds: 1800 } },
      });
      sessionResult = `SESSION OK url=${session.url} id=${session.id}`;
    } catch (e) {
      sessionResult = "SESSION ERROR: " + (e instanceof Error ? e.message : String(e));
    }
    return new Response(info + sessionResult, { status: 200 });
  } catch (e) {
    return new Response("FATAL: " + (e instanceof Error ? e.message : String(e)), { status: 200 });
  }
});
