import { useMemo, useState } from 'react';
import AdminLayout from '@/components/feature/AdminLayout';
import Grid from '@/components/feature/Grid';
import { type Column } from '@/components/feature/DataTable';
import { refColumn } from '@/components/feature/RefColumn';
import ConfirmDialog from '@/components/base/ConfirmDialog';
import { useTaxProfiles, type TaxProfile, type TaxProfileInput } from '@/hooks/useTaxProfiles';

const emptyForm: TaxProfileInput = {
  name: '',
  regime: 'nacional',
  ncm: '',
  cest: '',
  origin: '0',
  cst_icms: '00',
  cfop: '5102',
  icms_percentage: 18,
  ipi_percentage: 0,
  pis_percentage: 1.65,
  cofins_percentage: 7.6,
  iss_percentage: 0,
  is_default: false,
  notes: '',
};

const REGIME_LABELS: Record<string, string> = {
  nacional: 'Nacional',
  importado: 'Importado',
};

export default function AdminTaxProfiles() {
  const { profiles, loading, error, reload, saveProfile, deleteProfile } = useTaxProfiles();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<TaxProfileInput>({ ...emptyForm });
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TaxProfile | null>(null);

  const openNew = () => {
    setEditingId(null);
    setForm({ ...emptyForm });
    setModalOpen(true);
  };

  const openEdit = (p: TaxProfile) => {
    setEditingId(p.id);
    setForm({
      id: p.id,
      name: p.name,
      regime: p.regime,
      ncm: p.ncm || '',
      cest: p.cest || '',
      origin: p.origin || '0',
      cst_icms: p.cst_icms || '00',
      cfop: p.cfop || '5102',
      icms_percentage: p.icms_percentage,
      ipi_percentage: p.ipi_percentage,
      pis_percentage: p.pis_percentage,
      cofins_percentage: p.cofins_percentage,
      iss_percentage: p.iss_percentage,
      is_default: p.is_default,
      notes: p.notes || '',
    });
    setModalOpen(true);
  };

  const set = <K extends keyof TaxProfileInput>(key: K, value: TaxProfileInput[K]) =>
    setForm((p) => ({ ...p, [key]: value }));

  const handleSave = async () => {
    if (!form.name.trim()) {
      setStatusMsg({ type: 'error', text: 'Informe o nome do perfil fiscal.' });
      return;
    }
    setSaving(true);
    setStatusMsg(null);
    const res = await saveProfile(form);
    setSaving(false);
    if (!res.ok) {
      setStatusMsg({ type: 'error', text: res.error || 'Erro ao salvar perfil.' });
      return;
    }
    setStatusMsg({ type: 'success', text: editingId ? 'Perfil atualizado!' : 'Perfil criado!' });
    setModalOpen(false);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const res = await deleteProfile(deleteTarget.id);
    setDeleteTarget(null);
    setStatusMsg(res.ok
      ? { type: 'success', text: 'Perfil excluído.' }
      : { type: 'error', text: res.error || 'Erro ao excluir perfil.' });
  };

  const columns: Column<TaxProfile>[] = useMemo(
    () => [
      refColumn<TaxProfile>((r) => r.id),
      {
        key: 'name',
        label: 'Perfil',
        sortable: true,
        sortValue: (r) => r.name,
        render: (r) => (
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-foreground-800 whitespace-nowrap">{r.name}</span>
            {r.is_default && (
              <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-primary-100 text-primary-700 whitespace-nowrap">
                Padrão
              </span>
            )}
          </div>
        ),
      },
      {
        key: 'regime',
        label: 'Tipo',
        sortable: true,
        sortValue: (r) => r.regime,
        render: (r) => (
          <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap ${
            r.regime === 'importado' ? 'bg-accent-100 text-accent-800' : 'bg-secondary-100 text-secondary-800'
          }`}>
            {REGIME_LABELS[r.regime] || r.regime}
          </span>
        ),
      },
      {
        key: 'ncm',
        label: 'NCM',
        render: (r) => <span className="text-xs text-foreground-600 whitespace-nowrap">{r.ncm || '—'}</span>,
      },
      {
        key: 'icms',
        label: 'ICMS',
        align: 'right',
        sortable: true,
        sortValue: (r) => r.icms_percentage,
        render: (r) => <span className="text-xs text-foreground-700 whitespace-nowrap">{r.icms_percentage}%</span>,
      },
      {
        key: 'ipi',
        label: 'IPI',
        align: 'right',
        sortable: true,
        sortValue: (r) => r.ipi_percentage,
        render: (r) => <span className="text-xs text-foreground-700 whitespace-nowrap">{r.ipi_percentage}%</span>,
      },
      {
        key: 'pis',
        label: 'PIS/COFINS',
        align: 'right',
        sortable: true,
        sortValue: (r) => r.pis_percentage + r.cofins_percentage,
        render: (r) => (
          <span className="text-xs text-foreground-700 whitespace-nowrap">
            {r.pis_percentage}/{r.cofins_percentage}%
          </span>
        ),
      },
      {
        key: 'actions',
        label: '',
        align: 'right',
        render: (r) => (
          <div className="flex items-center justify-end gap-1">
            <button onClick={() => openEdit(r)} className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-background-100 text-foreground-500 cursor-pointer" title="Editar">
              <i className="ri-pencil-line text-sm"></i>
            </button>
            <button onClick={() => setDeleteTarget(r)} className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-red-50 text-red-500 cursor-pointer" title="Excluir">
              <i className="ri-delete-bin-line text-sm"></i>
            </button>
          </div>
        ),
      },
    ],
    []
  );

  const inputCls = 'w-full px-3 py-2.5 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900';
  const labelCls = 'block text-xs font-semibold text-foreground-700 mb-1.5';

  return (
    <AdminLayout>
      <div className="px-4 md:px-6 py-6 md:py-8 max-w-7xl">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
          <div>
            <h1 className="font-heading font-bold text-2xl md:text-3xl text-foreground-900 mb-1">Perfis Fiscais</h1>
            <p className="text-sm text-foreground-500">
              Regras de imposto de venda por tipo de produto (NCM, CST, ICMS, IPI, PIS/COFINS, ISS). Cada produto usa um perfil.
            </p>
          </div>
          <button
            onClick={openNew}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 transition-colors whitespace-nowrap cursor-pointer"
          >
            <span className="w-4 h-4 flex items-center justify-center"><i className="ri-add-line"></i></span>
            Novo Perfil
          </button>
        </div>

        {statusMsg && (
          <div className={`mb-4 px-4 py-3 rounded-lg text-sm font-medium flex items-center gap-2 ${
            statusMsg.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'
          }`}>
            <span className="w-4 h-4 flex items-center justify-center">
              <i className={statusMsg.type === 'success' ? 'ri-checkbox-circle-line' : 'ri-error-warning-line'}></i>
            </span>
            {statusMsg.text}
            <button onClick={() => setStatusMsg(null)} className="ml-auto w-5 h-5 flex items-center justify-center cursor-pointer"><i className="ri-close-line"></i></button>
          </div>
        )}

        {error && (
          <div className="mb-4 px-4 py-3 rounded-lg text-sm font-medium bg-red-50 text-red-700 border border-red-200 flex items-center gap-2">
            <span className="w-4 h-4 flex items-center justify-center"><i className="ri-error-warning-line"></i></span>
            {error}
            <button onClick={reload} className="ml-auto px-3 py-1 bg-red-600 text-white text-xs rounded-md cursor-pointer whitespace-nowrap">Tentar Novamente</button>
          </div>
        )}

        <div className="mb-4 px-4 py-3 rounded-lg bg-secondary-100/50 border border-secondary-200/70 text-xs text-secondary-800 flex items-start gap-2">
          <span className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5"><i className="ri-information-line"></i></span>
          <span>
            O perfil marcado como <strong>Padrão</strong> é aplicado automaticamente a novos produtos e nas operações sem perfil específico.
            Impostos de <strong>importação</strong> (II/IPI/ICMS/AFRMM) são lançados na ordem de importação; os <strong>nacionais</strong> vêm na nota/ordem de compra.
          </span>
        </div>

        <Grid
          columns={columns}
          rows={profiles}
          rowKey={(r) => r.id}
          density="ultra"
          searchPlaceholder="Buscar perfil fiscal..."
          searchKeys={(r) => [r.name, r.ncm || '', r.regime]}
          emptyMessage="Nenhum perfil fiscal cadastrado"
          emptyHint="Crie um perfil para definir os impostos dos seus produtos."
          loading={loading}
          initialSort={{ key: 'name', direction: 'asc' }}
        />
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 overflow-y-auto" onClick={() => setModalOpen(false)}>
          <div className="bg-background-50 rounded-xl w-full max-w-2xl my-8 shadow-lg border border-background-200/70" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 py-4 border-b border-background-200/70">
              <h3 className="font-heading font-semibold text-foreground-900 text-base">
                {editingId ? 'Editar Perfil Fiscal' : 'Novo Perfil Fiscal'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-background-100 text-foreground-500 cursor-pointer">
                <i className="ri-close-line text-lg"></i>
              </button>
            </div>
            <div className="px-6 py-5 space-y-4 max-h-[70vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Nome do perfil *</label>
                  <input type="text" value={form.name} onChange={(e) => set('name', e.target.value)} className={inputCls} placeholder="Ex: Importado — E-bike" />
                </div>
                <div>
                  <label className={labelCls}>Tipo</label>
                  <select value={form.regime} onChange={(e) => set('regime', e.target.value)} className={`${inputCls} cursor-pointer`}>
                    <option value="nacional">Nacional</option>
                    <option value="importado">Importado</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>NCM</label>
                  <input type="text" value={form.ncm} onChange={(e) => set('ncm', e.target.value)} className={inputCls} placeholder="Ex: 87116000" />
                </div>
                <div>
                  <label className={labelCls}>CEST</label>
                  <input type="text" value={form.cest} onChange={(e) => set('cest', e.target.value)} className={inputCls} placeholder="Opcional" />
                </div>
                <div>
                  <label className={labelCls}>Origem da mercadoria</label>
                  <select value={form.origin} onChange={(e) => set('origin', e.target.value)} className={`${inputCls} cursor-pointer`}>
                    <option value="0">0 — Nacional</option>
                    <option value="1">1 — Estrangeira (importação direta)</option>
                    <option value="2">2 — Estrangeira (mercado interno)</option>
                    <option value="3">3 — Nacional &gt; 40% importado</option>
                    <option value="8">8 — Nacional &gt; 70% importado</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>CST ICMS</label>
                  <input type="text" value={form.cst_icms} onChange={(e) => set('cst_icms', e.target.value)} className={inputCls} placeholder="Ex: 00" />
                </div>
                <div>
                  <label className={labelCls}>CFOP</label>
                  <input type="text" value={form.cfop} onChange={(e) => set('cfop', e.target.value)} className={inputCls} placeholder="Ex: 5102" />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-2 border-t border-background-200/70">
                <div>
                  <label className={labelCls}>ICMS (%)</label>
                  <input type="number" min="0" step="0.01" value={form.icms_percentage} onChange={(e) => set('icms_percentage', Number(e.target.value) || 0)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>IPI (%)</label>
                  <input type="number" min="0" step="0.01" value={form.ipi_percentage} onChange={(e) => set('ipi_percentage', Number(e.target.value) || 0)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>ISS (%)</label>
                  <input type="number" min="0" step="0.01" value={form.iss_percentage} onChange={(e) => set('iss_percentage', Number(e.target.value) || 0)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>PIS (%)</label>
                  <input type="number" min="0" step="0.01" value={form.pis_percentage} onChange={(e) => set('pis_percentage', Number(e.target.value) || 0)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>COFINS (%)</label>
                  <input type="number" min="0" step="0.01" value={form.cofins_percentage} onChange={(e) => set('cofins_percentage', Number(e.target.value) || 0)} className={inputCls} />
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm text-foreground-700 cursor-pointer">
                <input type="checkbox" checked={form.is_default} onChange={(e) => set('is_default', e.target.checked)} className="accent-primary-500 w-4 h-4" />
                Usar como perfil fiscal padrão da loja
              </label>

              <div>
                <label className={labelCls}>Observações</label>
                <textarea value={form.notes} onChange={(e) => set('notes', e.target.value)} rows={2} maxLength={300} className={`${inputCls} resize-none`} placeholder="Notas sobre o enquadramento fiscal..." />
              </div>
            </div>
            <div className="px-6 py-4 border-t border-background-200/70 flex items-center justify-end gap-3">
              <button onClick={() => setModalOpen(false)} className="px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap">
                Cancelar
              </button>
              <button onClick={handleSave} disabled={saving} className="px-5 py-2.5 text-sm font-semibold bg-primary-500 text-background-50 rounded-lg hover:bg-primary-600 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap">
                {saving ? 'Salvando...' : editingId ? 'Atualizar' : 'Criar Perfil'}
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Excluir perfil fiscal"
          message={`Remover o perfil "${deleteTarget.name}"? Produtos que o utilizam ficarão sem perfil fiscal até você definir outro.`}
          confirmLabel="Excluir"
          busy={false}
          onConfirm={handleDelete}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </AdminLayout>
  );
}