import { useCallback, useEffect, useMemo, useState } from 'react';
import AdminLayout from '@/components/feature/AdminLayout';
import Grid from '@/components/feature/Grid';
import { type Column } from '@/components/feature/DataTable';
import { refColumn } from '@/components/feature/RefColumn';
import { useAdminContent } from '@/hooks/useAdminContent';
import { useBrand } from '@/hooks/useBrand';
import PlatformBadge, { platformLabel } from '@/components/feature/PlatformBadge';
import PlatformFilter from '@/components/feature/PlatformFilter';

interface Coupon {
  id: number;
  code: string;
  name: string;
  discount_type: string;
  value: number;
  min_subtotal: number | null;
  max_uses: number | null;
  used_count: number;
  per_user_limit: number | null;
  valid_from: string | null;
  valid_until: string | null;
  active: boolean;
  store_code?: string | null;
  created_at: string;
}

const emptyForm = {
  name: '',
  code: '',
  discount_type: 'percentage',
  value: '',
  min_subtotal: '',
  max_uses: '',
  per_user_limit: '',
  valid_from: '',
  valid_until: '',
  active: true,
};

const formatBRL = (v: number | null | undefined) =>
  v == null ? '—' : `R$ ${Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function AdminCoupons() {
  const { rows, loading, error, list, save, toggle, remove } = useAdminContent<Coupon>('coupons');
  const { brand } = useBrand();
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Coupon | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<Coupon | null>(null);
  const [platformFilter, setPlatformFilter] = useState<string>('all');

  const fetchData = useCallback(() => list(undefined, 'created_at', false), [list]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const showStatus = (type: 'success' | 'error', text: string) => setStatusMsg({ type, text });

  const openNew = () => {
    setEditing(null);
    setForm(emptyForm);
    setFormOpen(true);
  };

  const openEdit = (c: Coupon) => {
    setEditing(c);
    setForm({
      name: c.name || '',
      code: c.code || '',
      discount_type: c.discount_type || 'percentage',
      value: String(c.value ?? ''),
      min_subtotal: c.min_subtotal != null ? String(c.min_subtotal) : '',
      max_uses: c.max_uses != null ? String(c.max_uses) : '',
      per_user_limit: c.per_user_limit != null ? String(c.per_user_limit) : '',
      valid_from: c.valid_from ? c.valid_from.slice(0, 16) : '',
      valid_until: c.valid_until ? c.valid_until.slice(0, 16) : '',
      active: c.active,
    });
    setFormOpen(true);
  };

  const handleSave = async () => {
    if (busy) return;
    if (!form.name.trim()) return showStatus('error', 'Informe um nome para o cupom.');
    if (!form.code.trim()) return showStatus('error', 'Informe um código.');
    if (form.value === '' || Number(form.value) <= 0) return showStatus('error', 'Informe um valor de desconto maior que zero.');

    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await save({
        store_code: brand,
        ...(editing ? { id: editing.id } : {}),
        name: form.name,
        code: form.code,
        discount_type: form.discount_type,
        value: Number(form.value),
        min_subtotal: form.min_subtotal ? Number(form.min_subtotal) : null,
        max_uses: form.max_uses ? Number(form.max_uses) : null,
        per_user_limit: form.per_user_limit ? Number(form.per_user_limit) : null,
        valid_from: form.valid_from ? new Date(form.valid_from).toISOString() : null,
        valid_until: form.valid_until ? new Date(form.valid_until).toISOString() : null,
        active: form.active,
      });
      if (!res.ok) throw new Error(res.error || 'Erro ao salvar cupom.');
      showStatus('success', editing ? 'Cupom atualizado!' : 'Cupom criado com sucesso!');
      setFormOpen(false);
      await fetchData();
    } catch (e) {
      showStatus('error', e instanceof Error ? e.message : 'Erro ao salvar cupom.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggle = async (c: Coupon) => {
    const res = await toggle(c.id, !c.active);
    if (res.ok) await fetchData();
  };

  const handleDelete = async () => {
    if (!deleting || busy) return;
    setBusy(true);
    try {
      const res = await remove(deleting.id);
      if (!res.ok) throw new Error(res.error || 'Erro ao excluir.');
      showStatus('success', 'Cupom excluído.');
      setDeleting(null);
      await fetchData();
    } catch (e) {
      showStatus('error', e instanceof Error ? e.message : 'Erro ao excluir.');
      setDeleting(null);
    } finally {
      setBusy(false);
    }
  };

  const isExpired = (c: Coupon) => (c.valid_until ? new Date(c.valid_until) < new Date() : false);
  const isScheduled = (c: Coupon) => (c.valid_from ? new Date(c.valid_from) > new Date() : false);

  const filteredByPlatform = useMemo(
    () => (platformFilter === 'all' ? rows : rows.filter((c) => (c.store_code || '') === platformFilter)),
    [rows, platformFilter]
  );

  const columns: Column<Coupon>[] = [
    refColumn<Coupon>((c) => c.id),
    {
      key: 'code',
      label: 'Código',
      sortable: true,
      sortValue: (c) => c.code,
      render: (c) => (
        <div className="min-w-0">
          <span className="px-2 py-1 rounded-md bg-secondary-100 text-secondary-900 font-mono text-xs font-bold uppercase whitespace-nowrap">{c.code || '—'}</span>
          {c.name && <p className="text-xs text-foreground-400 mt-1 truncate">{c.name}</p>}
        </div>
      ),
    },
    {
      key: 'value',
      label: 'Desconto',
      sortable: true,
      sortValue: (c) => Number(c.value),
      render: (c) => (
        <div>
          <span className="font-semibold text-foreground-900 whitespace-nowrap">
            {c.discount_type === 'percentage' ? `${Number(c.value)}%` : formatBRL(c.value)}
          </span>
          {c.min_subtotal != null && c.min_subtotal > 0 && (
            <p className="text-xs text-foreground-400 mt-0.5 whitespace-nowrap">mín. {formatBRL(c.min_subtotal)}</p>
          )}
        </div>
      ),
    },
    {
      key: 'valid_until',
      label: 'Validade',
      sortable: true,
      sortValue: (c) => (c.valid_until ? new Date(c.valid_until).getTime() : 0),
      render: (c) => (
        <div>
          <p className="text-xs text-foreground-600 whitespace-nowrap">{c.valid_from ? new Date(c.valid_from).toLocaleDateString('pt-BR') : 'Início livre'}</p>
          <p className="text-xs text-foreground-400 whitespace-nowrap">até {c.valid_until ? new Date(c.valid_until).toLocaleDateString('pt-BR') : 'sem data'}</p>
        </div>
      ),
    },
    {
      key: 'used_count',
      label: 'Usos',
      sortable: true,
      sortValue: (c) => c.used_count || 0,
      render: (c) => (
        <span className="text-xs text-foreground-600 whitespace-nowrap">{c.used_count || 0}{c.max_uses ? ` / ${c.max_uses}` : ''}</span>
      ),
    },
    {
      key: 'platform',
      label: 'Departamento',
      sortable: true,
      sortValue: (c) => platformLabel(c.store_code),
      render: (c) => <PlatformBadge code={c.store_code} />,
    },
    {
      key: 'status',
      label: 'Status',
      render: (c) => {
        const expired = isExpired(c);
        const scheduled = isScheduled(c);
        return (
          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${expired ? 'bg-foreground-100 text-foreground-400' : scheduled ? 'bg-secondary-100 text-secondary-900' : c.active ? 'bg-green-100 text-green-700' : 'bg-foreground-100 text-foreground-400'}`}>
            {expired ? 'Expirado' : scheduled ? 'Agendado' : c.active ? 'Ativo' : 'Inativo'}
          </span>
        );
      },
    },
    {
      key: 'actions',
      label: '',
      align: 'right',
      render: (c) => {
        const expired = isExpired(c);
        return (
          <div className="flex items-center justify-end gap-1">
            <button onClick={() => handleToggle(c)} disabled={expired} className="w-8 h-8 flex items-center justify-center rounded-md text-foreground-400 hover:text-primary-600 hover:bg-primary-50 disabled:opacity-30 transition-colors cursor-pointer" title={c.active ? 'Desativar' : 'Ativar'}>
              <i className={`${c.active ? 'ri-toggle-line' : 'ri-toggle-fill'} text-sm`}></i>
            </button>
            <button onClick={() => openEdit(c)} className="w-8 h-8 flex items-center justify-center rounded-md text-foreground-400 hover:text-primary-600 hover:bg-primary-50 transition-colors cursor-pointer" title="Editar">
              <i className="ri-pencil-line text-sm"></i>
            </button>
            <button onClick={() => setDeleting(c)} className="w-8 h-8 flex items-center justify-center rounded-md text-foreground-400 hover:text-accent-500 hover:bg-accent-50 transition-colors cursor-pointer" title="Excluir">
              <i className="ri-delete-bin-line text-sm"></i>
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <AdminLayout>
      <div className="px-4 md:px-6 py-6 md:py-8 max-w-7xl">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
          <div>
            <h1 className="font-heading font-bold text-2xl md:text-3xl text-foreground-900 mb-1">Cupons de desconto</h1>
            <p className="text-sm text-foreground-500">Crie códigos promocionais para oferecer descontos nas compras</p>
          </div>
          <button
            onClick={openNew}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="w-4 h-4 flex items-center justify-center">
              <i className="ri-add-line"></i>
            </span>
            Novo Cupom
          </button>
        </div>

        {error && (
          <div className="mb-6 bg-accent-50 border border-accent-200 rounded-lg p-3 flex items-start gap-3">
            <span className="w-4 h-4 flex items-center justify-center mt-0.5 flex-shrink-0">
              <i className="ri-error-warning-line text-accent-600"></i>
            </span>
            <p className="flex-1 text-xs text-accent-700">{error}</p>
            <button onClick={() => window.location.reload()} className="text-xs font-medium text-accent-600 hover:text-accent-800 cursor-pointer whitespace-nowrap">
              Tentar de novo
            </button>
          </div>
        )}

        {statusMsg && (
          <div className={`mb-6 px-4 py-3 rounded-lg text-sm font-medium flex items-center gap-2 ${statusMsg.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
            <span className="w-4 h-4 flex items-center justify-center">
              <i className={statusMsg.type === 'success' ? 'ri-checkbox-circle-line' : 'ri-error-warning-line'}></i>
            </span>
            {statusMsg.text}
            <button onClick={() => setStatusMsg(null)} className="ml-auto w-5 h-5 flex items-center justify-center cursor-pointer">
              <i className="ri-close-line"></i>
            </button>
          </div>
        )}

        {loading ? (
          <div className="text-center py-20">
            <span className="w-10 h-10 flex items-center justify-center mx-auto mb-3">
              <i className="ri-loader-4-line text-2xl text-foreground-400 animate-spin"></i>
            </span>
            <p className="text-sm text-foreground-500">Carregando cupons...</p>
          </div>
        ) : rows.length === 0 ? (
          <div className="text-center py-16 bg-background-50 border border-background-200/70 rounded-lg">
            <span className="w-12 h-12 flex items-center justify-center mx-auto mb-4">
              <i className="ri-coupon-3-line text-3xl text-foreground-300"></i>
            </span>
            <p className="text-sm text-foreground-500 mb-4">Nenhum cupom cadastrado</p>
            <button onClick={openNew} className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap">
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-add-line"></i></span>
              Criar primeiro cupom
            </button>
          </div>
        ) : (
          <Grid
            columns={columns}
            rows={filteredByPlatform}
            rowKey={(c) => c.id}
            density="ultra"
            searchKeys={(c) => [c.code, c.name, platformLabel(c.store_code)]}
            searchPlaceholder="Buscar por código ou nome..."
            initialSort={{ key: 'code', direction: 'asc' }}
            filters={
              <div className="flex items-center gap-2 flex-wrap">
                <PlatformFilter value={platformFilter} onChange={setPlatformFilter} />
              </div>
            }
          />
        )}
      </div>

      {/* Modal form */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-background-50 w-full max-w-lg rounded-xl p-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-heading font-semibold text-foreground-900">{editing ? 'Editar cupom' : 'Novo cupom'}</h3>
              <button onClick={() => setFormOpen(false)} className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-background-100 text-foreground-500 cursor-pointer">
                <i className="ri-close-line"></i>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="sm:col-span-2">
                <span className="block text-xs font-medium text-foreground-600 mb-1.5">Nome do cupom *</span>
                <input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ex.: Frete grátis no lançamento" className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900" />
              </label>
              <label>
                <span className="block text-xs font-medium text-foreground-600 mb-1.5">Código *</span>
                <input type="text" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase().replace(/\s+/g, '') })} placeholder="EX.: BEMVINDO10" className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 uppercase" />
              </label>
              <label>
                <span className="block text-xs font-medium text-foreground-600 mb-1.5">Tipo de desconto</span>
                <div className="flex gap-2">
                  {[
                    { value: 'percentage', label: '%' },
                    { value: 'fixed', label: 'R$ fixo' },
                  ].map((t) => (
                    <button key={t.value} onClick={() => setForm({ ...form, discount_type: t.value })} className={`flex-1 px-3 py-2.5 text-sm font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${form.discount_type === t.value ? 'bg-primary-500 text-background-50 border-primary-500' : 'bg-background-50 border-background-200/70 text-foreground-600 hover:bg-background-100'}`}>
                      {t.label}
                    </button>
                  ))}
                </div>
              </label>
              <label>
                <span className="block text-xs font-medium text-foreground-600 mb-1.5">Valor do desconto *</span>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-foreground-400">{form.discount_type === 'percentage' ? '%' : 'R$'}</span>
                  <input type="number" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} placeholder="10" className="w-full pl-8 pr-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900" />
                </div>
              </label>
              <label>
                <span className="block text-xs font-medium text-foreground-600 mb-1.5">Pedido mínimo (R$)</span>
                <input type="number" value={form.min_subtotal} onChange={(e) => setForm({ ...form, min_subtotal: e.target.value })} placeholder="0 (sem mínimo)" className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900" />
              </label>
              <label>
                <span className="block text-xs font-medium text-foreground-600 mb-1.5">Limite de usos (total)</span>
                <input type="number" value={form.max_uses} onChange={(e) => setForm({ ...form, max_uses: e.target.value })} placeholder="Sem limite" className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900" />
              </label>
              <label>
                <span className="block text-xs font-medium text-foreground-600 mb-1.5">Uso por cliente</span>
                <input type="number" value={form.per_user_limit} onChange={(e) => setForm({ ...form, per_user_limit: e.target.value })} placeholder="Sem limite" className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900" />
              </label>
              <label>
                <span className="block text-xs font-medium text-foreground-600 mb-1.5">Início</span>
                <input type="datetime-local" value={form.valid_from} onChange={(e) => setForm({ ...form, valid_from: e.target.value })} className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900" />
              </label>
              <label>
                <span className="block text-xs font-medium text-foreground-600 mb-1.5">Fim</span>
                <input type="datetime-local" value={form.valid_until} onChange={(e) => setForm({ ...form, valid_until: e.target.value })} className="w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900" />
              </label>
              <label className="sm:col-span-2 flex items-center gap-2.5">
                <button onClick={() => setForm({ ...form, active: !form.active })} className={`relative w-10 h-6 rounded-full transition-colors cursor-pointer ${form.active ? 'bg-primary-500' : 'bg-background-200'}`}>
                  <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-background-50 transition-transform ${form.active ? 'translate-x-5' : 'translate-x-0.5'}`}></span>
                </button>
                <span className="text-sm text-foreground-700">Cupom ativo</span>
              </label>
            </div>

            <div className="flex gap-3 mt-6">
              <button onClick={() => setFormOpen(false)} className="flex-1 px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap">Cancelar</button>
              <button onClick={handleSave} disabled={busy} className="flex-1 px-4 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap">
                {busy ? 'Salvando...' : editing ? 'Salvar alterações' : 'Criar cupom'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirm */}
      {deleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-background-50 w-full max-w-sm rounded-xl p-5">
            <span className="w-12 h-12 flex items-center justify-center mx-auto mb-4 rounded-full bg-accent-50">
              <i className="ri-delete-bin-6-line text-accent-600 text-xl"></i>
            </span>
            <h3 className="text-center font-heading font-semibold text-foreground-900 mb-1">Excluir cupom?</h3>
            <p className="text-center text-xs text-foreground-500 mb-5">
              O cupom <strong className="text-foreground-800">{deleting.code}</strong> será removido permanentemente.
            </p>
            <div className="flex gap-3">
              <button onClick={() => setDeleting(null)} className="flex-1 px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap">Cancelar</button>
              <button onClick={handleDelete} disabled={busy} className="flex-1 px-4 py-2.5 bg-accent-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-accent-600 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap">{busy ? 'Excluindo...' : 'Excluir'}</button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}