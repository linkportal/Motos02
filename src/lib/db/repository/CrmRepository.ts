import { BaseRepository } from '@/lib/db/repository/BaseRepository';
import type { IDataTransport } from '@/lib/db/transport/IDataTransport';
import type { CrmContact, CrmDeal, CrmTask, CrmInteraction, CrmStage } from '@/types/crm';

export interface ContactInput {
  contact_type: string;
  name: string;
  phone?: string;
  email?: string;
  company?: string;
  city?: string;
  state?: string;
  country?: string;
  address?: string;
  status?: string;
  notes?: string;
  /** Canal do contato — guardado à parte (não é coluna da tabela). */
  channel_key?: string;
  /** Moeda do contato — guardada à parte (não é coluna da tabela). */
  currency?: string;
}

/**
 * CrmRepository — encapsula todos os dados do CRM.
 * Polimorfismo: herda BaseRepository mas especializa operações complexas.
 */
export class CrmRepository {
  private transport: IDataTransport;

  constructor(transport: IDataTransport) {
    this.transport = transport;
  }

  // === Contacts ===
  async getContacts(storeCode?: string): Promise<CrmContact[]> {
    const rows = (await this.transport.selectAll('contacts', {
      ...(storeCode ? { eq: { store_code: storeCode } } : {}),
      order: 'name',
      ascending: true,
    })) as Record<string, unknown>[];
    return rows.filter((r) => String(r.plataforma || '').toLowerCase().includes('crm')) as unknown as CrmContact[];
  }

  async addContact(input: ContactInput, storeCode?: string): Promise<unknown> {
    const { channel_key, currency, ...contact } = input;
    void channel_key;
    void currency;
    return this.transport.insert('contacts', {
      ...contact,
      plataforma: 'CRM',
      canal: input.channel_key || '',
      status: input.status || 'ativo',
      store_code: storeCode || 'moto',
    });
  }

  async updateContact(id: number, input: Partial<ContactInput>): Promise<unknown> {
    const { channel_key, currency, ...contact } = input;
    void currency;
    const patch: Record<string, unknown> = { ...contact, updated_at: new Date().toISOString() };
    if (channel_key !== undefined) patch.canal = channel_key || '';
    return this.transport.update('contacts', patch, { id });
  }

  async deleteContact(id: number): Promise<unknown> {
    return this.transport.delete('contacts', { id });
  }

  async syncContacts(storeCode?: string): Promise<{ inserted: number; linked: number }> {
    const [orders, suppliers, existing] = await Promise.all([
      this.transport.selectAll('order_headers', {
        ...(storeCode ? { eq: { store_code: storeCode } } : {}),
        order: 'created_at',
        ascending: false,
      }),
      this.transport.selectAll('suppliers', { eq: { ...(storeCode ? { store_code: storeCode } : {}), active: true } }),
      this.transport.selectAll('contacts', {
        ...(storeCode ? { eq: { store_code: storeCode } } : {}),
      }),
    ]);

    const existingContacts = (existing as (CrmContact & { plataforma?: string })[]).filter((c) =>
      String(c.plataforma || '').toLowerCase().includes('crm')
    );
    const emailSet = new Set(existingContacts.filter((c) => c.email).map((c) => c.email!.toLowerCase()));
    const phoneSet = new Set(existingContacts.filter((c) => c.phone).map((c) => c.phone!.replace(/\D/g, '')));
    const supplierSet = new Set(existingContacts.filter((c) => c.linked_supplier_id).map((c) => String(c.linked_supplier_id)));

    const toInsert: Record<string, unknown>[] = [];
    const toLinkSupplier: { id: number; linked_supplier_id: number }[] = [];

    for (const s of suppliers as Record<string, unknown>[]) {
      if (supplierSet.has(String(s.id))) continue;
      const match = existingContacts.find(
        (c) =>
          (s.contact_email as string && c.email && c.email.toLowerCase() === (s.contact_email as string).toLowerCase()) ||
          (s.contact_phone as string && c.phone && c.phone.replace(/\D/g, '') === (s.contact_phone as string).replace(/\D/g, ''))
      );
      if (match) {
        toLinkSupplier.push({ id: match.id, linked_supplier_id: s.id as number });
      } else {
        toInsert.push({
          contact_type: 'fornecedor',
          plataforma: 'CRM',
          name: s.name as string,
          phone: (s.contact_phone as string) || null,
          email: (s.contact_email as string) || null,
          company: s.name as string,
          source: 'supplier',
          status: 'ativo',
          notes: 'Fornecedor vinculado ao cadastro de fornecedores.',
          linked_supplier_id: s.id as number,
          store_code: storeCode || 'moto',
        });
      }
    }

    for (const o of orders as Record<string, unknown>[]) {
      const r = (o.recipient as Record<string, string>) || {};
      const name = (r.name || '').trim();
      const email = (r.email || '').trim();
      const phone = (r.phone || '').trim();
      if (!name && !email && !phone) continue;
      const phoneDigits = phone.replace(/\D/g, '');
      if (email && emailSet.has(email.toLowerCase())) continue;
      if (phoneDigits && phoneSet.has(phoneDigits)) continue;
      if (email) emailSet.add(email.toLowerCase());
      if (phoneDigits) phoneSet.add(phoneDigits);
      toInsert.push({
        contact_type: 'cliente',
        plataforma: 'CRM',
        name: name || email || phone,
        phone: phone || null,
        email: email || null,
        city: r.city || null,
        state: r.state || null,
        country: r.country || 'Brasil',
        address: r.address || null,
        source: 'order',
        status: 'ativo',
        notes: 'Cliente importado automaticamente dos pedidos da loja.',
        store_code: storeCode || 'moto',
      });
    }

    if (toInsert.length > 0) {
      await this.transport.insert('contacts', toInsert);
    }
    for (const u of toLinkSupplier) {
      await this.transport.update('contacts', { linked_supplier_id: u.linked_supplier_id }, { id: u.id });
    }

    return { inserted: toInsert.length, linked: toLinkSupplier.length };
  }

  // === Pipeline ===
  async getStages(storeCode?: string): Promise<CrmStage[]> {
    return (await this.transport.selectAll('crm_pipeline_stages', {
      ...(storeCode ? { eq: { store_code: storeCode } } : {}),
      order: 'sort_order',
      ascending: true,
    })) as CrmStage[];
  }

  async getDeals(storeCode?: string): Promise<CrmDeal[]> {
    const [deals, contacts, stages] = await Promise.all([
      this.transport.selectAll('crm_deals', {
        ...(storeCode ? { eq: { store_code: storeCode } } : {}),
        order: 'created_at',
        ascending: false,
      }),
      this.transport.selectAll('contacts', {
        ...(storeCode ? { eq: { store_code: storeCode } } : {}),
      }),
      this.transport.selectAll('crm_pipeline_stages', {
        ...(storeCode ? { eq: { store_code: storeCode } } : {}),
      }),
    ]);

    const contactMap = new Map<number, Record<string, unknown>>();
    for (const c of contacts as Record<string, unknown>[]) {
      contactMap.set(c.id as number, c);
    }
    const stageMap = new Map<number, Record<string, unknown>>();
    for (const s of stages as Record<string, unknown>[]) {
      stageMap.set(s.id as number, s);
    }

    return (deals as Record<string, unknown>[]).map((d) => ({
      ...d,
      contact: contactMap.get(d.contact_id as number) || null,
      stage: stageMap.get(d.stage_id as number) || null,
    })) as CrmDeal[];
  }

  // === Tasks ===
  async getTasks(storeCode?: string): Promise<CrmTask[]> {
    const [tasks, contacts] = await Promise.all([
      this.transport.selectAll('crm_tasks', {
        ...(storeCode ? { eq: { store_code: storeCode } } : {}),
        order: 'due_date',
        ascending: true,
      }),
      this.transport.selectAll('contacts', {
        ...(storeCode ? { eq: { store_code: storeCode } } : {}),
      }),
    ]);

    const contactMap = new Map<number, Record<string, unknown>>();
    for (const c of contacts as Record<string, unknown>[]) {
      contactMap.set(c.id as number, c);
    }

    return (tasks as Record<string, unknown>[]).map((t) => ({
      ...t,
      contact: contactMap.get(t.contact_id as number) || null,
    })) as CrmTask[];
  }

  // === Interactions ===
  async getInteractions(contactId: number): Promise<CrmInteraction[]> {
    return (await this.transport.selectAll('crm_interactions', {
      eq: { contact_id: contactId },
      order: 'created_at',
      ascending: false,
    })) as CrmInteraction[];
  }

  async getTasksForContact(contactId: number): Promise<CrmTask[]> {
    return (await this.transport.selectAll('crm_tasks', {
      eq: { contact_id: contactId },
      order: 'due_date',
      ascending: true,
    })) as CrmTask[];
  }

  async getDealsForContact(contactId: number): Promise<CrmDeal[]> {
    return (await this.transport.selectAll('crm_deals', {
      eq: { contact_id: contactId },
      order: 'created_at',
      ascending: false,
    })) as CrmDeal[];
  }
}