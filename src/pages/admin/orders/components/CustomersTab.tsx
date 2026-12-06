import { useMemo, useState } from 'react';
import DataTable, { type Column } from '@/components/feature/DataTable';
import { refColumn } from '@/components/feature/RefColumn';
import { buildWhatsAppLink } from '@/utils/whatsapp';
import { formatBRL } from '@/types/crm';
import { buildCustomerMessage, timeAgo, type RecoveryCustomer } from '@/hooks/useRecovery';

interface CustomersTabProps {
  customers: RecoveryCustomer[];
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
}

type CustomerFilter = 'all' | 'cart' | 'orders';

export default function CustomersTab({ customers, loading, error, onRefresh }: CustomersTabProps) {
  const [filter, setFilter] = useState<CustomerFilter>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    let result = customers;
    if (filter === 'cart') result = result.filter((c) => c.hasCart);
    if (filter === 'orders') result = result.filter((c) => c.orderCount > 0);
    return result;
  }, [customers, filter]);

  const withCart = customers.filter((c) => c.hasCart).length;
  const withOrders = customers.filter((c) => c.orderCount > 0).length;
  const orderTotal = customers.reduce((s, c) => s + c.orderTotal, 0);

  const handleCopy = async (customer: RecoveryCustomer) => {
    try {
      await navigator.clipboard.writeText(buildCustomerMessage(customer));
      setCopiedId(customer.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setCopiedId(null);
    }
  };

  const FILTER_OPTIONS: { value: CustomerFilter; label: string }[] = [
    { value: 'all', label: 'Todos' },
    { value: 'cart', label: 'Com carrinho ativo' },
    { value: 'orders', label: 'Com pedidos' },
  ];

  const columns: Column<RecoveryCustomer>[] = [
    refColumn<RecoveryCustomer>((c) => c.id),
    {
      key: 'name',
      label: 'Cliente',
      sortable: true,
      sortValue: (c) => c.name || '',
      render: (c) => (
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-primary-100 flex items-center justify-center flex-shrink-0">
            <i className="ri-user-line text-primary-600 text-sm"></i>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-sm font-semibold text-foreground-800 truncate max-w-[180px]">{c.name || 'Sem nome'}</p>
              {c.hasCart && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-semibold bg-accent-100 text-accent-700 whitespace-nowrap">
                  <span className="w-2 h-2 flex items-center justify-center"><i className="ri-shopping-cart-line"></i></span>
                  Carrinho
                </span>
              )}
            </div>
            <p className="text-[10px] text-foreground-400">{c.email || 'Sem e-mail'}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'created_at',
      label: 'Cadastro',
      sortable: true,
      sortValue: (c) => new Date(c.created_at).getTime(),
      render: (c) => (
        <div>
          <p className="text-xs text-foreground-600 whitespace-nowrap">{new Date(c.created_at).toLocaleDateString('pt-BR')}</p>
          <p className="text-[10px] text-foreground-400">cadastrado {timeAgo(c.created_at)}</p>
        </div>
      ),
    },
    {
      key: 'city',
      label: 'Localização',
      sortable: true,
      sortValue: (c) => c.city || '',
      render: (c) => (
        <div>
          <p className="text-xs text-foreground-600">{c.city || '—'}{c.state ? `, ${c.state}` : ''}</p>
          {c.phone && <p className="text-[10px] text-foreground-400">{c.phone}</p>}
        </div>
      ),
    },
    {
      key: 'orderCount',
      label: 'Pedidos',
      sortable: true,
      sortValue: (c) => c.orderCount,
      align: 'right',
      render: (c) => (
        <div>
          <p className="text-sm font-semibold text-foreground-800">{c.orderCount}</p>
          {c.orderCount > 0 && <p className="text-[10px] text-foreground-400 whitespace-nowrap">{formatBRL(c.orderTotal)}</p>}
        </div>
      ),
    },
    {
      key: 'actions',
      label: '',
      align: 'right',
      render: (c) => {
        const waLink = c.phone ? buildWhatsAppLink(c.phone, buildCustomerMessage(c)) : '';
        return (
          <div className="flex items-center justify-end gap-1.5">
            {waLink ? (
              <a href={waLink} target="_blank" rel="noopener noreferrer" className="w-8 h-8 rounded-lg bg-green-500 hover:bg-green-600 flex items-center justify-center transition-colors cursor-pointer" title="Enviar WhatsApp">
                <i className="ri-whatsapp-line text-white text-sm"></i>
              </a>
            ) : (
              <span className="w-8 h-8 rounded-lg bg-background-100 flex items-center justify-center opacity-40 cursor-not-allowed" title="Sem telefone">
                <i className="ri-whatsapp-line text-foreground-500 text-sm"></i>
              </span>
            )}
            <button onClick={() => handleCopy(c)} className="w-8 h-8 rounded-lg hover:bg-background-200 flex items-center justify-center transition-colors cursor-pointer" title={copiedId === c.id ? 'Mensagem copiada!' : 'Copiar mensagem'}>
              <i className={`${copiedId === c.id ? 'ri-check-line text-green-600' : 'ri-file-copy-line'} text-foreground-500 text-sm`}></i>
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <div>
      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="w-10 h-10 rounded-lg bg-primary-100 flex items-center justify-center">
              <i className="ri-user-star-line text-primary-600 text-lg"></i>
            </span>
          </div>
          <p className="font-heading font-bold text-2xl text-foreground-900">{customers.length}</p>
          <p className="text-xs text-foreground-500">Clientes Cadastrados</p>
        </div>
        <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="w-10 h-10 rounded-lg bg-accent-100 flex items-center justify-center">
              <i className="ri-shopping-cart-line text-accent-600 text-lg"></i>
            </span>
          </div>
          <p className="font-heading font-bold text-2xl text-foreground-900">
            {withCart}
            <span className="text-sm font-medium text-foreground-400 ml-2">carrinho</span>
          </p>
          <p className="text-xs text-foreground-500">{withOrders} já fizeram pedidos</p>
        </div>
        <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="w-10 h-10 rounded-lg bg-secondary-100 flex items-center justify-center">
              <i className="ri-money-dollar-circle-line text-secondary-600 text-lg"></i>
            </span>
          </div>
          <p className="font-heading font-bold text-2xl text-foreground-900">{formatBRL(orderTotal)}</p>
          <p className="text-xs text-foreground-500">Total em Pedidos</p>
        </div>
      </div>

      {error ? (
        <div className="text-center py-20">
          <span className="w-12 h-12 flex items-center justify-center mx-auto mb-4">
            <i className="ri-error-warning-line text-3xl text-foreground-300"></i>
          </span>
          <p className="text-sm text-foreground-500 mb-4">{error}</p>
          <button onClick={onRefresh} className="px-4 py-2 bg-primary-500 text-background-50 text-sm rounded-lg cursor-pointer whitespace-nowrap">Tentar Novamente</button>
        </div>
      ) : (
        <DataTable
          columns={columns}
          rows={filtered}
          rowKey={(c) => c.id}
          searchKeys={(c) => [c.name || '', c.email || '', c.phone || '', c.city || '', c.state || '']}
          searchPlaceholder="Buscar por nome, e-mail, telefone ou cidade..."
          loading={loading}
          initialSort={{ key: 'created_at', direction: 'desc' }}
          emptyMessage="Nenhum cliente encontrado"
          emptyHint="Os clientes que criarem conta na loja aparecerão aqui"
          toolbar={
            <div className="flex items-center gap-2 flex-wrap">
              <div className="inline-flex items-center bg-background-100 rounded-full p-1">
                {FILTER_OPTIONS.map((f) => (
                  <button
                    key={f.value}
                    onClick={() => setFilter(f.value)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      filter === f.value ? 'bg-background-50 text-primary-700 shadow-sm' : 'text-foreground-500 hover:text-foreground-700'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <button
                onClick={onRefresh}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span className="w-4 h-4 flex items-center justify-center"><i className="ri-refresh-line"></i></span>
                Atualizar
              </button>
            </div>
          }
        />
      )}
    </div>
  );
}