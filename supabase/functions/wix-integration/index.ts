import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.7";

const SUPABASE_URL = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
const SUPABASE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") || "";
// ---- Chave do canal Wix (lida do banco e descriptografada aqui) ----
async function getEncKey(): Promise<CryptoKey> {
  const secret = `${SUPABASE_KEY}::readdy-sales-channels-v1`;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return crypto.subtle.importKey("raw", digest, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function getWixConfig(
  admin: SupabaseClient,
  channelId = 0
): Promise<{ key: string; siteId: string; scoped: boolean }> {
  // Cada CANAL Wix tem a sua própria chave e o seu próprio site id.
  // Quando a chamada vem de um canal, usamos SÓ a credencial dele.
  if (channelId > 0) {
    const { data } = await admin
      .from("channel_sites")
      .select("api_key_encrypted, site_id")
      .eq("id", channelId)
      .maybeSingle();
    const enc = (data?.api_key_encrypted as string | null) || null;
    const siteId = (data?.site_id as string | null) || "";
    if (!enc) return { key: "", siteId, scoped: true };
    try {
      const key = await getEncKey();
      const raw = b64ToBytes(enc);
      const plain = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: raw.slice(0, 12) },
        key,
        raw.slice(12)
      );
      return { key: new TextDecoder().decode(plain), siteId, scoped: true };
    } catch {
      return { key: "", siteId, scoped: true };
    }
  }

  // Sem canal informado (chamadas antigas): usa o site principal do Wix.
  const { data } = await admin
    .from("channel_sites")
    .select("api_key_encrypted, site_id")
    .eq("channel_type", "sales")
    .eq("channel_key", "wix")
    .order("is_primary", { ascending: false })
    .order("id", { ascending: true })
    .limit(1)
    .maybeSingle();
  const enc = (data?.api_key_encrypted as string | null) || null;
  const siteId = (data?.site_id as string | null) || "";
  if (!enc) return { key: "", siteId, scoped: false };
  try {
    const key = await getEncKey();
    const raw = b64ToBytes(enc);
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: raw.slice(0, 12) },
      key,
      raw.slice(12)
    );
    return { key: new TextDecoder().decode(plain), siteId, scoped: false };
  } catch {
    return { key: "", siteId, scoped: false };
  }
}

const WIX_BASE = "https://www.wixapis.com";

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

async function wixFetch(apiKey: string, siteId: string, path: string, init?: RequestInit): Promise<unknown> {
  const res = await fetch(`${WIX_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      "wix-site-id": siteId,
      ...(init?.headers || {}),
    },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Wix ${res.status}: ${body.slice(0, 300)}`);
  }
  return res.json();
}

function mapOrderStatus(status: string | null | undefined): string {
  const s = String(status || "").toUpperCase();
  if (s.includes("CANCEL")) return "cancelled";
  if (s.includes("COMPLET") || s.includes("DELIVER")) return "delivered";
  if (s.includes("SHIPP")) return "shipped";
  if (s.includes("PAID")) return "processing";
  return "pending_payment";
}

// Registra a importação no histórico de sincronizações (tabela sync_history),
// com a ação e a Tabela afetada (contatos, pedidos ou inbox).
async function logHistory(
  admin: SupabaseClient,
  data: {
    action: string;
    affectedTable: string;
    inserted: number;
    skipped: number;
    total: number;
    message?: string | null;
    triggeredBy?: string | null;
  }
): Promise<void> {
  try {
    await admin.from("sync_history").insert({
      channel_key: "wix",
      scope: "all",
      source: "manual",
      inserted: data.inserted,
      updated: 0,
      pushed: 0,
      failed: 0,
      total: data.total,
      status: "success",
      message: data.message ?? null,
      triggered_by: data.triggeredBy ?? null,
      action: data.action,
      affected_table: data.affectedTable,
      pending: 0,
    });
  } catch {
    // histórico é best-effort
  }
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
    const authClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const token = (req.headers.get("Authorization") || "").replace("Bearer ", "").trim();
    if (!token) return json({ error: "Não autorizado." }, 401);

    const { data: userData, error: userErr } = await authClient.auth.getUser(token);
    if (userErr || !userData?.user) return json({ error: "Não autorizado." }, 401);

    const { data: profile } = await admin
      .from("contacts")
      .select("role")
      .eq("user_id", userData.user.id)
      .maybeSingle();

    if (profile?.role !== "admin") return json({ error: "Acesso restrito a administradores." }, 403);

    const triggeredBy = userData.user.email || userData.user.id;
    const body = await req.json();
    const action = String(body.action || "status");
    // Canal (loja) que está importando: a credencial e o vínculo são dele.
    const channelId = num(body.channel_id);

    const wixConfig = await getWixConfig(admin, channelId);
    const wixApiKey = wixConfig.key;

    if (action === "status") {
      return json({ ok: true, configured: !!wixApiKey });
    }

    if (!wixApiKey) {
      return json(
        {
          error:
            channelId > 0
              ? "Este canal ainda não tem chave de API do Wix. Abra Canais, edite o canal e cole a chave da loja dele."
              : "Nenhuma chave do Wix salva. Configure em Canais de Vendas.",
        },
        400
      );
    }
    if (!wixConfig.siteId) {
      return json(
        {
          error:
            channelId > 0
              ? "Informe o ID do site Wix deste canal (Canais → Editar canal)."
              : "Informe o ID do site (Wix Site ID) em Canais de Vendas.",
        },
        400
      );
    }
    const wixSiteId = wixConfig.siteId;

    if (action === "contacts") {
      // Query Wix contacts (up to 100 per page)
      const page = num(body.page) || 1;
      const limit = 100;
      const cursor = body.cursor || undefined;
      const payload: Record<string, unknown> = {
        query: { paging: { limit, offset: (page - 1) * limit } },
      };
      const data = await wixFetch(wixApiKey, wixSiteId, "/contacts/v4/contacts/query", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      const wixContacts = (data as { contacts?: unknown[] }).contacts || [];

      let inserted = 0;
      let skipped = 0;
      let adopted = 0;
      for (const c of wixContacts as Record<string, unknown>[]) {
        const cid = String(c.id || "");
        const info = (c.info || {}) as Record<string, unknown>;
        const nameObj = (info.name || {}) as Record<string, unknown>;
        const name = [nameObj.first, nameObj.last].filter(Boolean).join(" ").trim();
        const emails = (info.emails || []) as Record<string, unknown>[];
        const phones = (info.phones || []) as Record<string, unknown>[];
        const email = emails.length ? String(emails[0].email || "") : "";
        const phone = phones.length ? String(phones[0].phone || "") : "";
        const address = (info.address || {}) as Record<string, unknown>;
        if (!name && !email && !phone) {
          skipped++;
          continue;
        }
        // O mesmo contato do Wix pode existir em DUAS lojas diferentes: a
        // checagem é sempre dentro do canal que está importando.
        const scopedLookup = admin
          .from("contacts")
          .select("id")
          .eq("external_id", cid);
        const { data: existing } = await (channelId > 0
          ? scopedLookup.eq("channel_id", channelId)
          : scopedLookup.is("channel_id", null)
        ).maybeSingle();
        if (existing) {
          skipped++;
          continue;
        }
        // Registro importado antes, ainda SEM canal: adota para este canal em vez
        // de criar um contato repetido.
        if (channelId > 0) {
          const { data: legacy } = await admin
            .from("contacts")
            .select("id")
            .eq("external_id", cid)
            .is("channel_id", null)
            .maybeSingle();
          if (legacy?.id) {
            await admin.from("contacts").update({ channel_id: channelId }).eq("id", legacy.id);
            adopted++;
            continue;
          }
        }
        const { error } = await admin.from("contacts").insert({
          contact_type: "cliente",
          plataforma: "CRM",
          canal: "Wix",
          channel_id: channelId > 0 ? channelId : null,
          name: name || email || phone,
          phone: phone || null,
          email: email || null,
          city: address.city || null,
          state: address.region || null,
          country: address.country || "Brasil",
          address: address.line || null,
          source: "wix",
          status: "ativo",
          notes: "Importado do Wix.com via integração.",
          external_source: "wix",
          external_id: cid,
        });
        if (error) throw error;
        inserted++;
      }
      await logHistory(admin, {
        action: "receive",
        affectedTable: "contacts",
        inserted,
        skipped,
        total: wixContacts.length,
        message: `Contatos importados do Wix: ${inserted} novo(s), ${adopted} vinculado(s) a este canal, ${skipped} já existente(s).`,
        triggeredBy,
      });
      return json({ ok: true, inserted, adopted, skipped, total: wixContacts.length });
    }

    if (action === "orders") {
      const page = num(body.page) || 1;
      const limit = 100;
      const payload: Record<string, unknown> = {
        query: { paging: { limit, offset: (page - 1) * limit } },
      };
      const data = await wixFetch(wixApiKey, wixSiteId, "/ecom/v1/orders/search", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      const wixOrders = (data as { orders?: unknown[] }).orders || [];

      let inserted = 0;
      let skipped = 0;
      let adopted = 0;
      for (const o of wixOrders as Record<string, unknown>[]) {
        const oid = String(o.id || "");
        const buyer = (o.buyerInfo || {}) as Record<string, unknown>;
        const contactId = String(buyer.contactId || "");
        const billing = (o.billingInfo || {}) as Record<string, unknown>;
        const currency = String(o.currency || "BRL");
        const subtotal = num(o.subtotal);
        const shipping = num(o.shipping);
        const tax = num(o.tax);
        const discount = num(o.discount);
        const lineItems = (o.lineItems || []) as Record<string, unknown>[];

        const scopedOrder = admin
          .from("order_headers")
          .select("id")
          .eq("external_id", oid);
        const { data: existing } = await (channelId > 0
          ? scopedOrder.eq("channel_id", channelId)
          : scopedOrder.is("channel_id", null)
        ).maybeSingle();
        if (existing) {
          skipped++;
          continue;
        }
        // Pedido importado antes sem canal: adota em vez de duplicar.
        if (channelId > 0) {
          const { data: legacyOrder } = await admin
            .from("order_headers")
            .select("id")
            .eq("external_id", oid)
            .is("channel_id", null)
            .maybeSingle();
          if (legacyOrder?.id) {
            await admin.from("order_headers").update({ channel_id: channelId }).eq("id", legacyOrder.id);
            adopted++;
            continue;
          }
        }

        const { data: orderRow, error: orderErr } = await admin
          .from("order_headers")
          .insert({
            customer_id: null,
            channel_id: channelId > 0 ? channelId : null,
            status: mapOrderStatus(String(o.paymentStatus || o.status || "")),
            currency,
            subtotal_items: subtotal,
            shipping_total: shipping,
            tax_total: tax,
            discount_price: discount,
            payment_provider: "wix",
            customer_notes: null,
            recipient: {
              name: [buyer.firstName, buyer.lastName].filter(Boolean).join(" ").trim(),
              email: buyer.email || "",
              phone: buyer.phone || "",
              country: billing.country || "",
              state: billing.region || "",
              city: billing.city || "",
              zip: billing.postalCode || "",
              address: billing.line1 || "",
            },
            external_source: "wix",
            external_id: oid,
          })
          .select("id")
          .single();
        if (orderErr) throw orderErr;
        if (!orderRow) throw new Error("Falha ao criar pedido do Wix.");

        if (lineItems.length > 0) {
          const { error: itemsErr } = await admin.from("order_items").insert(
            lineItems.map((it) => ({
              order_id: orderRow.id,
              product_id: it.catalogReference ? String((it.catalogReference as Record<string, unknown>).catalogItemId || "") : "",
              product_name: String(it.productName || "Item"),
              sku_label: it.options ? JSON.stringify(it.options) : null,
              quantity: num(it.quantity) || 1,
              unit_price: num(it.price),
              final_price: num(it.price),
              subtotal: num(it.quantity) * num(it.price),
            }))
          );
          if (itemsErr) throw itemsErr;
        }

        // Create interaction for the order (source wix) if there's a contact
        if (contactId) {
          const contactLookup = admin
            .from("contacts")
            .select("id")
            .eq("external_id", contactId);
          const { data: contact } = await (channelId > 0
            ? contactLookup.eq("channel_id", channelId)
            : contactLookup.is("channel_id", null)
          ).maybeSingle();
          if (contact) {
            await admin.from("crm_interactions").insert({
              contact_id: contact.id,
              channel_id: channelId > 0 ? channelId : null,
              type: "outro",
              content: `Pedido #${o.number || oid} importado do Wix — total ${currency} ${num(o.total)}.`,
              external_source: "wix",
              external_id: `${oid}-order`,
            });
          }
        }

        inserted++;
      }
      await logHistory(admin, {
        action: "receive",
        affectedTable: "orders",
        inserted,
        skipped,
        total: wixOrders.length,
        message: `Pedidos importados do Wix: ${inserted} novo(s), ${adopted} vinculado(s) a este canal, ${skipped} já existente(s).`,
        triggeredBy,
      });
      return json({ ok: true, inserted, adopted, skipped, total: wixOrders.length });
    }

    if (action === "inbox") {
      // List Wix inbox conversations
      const data = await wixFetch(wixApiKey, wixSiteId, "/inbox/v2/conversations?limit=50", {
        method: "GET",
      });
      const conversations = (data as { conversations?: unknown[] }).conversations || [];

      let inserted = 0;
      let skipped = 0;
      let adopted = 0;
      for (const c of conversations as Record<string, unknown>[]) {
        const cid = String(c.id || "");
        const participant = (c.participant || {}) as Record<string, unknown>;
        const name = String(participant.name || "");
        const email = String(participant.email || "");
        const lastMessage = (c.lastMessage || {}) as Record<string, unknown>;
        const preview = String(lastMessage.text || c.preview || "").trim();

        let contactId: number | null = null;
        if (email || name) {
          const inboxLookup = admin
            .from("contacts")
            .select("id")
            .eq("external_source", "wix")
            .eq("external_id", cid);
          const { data: contact } = await (channelId > 0
            ? inboxLookup.eq("channel_id", channelId)
            : inboxLookup.is("channel_id", null)
          ).maybeSingle();
          if (!contact) {
            const { data: ins, error: insErr } = await admin
              .from("contacts")
              .insert({
                contact_type: "cliente",
                plataforma: "CRM",
                canal: "Wix",
                channel_id: channelId > 0 ? channelId : null,
                name: name || email || "Contato Wix",
                email: email || null,
                source: "wix",
                status: "ativo",
                notes: "Contato do Inbox do Wix.",
                external_source: "wix",
                external_id: cid,
              })
              .select("id")
              .single();
            if (insErr) throw insErr;
            contactId = ins?.id ?? null;
          } else {
            contactId = contact.id;
          }
        }

        if (!preview) {
          skipped++;
          continue;
        }
        const interactionLookup = admin
          .from("crm_interactions")
          .select("id")
          .eq("external_id", `${cid}-msg`);
        const { data: existing } = await (channelId > 0
          ? interactionLookup.eq("channel_id", channelId)
          : interactionLookup.is("channel_id", null)
        ).maybeSingle();
        if (existing) {
          skipped++;
          continue;
        }
        // Conversa importada antes sem canal: adota em vez de duplicar.
        if (channelId > 0) {
          const { data: legacyMsg } = await admin
            .from("crm_interactions")
            .select("id")
            .eq("external_id", `${cid}-msg`)
            .is("channel_id", null)
            .maybeSingle();
          if (legacyMsg?.id) {
            await admin
              .from("crm_interactions")
              .update({ channel_id: channelId })
              .eq("id", legacyMsg.id);
            adopted++;
            continue;
          }
        }
        const { error } = await admin.from("crm_interactions").insert({
          contact_id: contactId || 0,
          channel_id: channelId > 0 ? channelId : null,
          type: "whatsapp",
          content: preview,
          external_source: "wix",
          external_id: `${cid}-msg`,
        });
        if (error) throw error;
        inserted++;
      }
      await logHistory(admin, {
        action: "receive",
        affectedTable: "inbox",
        inserted,
        skipped,
        total: conversations.length,
        message: `Inbox do Wix importado: ${inserted} nova(s) conversa(s), ${adopted} vinculada(s) a este canal, ${skipped} já existente(s).`,
        triggeredBy,
      });
      return json({ ok: true, inserted, adopted, skipped, total: conversations.length });
    }

    return json({ error: "Ação desconhecida." }, 400);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Erro interno." }, 500);
  }
});
