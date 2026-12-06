import { useEffect, useMemo, useState } from 'react';
import { useRecovery } from '@/hooks/useRecovery';
import { useCrmContacts } from '@/hooks/useCrm';
import { useB2B } from '@/hooks/useB2B';
import {
  NO_CHANNEL_LABEL,
  loadPurchaseChannelMetas,
  type PurchaseChannelMeta,
} from '@/lib/purchaseChannels';

/**
 * CADASTRO ÚNICO DE CLIENTES.
 *
 * Junta as três origens de cliente do sistema numa lista só:
 *  - Loja: quem criou conta no site (com pedidos/carrinho)
 *  - CRM: contatos do tipo cliente/lead
 *  - B2B / Atacado: clientes atacadistas com tabela de preço
 *
 * Cada cliente pode estar ligado a um canal (Mercado Livre, Shopee, site...)
 * e sempre tem país e moeda — herdados do canal ou informados no cadastro.
 */

export type CustomerOrigin = 'loja' | 'crm' | 'b2b';

export interface UnifiedCustomer {
  key: string;
  origin: CustomerOrigin;
  sourceId: number | string;
  name: string;
  email: string;
  phone: string;
  document: string;
  city: string;
  state: string;
  country: string;
  currency: string;
  channelKey: string;
  channelName: string;
  status: string;
  createdAt: string;
  orderCount: number;
  orderTotal: number;
  hasCart: boolean;
}

export const ORIGIN_LABELS: Record<CustomerOrigin, string> = {
  loja: 'Loja',
  crm: 'CRM',
  b2b: 'B2B',
};

export const ORIGIN_STYLES: Record<CustomerOrigin, string> = {
  loja: 'bg-primary-100 text-primary-700',
  crm: 'bg-secondary-100 text-secondary-800',
  b2b: 'bg-accent-100 text-accent-800',
};

export function useUnifiedCustomers() {
  const recovery = useRecovery();
  const crm = useCrmContacts();
  const b2b = useB2B();
  const [channels, setChannels] = useState<PurchaseChannelMeta[]>([]);

  useEffect(() => {
    b2b.loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let alive = true;
    loadPurchaseChannelMetas()
      .then((list) => {
        if (alive) setChannels(list);
      })
      .catch(() => {
        if (alive) setChannels([]);
      });
    return () => {
      alive = false;
    };
  }, []);

  const channelName = useMemo(() => {
    return (key?: string | null): string => {
      if (!key) return NO_CHANNEL_LABEL;
      return channels.find((c) => c.id === key)?.name || key;
    };
  }, [channels]);

  const customers = useMemo<UnifiedCustomer[]>(() => {
    const store: UnifiedCustomer[] = recovery.customers.map((c) => ({
      key: `loja:${c.id}`,
      origin: 'loja',
      sourceId: c.id,
      name: c.name || 'Sem nome',
      email: c.email || '',
      phone: c.phone || '',
      document: c.cpf || '',
      city: c.city || '',
      state: c.state || '',
      country: 'Brasil',
      currency: 'BRL',
      channelKey: '',
      channelName: NO_CHANNEL_LABEL,
      status: 'ativo',
      createdAt: c.created_at || '',
      orderCount: c.orderCount,
      orderTotal: c.orderTotal,
      hasCart: c.hasCart,
    }));

    const crmList: UnifiedCustomer[] = crm.contacts
      .filter((c) => c.contact_type !== 'fornecedor')
      .map((c) => ({
        key: `crm:${c.id}`,
        origin: 'crm',
        sourceId: c.id,
        name: c.name || 'Sem nome',
        email: c.email || '',
        phone: c.phone || '',
        document: '',
        city: c.city || '',
        state: c.state || '',
        country: c.country || 'Brasil',
        currency: c.currency || 'BRL',
        channelKey: c.channel_key || '',
        channelName: channelName(c.channel_key),
        status: c.status || 'ativo',
        createdAt: c.created_at || '',
        orderCount: 0,
        orderTotal: 0,
        hasCart: false,
      }));

    const b2bList: UnifiedCustomer[] = b2b.customers.map((c) => ({
      key: `b2b:${c.id}`,
      origin: 'b2b',
      sourceId: c.id,
      name: c.name || 'Sem nome',
      email: c.email || '',
      phone: c.phone || '',
      document: c.document || '',
      city: c.city || '',
      state: c.state || '',
      country: c.country || 'Brasil',
      currency: c.currency || 'BRL',
      channelKey: c.channel_key || '',
      channelName: channelName(c.channel_key),
      status: c.status || 'active',
      createdAt: '',
      orderCount: 0,
      orderTotal: 0,
      hasCart: false,
    }));

    return [...store, ...crmList, ...b2bList];
  }, [recovery.customers, crm.contacts, b2b.customers, channelName]);

  const loading = recovery.loading || crm.loading || b2b.loading;
  const error = recovery.error || crm.error || b2b.error || null;

  const refetch = () => {
    recovery.refetch();
    crm.refetch();
    b2b.loadAll();
  };

  const countries = useMemo(() => {
    const set = new Set<string>();
    customers.forEach((c) => {
      if (c.country) set.add(c.country);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [customers]);

  const currencies = useMemo(() => {
    const set = new Set<string>();
    customers.forEach((c) => {
      if (c.currency) set.add(c.currency);
    });
    return Array.from(set).sort();
  }, [customers]);

  const channelsInUse = useMemo(() => {
    const set = new Set<string>();
    customers.forEach((c) => {
      if (c.channelKey) set.add(c.channelKey);
    });
    return Array.from(set)
      .map((key) => ({ key, name: channelName(key) }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }, [customers, channelName]);

  const stats = useMemo(() => {
    const byOrigin = {
      loja: customers.filter((c) => c.origin === 'loja').length,
      crm: customers.filter((c) => c.origin === 'crm').length,
      b2b: customers.filter((c) => c.origin === 'b2b').length,
    };
    const noChannel = customers.filter((c) => !c.channelKey).length;
    const withOrders = customers.filter((c) => c.orderCount > 0).length;
    return { total: customers.length, byOrigin, noChannel, withOrders };
  }, [customers]);

  return {
    customers,
    channels,
    channelsInUse,
    countries,
    currencies,
    stats,
    loading,
    error,
    refetch,
    channelName,
  };
}