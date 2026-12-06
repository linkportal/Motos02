// deno-lint-ignore-file no-explicit-any
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.7";

const SUPABASE_URL = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
const SUPABASE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") || "";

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

const PROVIDERS = [
  {
    key: "zapi",
    name: "Z-API",
    hint: "Usa um chip comum por QR Code. Rápido de ligar.",
    fields: [
      { key: "instance", label: "Instance ID", required: true, secret: false },
      { key: "token", label: "Token", required: true, secret: true },
      { key: "clientToken", label: "Client-Token (opcional)", required: false, secret: true },
    ],
  },
  {
    key: "evolution",
    name: "Evolution API (open source)",
    hint: "Usa um chip comum por QR Code. Self-hosted, sem custo de mensageria.",
    fields: [
      { key: "baseUrl", label: "URL do servidor Evolution", required: true, secret: false },
      { key: "instance", label: "Instância", required: true, secret: false },
      { key: "apiKey", label: "API Key", required: true, secret: true },
    ],
  },
  {
    key: "360dialog",
    name: "360dialog",
    hint: "Provedor oficial (WhatsApp Business API). Exige número aprovado.",
    fields: [
      { key: "apiKey", label: "D360 API Key", required: true, secret: true },
      { key: "phoneNumberId", label: "Phone Number ID", required: true, secret: false },
    ],
  },
  {
    key: "twilio",
    name: "Twilio",
    hint: "Provedor global. Ótimo para escala, configuração em minutos.",
    fields: [
      { key: "accountSid", label: "Account SID", required: true, secret: false },
      { key: "authToken", label: "Auth Token", required: true, secret: true },
      { key: "fromNumber", label: "Número remetente (ex: +14155238886)", required: true, secret: false },
    ],
  },
];

const SETTING_KEYS = {
  provider: "whatsapp_provider",
  phone: "whatsapp_phone",
  fields: "whatsapp_fields",
  token: "whatsapp_webhook_token",
  enabled: "whatsapp_enabled",
  events: "whatsapp_events",
};

const EVENT_DEFAULTS: Record<string, { label: string; description: string; enabled: boolean; template: string }> = {
  order_paid: {
    label: "Pedido pago",
    description: "Enviado ao cliente quando o pedido é confirmado como pago.",
    enabled: false,
    template:
      "Olá {nome}, seu pedido #{ref} na {loja} foi confirmado! Valor: {valor}. Qualquer dúvida, é só responder por aqui.",
  },
  supplier_order: {
    label: "Ordem de compra ao fornecedor",
    description: "Enviado ao fornecedor quando a ordem de compra é disparada.",
    enabled: false,
    template:
      "Olá {nome}, aqui é da {loja}. Estamos enviando a ordem de compra #{ref} no valor de {valor}. Pode confirmar o recebimento e o prazo de entrega?",
  },
  installment_due: {
    label: "Parcela a vencer",
    description: "Lembrete de parcela próxima do vencimento.",
    enabled: false,
    template:
      "Olá {nome}, lembrando que a parcela {ref} no valor de {valor} vence em {vencimento}. Se já pagou, pode desconsiderar.",
  },
  cart_abandoned: {
    label: "Carrinho abandonado",
    description: "Lembrete para quem deixou itens no carrinho.",
    enabled: false,
    template:
      "Olá {nome}, vi que você deixou itens no carrinho da {loja}. Quer que eu te ajude a finalizar?",
  },
};

function normalizePhone(raw: any): string {
  return String(raw || "").replace(/[^0-9]/g, "");
}

function renderTemplate(template: any, vars: Record<string, string>): string {
  return String(template || "").replace(/\{(\w+)\}/g, (_m: string, key: string) => vars[key] ?? "");
}

async function getSetting(admin: any, key: string): Promise<string | null> {
  const { data } = await admin.from("settings").select("value").eq("key", key).maybeSingle();
  return (data && data.value) || null;
}

async function setSetting(admin: any, key: string, value: string): Promise<void> {
  await admin.from("settings").upsert({ key, value }, { onConflict: "key" });
}

async function getConfig(admin: any) {
  const provider = (await getSetting(admin, SETTING_KEYS.provider)) || "none";
  const phone = (await getSetting(admin, SETTING_KEYS.phone)) || "";
  const enabled = (await getSetting(admin, SETTING_KEYS.enabled)) === "true";
  const token = (await getSetting(admin, SETTING_KEYS.token)) || "";
  let fields: Record<string, string> = {};
  const fieldsRaw = await getSetting(admin, SETTING_KEYS.fields);
  if (fieldsRaw) {
    try {
      fields = JSON.parse(fieldsRaw) as Record<string, string>;
    } catch {
      fields = {};
    }
  }
  return { provider, phone, enabled, token, fields };
}

async function getEventsConfig(admin: any): Promise<Record<string, any>> {
  const raw = await getSetting(admin, SETTING_KEYS.events);
  let saved: Record<string, any> = {};
  if (raw) {
    try {
      saved = JSON.parse(raw) as Record<string, any>;
    } catch {
      saved = {};
    }
  }
  const result: Record<string, any> = {};
  for (const key of Object.keys(EVENT_DEFAULTS)) {
    const def = EVENT_DEFAULTS[key];
    const custom = saved[key] || {};
    result[key] = {
      label: def.label,
      description: def.description,
      enabled: custom.enabled !== undefined ? Boolean(custom.enabled) : def.enabled,
      template: custom.template || def.template,
    };
  }
  return result;
}

async function sendViaProvider(provider: string, fields: any, to: string, message: string): Promise<void> {
  const phone = normalizePhone(to);
  if (!phone) throw new Error("Número de destino inválido.");

  if (provider === "zapi") {
    const url = `https://api.z-api.io/instances/${fields.instance}/token/${fields.token}/send-text`;
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (fields.clientToken) headers["Client-Token"] = fields.clientToken;
    const res = await fetch(url, { method: "POST", headers, body: JSON.stringify({ phone, message }) });
    if (!res.ok) throw new Error(`Z-API: ${await res.text()}`);
    return;
  }

  if (provider === "evolution") {
    const base = (fields.baseUrl || "").replace(/\/+$/, "");
    const url = `${base}/message/sendText/${fields.instance}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: fields.apiKey || "" },
      body: JSON.stringify({ number: phone, text: message }),
    });
    if (!res.ok) throw new Error(`Evolution: ${await res.text()}`);
    return;
  }

  if (provider === "360dialog") {
    const res = await fetch("https://waba-v2.360dialog.io/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", "D360-API-KEY": fields.apiKey || "" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: phone,
        type: "text",
        text: { body: message },
      }),
    });
    if (!res.ok) throw new Error(`360dialog: ${await res.text()}`);
    return;
  }

  if (provider === "twilio") {
    const url = `https://api.twilio.com/2010-04-01/Accounts/${fields.accountSid}/Messages.json`;
    const auth = btoa(`${fields.accountSid}:${fields.authToken}`);
    const form = new URLSearchParams({
      From: `whatsapp:${fields.fromNumber}`,
      To: `whatsapp:+${phone}`,
      Body: message,
    });
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Authorization: `Basic ${auth}` },
      body: form,
    });
    if (!res.ok) throw new Error(`Twilio: ${await res.text()}`);
    return;
  }

  throw new Error("Nenhum provedor de WhatsApp configurado.");
}

async function resolveContact(admin: any, phoneRaw: any, name: string, storeCode: string): Promise<any> {
  const digits = normalizePhone(phoneRaw);
  if (!digits) return null;

  const variants = [digits, `+${digits}`];
  const { data: found } = await admin
    .from("contacts")
    .select("id, store_code")
    .in("phone", variants)
    .limit(1);

  const hit = Array.isArray(found) && found.length > 0 ? found[0] : null;
  if (hit) return hit;

  const { data: created } = await admin
    .from("contacts")
    .insert({
      name: name || `WhatsApp +${digits}`,
      phone: `+${digits}`,
      plataforma: "CRM,WhatsApp",
      canal: "WhatsApp",
      contact_type: "cliente",
      source: "whatsapp",
      status: "ativo",
      external_source: "whatsapp",
      external_id: digits,
      store_code: storeCode || "moto",
    })
    .select("id, store_code")
    .maybeSingle();

  return created || null;
}

async function logWhatsAppMessage(admin: any, payload: any): Promise<void> {
  try {
    await admin.from("crm_interactions").insert({
      contact_id: payload.contactId,
      type: "whatsapp",
      content: payload.message,
      direction: payload.direction,
      phone: payload.phone || null,
      read_at: payload.direction === "out" ? new Date().toISOString() : null,
      external_source: "whatsapp",
      external_id: payload.externalId || null,
      store_code: payload.storeCode || "moto",
    });
  } catch {
    // registro da conversa é best-effort: nunca derruba o envio
  }
}

function normalizeInbound(body: any) {
  if (body.phone && (body.text || body.message)) {
    const text = body.text || {};
    return {
      phone: String(body.phone),
      name: String(body.senderName || body.name || ""),
      message: String(text.message || body.message || ""),
      externalId: String(body.messageId || ""),
    };
  }
  const data = body.data || {};
  const key = data.key || {};
  if (key.remoteJid) {
    const msg = data.message || {};
    const ext = msg.extendedTextMessage || {};
    return {
      phone: String(key.remoteJid || ""),
      name: String(data.pushName || ""),
      message: String(msg.conversation || ext.text || ""),
      externalId: String(key.id || ""),
    };
  }
  if (body.From) {
    return {
      phone: String(body.From).replace("whatsapp:", ""),
      name: String(body.ProfileName || ""),
      message: String(body.Body || ""),
      externalId: String(body.MessageSid || ""),
    };
  }
  return {
    phone: String(body.phone || body.from || ""),
    name: String(body.name || ""),
    message: String(body.message || body.body || body.text || ""),
    externalId: String(body.externalId || body.id || ""),
  };
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const url = new URL(req.url);
  const queryAction = url.searchParams.get("action") || "";
  let body: any = {};
  if (req.method === "POST") {
    try {
      body = ((await req.json()) as any) || {};
    } catch {
      body = {};
    }
  }

  try {
    const admin = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const action = String(body.action || queryAction);

    if (action === "webhook") {
      const cfg = await getConfig(admin);
      const provided = String(body.token || url.searchParams.get("token") || "");
      if (!cfg.token || provided !== cfg.token) {
        return json({ ok: false, error: "Token do webhook inválido." }, 401);
      }
      const inbound = normalizeInbound(body);
      if (!inbound.phone || !inbound.message) {
        return json({ ok: true, ignored: true });
      }

      const digits = normalizePhone(inbound.phone);
      const storeCode = String(body.storeCode || "moto");
      const contact = await resolveContact(admin, inbound.phone, inbound.name, storeCode);

      await logWhatsAppMessage(admin, {
        contactId: contact ? contact.id : null,
        phone: `+${digits}`,
        message: inbound.message,
        direction: "in",
        storeCode: (contact && contact.store_code) || storeCode,
        externalId: inbound.externalId,
      });

      return json({ ok: true });
    }

    const authClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const token = (req.headers.get("Authorization") || "").replace("Bearer ", "").trim();
    if (!token) return json({ error: "Não autorizado." }, 401);
    const { data: userData, error: userErr } = await authClient.auth.getUser(token);
    if (userErr || !userData || !userData.user) return json({ error: "Não autorizado." }, 401);
    const { data: profile } = await admin
      .from("contacts")
      .select("role")
      .eq("user_id", userData.user.id)
      .maybeSingle();
    if (!profile || profile.role !== "admin") {
      return json({ error: "Acesso restrito a administradores." }, 403);
    }

    const webhookUrl = `${SUPABASE_URL}/functions/v1/whatsapp?action=webhook`;

    if (action === "providers") {
      return json({ ok: true, providers: PROVIDERS });
    }

    if (action === "get_config") {
      const cfg = await getConfig(admin);
      return json({
        ok: true,
        provider: cfg.provider,
        phone: cfg.phone,
        enabled: cfg.enabled,
        hasToken: !!cfg.token,
        webhookUrl,
        token: cfg.token,
      });
    }

    if (action === "save_config") {
      const provider = String(body.provider || "none");
      await setSetting(admin, SETTING_KEYS.provider, provider);
      await setSetting(admin, SETTING_KEYS.phone, String(body.phone || ""));
      await setSetting(admin, SETTING_KEYS.enabled, body.enabled === true ? "true" : "false");

      const existingToken = await getSetting(admin, SETTING_KEYS.token);
      if (!existingToken) {
        await setSetting(admin, SETTING_KEYS.token, crypto.randomUUID().replace(/-/g, ""));
      }

      const fieldsRaw = await getSetting(admin, SETTING_KEYS.fields);
      let current: Record<string, string> = {};
      if (fieldsRaw) {
        try {
          current = JSON.parse(fieldsRaw) as Record<string, string>;
        } catch {
          current = {};
        }
      }
      const incoming = (body.fields as Record<string, string>) || {};
      for (const key of Object.keys(incoming)) {
        const v = incoming[key];
        if (v !== undefined && v !== null && v !== "••••••••") current[key] = String(v);
      }
      await setSetting(admin, SETTING_KEYS.fields, JSON.stringify(current));

      return json({ ok: true });
    }

    if (action === "test") {
      const cfg = await getConfig(admin);
      const spec = PROVIDERS.find((p) => p.key === cfg.provider);
      if (!spec) return json({ ok: false, error: "Selecione um provedor." }, 400);
      const missing = spec.fields
        .filter((f) => f.required && !cfg.fields[f.key])
        .map((f) => f.label);
      if (missing.length > 0) {
        return json({ ok: false, error: `Campos faltando: ${missing.join(", ")}` }, 400);
      }
      return json({ ok: true, message: `Configuração da ${spec.name} parece completa.` });
    }

    if (action === "connect_qr") {
      const cfg = await getConfig(admin);

      if (cfg.provider === "zapi") {
        if (!cfg.fields.instance || !cfg.fields.token) {
          return json({ ok: false, error: "Preencha Instance ID e Token da Z-API." }, 400);
        }
        const headers: Record<string, string> = {};
        if (cfg.fields.clientToken) headers["Client-Token"] = cfg.fields.clientToken;
        const res = await fetch(
          `https://api.z-api.io/instances/${cfg.fields.instance}/token/${cfg.fields.token}/qr-image`,
          { headers }
        );
        const text = await res.text();
        if (!res.ok) return json({ ok: false, error: `Z-API: ${text}` }, 400);
        let qr = String(text || "").trim();
        try {
          const parsed = JSON.parse(text) as any;
          qr = String(parsed.value || parsed.qr || parsed.base64 || "");
        } catch {
          // a Z-API também pode devolver a imagem direto
        }
        if (qr && qr.indexOf("data:") !== 0) qr = `data:image/png;base64,${qr}`;
        return json({ ok: true, qr });
      }

      if (cfg.provider === "evolution") {
        const base = (cfg.fields.baseUrl || "").replace(/\/+$/, "");
        if (!base || !cfg.fields.instance) {
          return json({ ok: false, error: "Preencha a URL da Evolution e a instância." }, 400);
        }
        const res = await fetch(`${base}/instance/connect/${cfg.fields.instance}`, {
          headers: { apikey: cfg.fields.apiKey || "" },
        });
        const text = await res.text();
        if (!res.ok) return json({ ok: false, error: `Evolution: ${text}` }, 400);
        let payload: any = {};
        try {
          payload = JSON.parse(text);
        } catch {
          payload = {};
        }
        const qrObj = payload.qrcode || {};
        const b64 = String(payload.base64 || qrObj.base64 || "");
        const code = String(payload.code || qrObj.code || "");
        return json({
          ok: true,
          qr: b64 ? (b64.indexOf("data:") === 0 ? b64 : `data:image/png;base64,${b64}`) : "",
          code,
        });
      }

      return json({ ok: false, error: "Este provedor não usa QR Code (é oficial)." }, 400);
    }

    if (action === "test_send") {
      const cfg = await getConfig(admin);
      if (cfg.provider === "none") return json({ ok: false, error: "Configure um provedor de WhatsApp." }, 400);
      const to = String(body.to || "");
      const message =
        String(body.message || "") ||
        "Teste de conexão do WhatsApp — se você recebeu esta mensagem, a integração está funcionando.";
      if (!to) return json({ ok: false, error: "Informe o número de destino." }, 400);

      await sendViaProvider(cfg.provider, cfg.fields, to, message);
      const contact = await resolveContact(admin, to, String(body.name || ""), String(body.storeCode || "moto"));
      await logWhatsAppMessage(admin, {
        contactId: contact ? contact.id : null,
        phone: `+${normalizePhone(to)}`,
        message,
        direction: "out",
        storeCode: (contact && contact.store_code) || String(body.storeCode || "moto"),
      });
      return json({ ok: true });
    }

    if (action === "events") {
      const events = await getEventsConfig(admin);
      return json({ ok: true, events });
    }

    if (action === "save_events") {
      const incoming = (body.events as Record<string, any>) || {};
      const current = await getEventsConfig(admin);
      const next: Record<string, any> = {};
      for (const key of Object.keys(EVENT_DEFAULTS)) {
        const item = incoming[key] || {};
        next[key] = {
          enabled: item.enabled !== undefined ? Boolean(item.enabled) : current[key].enabled,
          template: item.template || current[key].template,
        };
      }
      await setSetting(admin, SETTING_KEYS.events, JSON.stringify(next));
      return json({ ok: true });
    }

    if (action === "notify") {
      const eventKey = String(body.event || "");
      const events = await getEventsConfig(admin);
      const ev = events[eventKey];
      if (!ev) return json({ ok: false, error: "Evento desconhecido." }, 400);
      if (!ev.enabled) return json({ ok: true, skipped: "Evento desativado." });

      const cfg = await getConfig(admin);
      if (cfg.provider === "none" || !cfg.enabled) {
        return json({ ok: true, skipped: "WhatsApp não conectado." });
      }

      const to = String(body.to || "");
      if (!normalizePhone(to)) return json({ ok: true, skipped: "Sem telefone." });

      const context = (body.context as Record<string, string>) || {};
      const message = renderTemplate(ev.template, {
        nome: String(body.name || "cliente"),
        loja: String(context.loja || "nossa loja"),
        ref: String(context.ref || ""),
        valor: String(context.valor || ""),
        vencimento: String(context.vencimento || ""),
        extra: String(context.extra || ""),
      });

      try {
        await sendViaProvider(cfg.provider, cfg.fields, to, message);
      } catch (e) {
        return json({ ok: false, error: e instanceof Error ? e.message : "Falha ao enviar." }, 400);
      }

      const contact = await resolveContact(admin, to, String(body.name || ""), String(body.storeCode || "moto"));
      await logWhatsAppMessage(admin, {
        contactId: contact ? contact.id : null,
        phone: `+${normalizePhone(to)}`,
        message,
        direction: "out",
        storeCode: (contact && contact.store_code) || String(body.storeCode || "moto"),
      });

      return json({ ok: true, message });
    }

    if (action === "threads") {
      const storeCode = body.storeCode ? String(body.storeCode) : "";
      let query = admin
        .from("crm_interactions")
        .select("id, contact_id, content, direction, phone, read_at, created_at")
        .eq("type", "whatsapp")
        .order("created_at", { ascending: false })
        .limit(800);
      if (storeCode) query = query.eq("store_code", storeCode);

      const { data: rows, error } = await query;
      if (error) return json({ error: error.message }, 500);

      const list = (rows || []) as any[];
      const grouped = new Map<number, any>();

      for (const row of list) {
        const contactId = Number(row.contact_id);
        if (!Number.isFinite(contactId)) continue;
        const isUnread = String(row.direction || "in") === "in" && !row.read_at;
        const current = grouped.get(contactId);
        if (!current) {
          grouped.set(contactId, {
            contactId,
            lastMessage: String(row.content || ""),
            lastAt: String(row.created_at || ""),
            direction: String(row.direction || "in"),
            phone: String(row.phone || ""),
            unread: isUnread ? 1 : 0,
          });
        } else if (isUnread) {
          current.unread += 1;
        }
      }

      const ids = Array.from(grouped.keys());
      let contactRows: any[] = [];
      if (ids.length > 0) {
        const { data: contactsData } = await admin
          .from("contacts")
          .select("id, name, phone, contact_type")
          .in("id", ids);
        contactRows = (contactsData || []) as any[];
      }
      const contactMap = new Map<number, any>();
      contactRows.forEach((c) => contactMap.set(Number(c.id), c));

      const conversations = Array.from(grouped.values()).map((g) => {
        const c = contactMap.get(g.contactId) || {};
        return {
          contactId: g.contactId,
          lastMessage: g.lastMessage,
          lastAt: g.lastAt,
          direction: g.direction,
          unread: g.unread,
          name: String(c.name || `Contato #${g.contactId}`),
          phone: String(c.phone || g.phone || ""),
          contactType: String(c.contact_type || "cliente"),
        };
      });

      conversations.sort((a, b) => new Date(b.lastAt).getTime() - new Date(a.lastAt).getTime());
      const totalUnread = conversations.reduce((sum, c) => sum + c.unread, 0);
      return json({ ok: true, conversations, totalUnread });
    }

    if (action === "thread") {
      const contactId = Number(body.contactId);
      if (!Number.isFinite(contactId) || contactId <= 0) {
        return json({ error: "Contato inválido." }, 400);
      }
      const { data: messages, error } = await admin
        .from("crm_interactions")
        .select("id, content, direction, created_at, read_at")
        .eq("type", "whatsapp")
        .eq("contact_id", contactId)
        .order("created_at", { ascending: true })
        .limit(300);
      if (error) return json({ error: error.message }, 500);

      if (body.markRead !== false) {
        await admin
          .from("crm_interactions")
          .update({ read_at: new Date().toISOString() })
          .eq("type", "whatsapp")
          .eq("contact_id", contactId)
          .eq("direction", "in")
          .is("read_at", null);
      }

      return json({ ok: true, messages: messages || [] });
    }

    if (action === "mark_read") {
      const contactId = Number(body.contactId);
      if (Number.isFinite(contactId) && contactId > 0) {
        await admin
          .from("crm_interactions")
          .update({ read_at: new Date().toISOString() })
          .eq("type", "whatsapp")
          .eq("contact_id", contactId)
          .eq("direction", "in")
          .is("read_at", null);
      }
      return json({ ok: true });
    }

    if (action === "send") {
      const cfg = await getConfig(admin);
      if (cfg.provider === "none") return json({ ok: false, error: "Configure um provedor de WhatsApp." }, 400);
      const to = String(body.to || "");
      const message = String(body.message || "");
      if (!to || !message) return json({ ok: false, error: "Informe o número e a mensagem." }, 400);

      await sendViaProvider(cfg.provider, cfg.fields, to, message);

      let contactId: number | null = body.contactId != null ? Number(body.contactId) : null;
      let storeCode = String(body.storeCode || "moto");
      if (contactId === null) {
        const contact = await resolveContact(admin, to, String(body.name || ""), storeCode);
        if (contact) {
          contactId = Number(contact.id);
          storeCode = contact.store_code || storeCode;
        }
      }

      await logWhatsAppMessage(admin, {
        contactId,
        phone: `+${normalizePhone(to)}`,
        message,
        direction: "out",
        storeCode,
      });

      return json({ ok: true });
    }

    return json({ error: "Ação desconhecida." }, 400);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Erro interno." }, 500);
  }
});
