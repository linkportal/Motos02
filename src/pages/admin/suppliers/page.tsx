import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import AdminLayout from '@/components/feature/AdminLayout';
import SectionShell, { type SectionView } from '@/components/feature/SectionShell';
import Grid, { type GridColumn } from '@/components/feature/Grid';
import ImportCsvModal, { type ImportSummary } from '@/components/feature/ImportCsvModal';
import PlatformFilter from '@/components/feature/PlatformFilter';
import { platformLabel } from '@/components/feature/PlatformBadge';
import { exportCsv, getCell, csvNumber } from '@/utils/csv';
import { useSuppliers, type Supplier } from '@/hooks/useSuppliers';
import { usePurchaseOrders } from '@/hooks/usePurchaseOrders';
import SupplierForm, {
  emptySupplierForm,
  sourceTypeLabel,
  type SupplierFormData,
} from './components/SupplierForm';

const SUPPLIER_IMPORT_COLUMNS = [
  { key: 'nome', label: 'nome', required: true, example: 'Green Power Motors Ltda.' },
  { key: 'pais', label: 'pais', example: 'China' },
  { key: 'plataforma', label: 'plataforma', example: 'Alibaba' },
  { key: 'avaliacao', label: 'avaliacao', example: '4.5' },
  { key: 'logo', label: 'logo', example: 'https://...' },
  { key: 'email', label: 'email', example: 'contato@exemplo.com' },
  { key: 'telefone', label: 'telefone', example: '+55 11 99999-9999' },
  { key: 'site', label: 'site', example: 'https://www.exemplo.com' },
  { key: 'observacoes', label: 'observacoes', example: 'Fornecedor principal' },
];

function toForm(s: Supplier): SupplierFormData {
  return {
    name: s.name,
    country: s.country,
    platform: s.platform,
    currency: s.currency || 'BRL',
    channel_key: s.channel_key || '',
    rating: s.rating,
    logo: s.logo || '',
    contact_email: s.contact_email || '',
    contact_phone: s.contact_phone || '',
    website_url: s.website_url || '',
    notes: s.notes || '',
    source_type: s.source_type || 'dropshipping_china',
    supplier_type: s.supplier_type || '',
  };
}

function originCls(source?: string | null): string {
  if (source === 'nacional') return 'bg-primary-100 text-primary-700';
  if (source === 'importado') return 'bg-secondary-100 text-secondary-800';
  return 'bg-accent-100 text-accent-800';
}

const brlShort = (v: number) =>
  v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });

export default function AdminSuppliers() {
  const { suppliers, loading, error, refetch, addSupplier, updateSupplier, deleteSupplier } = useSuppliers();
  const { orders } = usePurchaseOrders();
  const [searchParams, setSearchParams] = useSearchParams();
  const view: SectionView = searchParams.get('view') === 'grid' ? 'grid' : 'dashboard';
  const setView = (v: SectionView) => setSearchParams(v === 'grid' ? { view: 'grid' } : {});

  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [platformFilter, setPlatformFilter] = useState<string>('all');
  const [saving, setSaving] = useState(false);

  const [editing, setEditing] = useState<Supplier | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [formData, setFormData] = useState<SupplierFormData>(emptySupplierForm);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  const ordersBySupplier = useMemo(() => {
    const map = new Map<number, typeof orders>();
    for (const o of orders) {
      if (!map.has(o.supplier_id)) map.set(o.supplier_id, []);
      map.get(o.supplier_id)!.push(o);
    }
    return map;
  }, [orders]);

  const statsOf = (id: number) => {
    const ords = ordersBySupplier.get(id) || [];
    const totalSpent = ords.reduce((s, o) => s + o.total_amount, 0);
    const activeCount = ords.filter((o) => !['entregue', 'cancelada'].includes(o.status)).length;
    return { totalSpent, activeCount, totalOrders: ords.length };
  };

  const filtered = useMemo(
    () => (platformFilter === 'all' ? suppliers : suppliers.filter((s) => (s.store_code || '') === platformFilter)),
    [suppliers, platformFilter]
  );

  const kpis = useMemo(() => {
    const semContato = suppliers.filter((s) => !s.contact_email && !s.contact_phone);
    const nacionais = suppliers.filter((s) => s.source_type === 'nacional' || s.country === 'Brasil');
    const dropship = suppliers.filter((s) => s.source_type === 'dropshipping_china');
    return { semContato, nacionais, dropship };
  }, [suppliers]);

  const openNew = () => {
    setEditing(null);
    setFormData(emptySupplierForm);
    setSheetOpen(true);
  };

  const openEdit = (s: Supplier) => {
    setEditing(s);
    setFormData(toForm(s));
    setSheetOpen(true);
  };

  const handleSave = async () => {
    if (!formData.name.trim() || !formData.country.trim() || !formData.platform.trim()) {
      setStatusMsg({ type: 'error', text: 'Preencha nome, país e canal.' });
      return;
    }
    setSaving(true);
    setStatusMsg(null);
    try {
      if (editing) {
        await updateSupplier(editing.id, formData);
        setStatusMsg({ type: 'success', text: 'Fornecedor atualizado com sucesso!' });
      } else {
        await addSupplier(formData);
        setStatusMsg({ type: 'success', text: 'Fornecedor adicionado com sucesso!' });
      }
      setSheetOpen(false);
      setEditing(null);
    } catch (e) {
      setStatusMsg({ type: 'error', text: e instanceof Error ? e.message : 'Erro ao salvar fornecedor.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    setSaving(true);
    try {
      await deleteSupplier(id);
      setStatusMsg({ type: 'success', text: 'Fornecedor desativado com sucesso!' });
      setDeleteConfirmId(null);
    } catch (e) {
      setStatusMsg({ type: 'error', text: e instanceof Error ? e.message : 'Erro ao remover fornecedor.' });
    } finally {
      setSaving(false);
    }
  };

  const handleExport = () => {
    exportCsv('fornecedores.csv', suppliers.map((s) => ({
      id: s.id,
      nome: s.name,
      pais: s.country,
      plataforma: s.platform,
      avaliacao: s.rating,
      logo: s.logo || '',
      email: s.contact_email || '',
      telefone: s.contact_phone || '',
      site: s.website_url || '',
      observacoes: s.notes || '',
      origem: s.source_type || 'dropshipping_china',
    })));
  };

  const handleImport = async (rows: Record<string, string>[]): Promise<ImportSummary> => {
    let created = 0;
    let updated = 0;
    const errors: string[] = [];
    const idMap = new Map<string, Supplier>(suppliers.map((s) => [String(s.id), s]));
    let index = 0;
    for (const r of rows) {
      index++;
      const name = getCell(r, ['nome', 'name']).trim();
      if (!name) {
        errors.push(`Linha ${index}: nome vazio.`);
        continue;
      }
      const data = {
        name,
        country: getCell(r, ['pais', 'country']) || 'Brasil',
        platform: getCell(r, ['plataforma', 'platform']) || 'Direto',
        rating: csvNumber(getCell(r, ['avaliacao', 'rating'])) ?? 0,
        logo: getCell(r, ['logo']),
        contact_email: getCell(r, ['email', 'contact_email']),
        contact_phone: getCell(r, ['telefone', 'contact_phone']),
        website_url: getCell(r, ['site', 'website_url']),
        notes: getCell(r, ['observacoes', 'notes']),
        source_type: getCell(r, ['origem', 'source_type', 'source']) || 'dropshipping_china',
        channel_key: getCell(r, ['canal', 'channel_key']),
        currency: getCell(r, ['moeda', 'currency']) || 'BRL',
      };
      try {
        const rawId = getCell(r, ['id']);
        if (rawId && idMap.has(rawId)) {
          await updateSupplier(Number(rawId), data);
          updated++;
        } else {
          await addSupplier(data);
          created++;
        }
      } catch (e) {
        errors.push(`Linha ${index}: ${e instanceof Error ? e.message : 'erro'}`);
      }
    }
    return { created, updated, errors };
  };

  const columns: GridColumn<Supplier>[] = [
    {
      key: 'name',
      label: 'Fornecedor',
      width: 240,
      sortable: true,
      sortValue: (s) => s.name,
      render: (s) => <span className="font-semibold text-foreground-900 whitespace-nowrap">{s.name}</span>,
    },
    {
      key: 'country',
      label: 'País',
      width: 100,
      sortable: true,
      sortValue: (s) => s.country,
      render: (s) => (
        <span className={`inline-flex px-1.5 py-0.5 rounded-full text-[9px] font-semibold whitespace-nowrap ${
          s.country === 'Brasil' ? 'bg-primary-100 text-primary-700' : 'bg-secondary-100 text-secondary-800'
        }`}>
          {s.country}
        </span>
      ),
    },
    {
      key: 'platform',
      label: 'Canal',
      width: 140,
      sortable: true,
      sortValue: (s) => s.platform,
      render: (s) => <span className="text-foreground-600 whitespace-nowrap">{s.platform}</span>,
    },
    {
      key: 'currency',
      label: 'Moeda',
      width: 80,
      sortable: true,
      sortValue: (s) => s.currency || 'BRL',
      render: (s) => <span className="text-foreground-600 whitespace-nowrap">{s.currency || 'BRL'}</span>,
    },
    {
      key: 'origin',
      label: 'Origem',
      width: 150,
      sortable: true,
      sortValue: (s) => sourceTypeLabel(s.source_type),
      render: (s) => (
        <span className={`inline-flex px-1.5 py-0.5 rounded-full text-[9px] font-semibold whitespace-nowrap ${originCls(s.source_type)}`}>
          {sourceTypeLabel(s.source_type)}
        </span>
      ),
    },
    {
      key: 'rating',
      label: 'Nota',
      width: 80,
      align: 'right',
      sortable: true,
      sortValue: (s) => Number(s.rating) || 0,
      render: (s) => <span className="tabular-nums text-foreground-700 whitespace-nowrap">{Number(s.rating).toFixed(1)}/5.0</span>,
    },
    {
      key: 'orders',
      label: 'Ordens',
      width: 80,
      align: 'right',
      sortable: true,
      sortValue: (s) => statsOf(s.id).totalOrders,
      render: (s) => <span className="tabular-nums text-foreground-700">{statsOf(s.id).totalOrders}</span>,
    },
    {
      key: 'active',
      label: 'Ativas',
      width: 80,
      align: 'right',
      sortable: true,
      sortValue: (s) => statsOf(s.id).activeCount,
      render: (s) => <span className="tabular-nums text-foreground-700">{statsOf(s.id).activeCount}</span>,
    },
    {
      key: 'spent',
      label: 'Total Gasto',
      width: 130,
      align: 'right',
      sortable: true,
      sortValue: (s) => statsOf(s.id).totalSpent,
      render: (s) => <span className="tabular-nums font-semibold text-foreground-900 whitespace-nowrap">{brlShort(statsOf(s.id).totalSpent)}</span>,
    },
    {
      key: 'actions',
      label: '',
      width: 70,
      align: 'right',
      render: (s) => (
        <div className="flex items-center justify-end gap-1">
          <button onClick={(e) => { e.stopPropagation(); openEdit(s); }} className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-background-100 text-foreground-500 cursor-pointer" title="Editar">
            <i className="ri-pencil-line text-sm"></i>
          </button>
          <button onClick={(e) => { e.stopPropagation(); setDeleteConfirmId(s.id); }} className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-red-50 text-red-500 cursor-pointer" title="Desativar">
            <i className="ri-delete-bin-line text-sm"></i>
          </button>
        </div>
      ),
    },
  ];

  const dashboard = (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-background-50 border border-background-200/70 rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-[10px] uppercase tracking-wide text-foreground-400">Fornecedores</p>
            <span className="w-7 h-7 rounded-lg bg-secondary-100 flex items-center justify-center text-secondary-700"><i className="ri-team-line text-sm"></i></span>
          </div>
          <p className="font-heading font-bold text-2xl text-foreground-900">{suppliers.length}</p>
          <p className="text-[11px] text-foreground-500 mt-1">ativos no catálogo</p>
        </div>
        <div className="bg-background-50 border border-background-200/70 rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-[10px] uppercase tracking-wide text-foreground-400">Dropshipping China</p>
            <span className="w-7 h-7 rounded-lg bg-accent-100 flex items-center justify-center text-accent-700"><i className="ri-ship-line text-sm"></i></span>
          </div>
          <p className="font-heading font-bold text-2xl text-foreground-900">{kpis.dropship.length}</p>
          <p className="text-[11px] text-foreground-500 mt-1">fornecedores importados</p>
        </div>
        <div className="bg-background-50 border border-background-200/70 rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-[10px] uppercase tracking-wide text-foreground-400">Nacionais</p>
            <span className="w-7 h-7 rounded-lg bg-primary-100 flex items-center justify-center text-primary-700"><i className="ri-store-2-line text-sm"></i></span>
          </div>
          <p className="font-heading font-bold text-2xl text-foreground-900">{kpis.nacionais.length}</p>
          <p className="text-[11px] text-foreground-500 mt-1">fornecedores no Brasil</p>
        </div>
        <div className="bg-background-50 border border-background-200/70 rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-[10px] uppercase tracking-wide text-foreground-400">Sem contato</p>
            <span className="w-7 h-7 rounded-lg bg-accent-100 flex items-center justify-center text-accent-700"><i className="ri-alert-line text-sm"></i></span>
          </div>
          <p className={`font-heading font-bold text-2xl ${kpis.semContato.length > 0 ? 'text-accent-600' : 'text-foreground-900'}`}>{kpis.semContato.length}</p>
          <p className="text-[11px] text-foreground-500 mt-1">faltando e-mail/telefone</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-background-50 border border-background-200/70 rounded-lg p-5">
          <div className="flex items-center gap-2 mb-4">
            <span className="w-7 h-7 rounded-lg bg-accent-100 text-accent-700 flex items-center justify-center"><i className="ri-alarm-line text-sm"></i></span>
            <h2 className="font-heading font-semibold text-foreground-900 text-sm">Lembretes</h2>
          </div>
          {kpis.semContato.length === 0 ? (
            <p className="text-sm text-foreground-500 py-6 text-center">Todos os fornecedores têm contato cadastrado. 🎉</p>
          ) : (
            <div className="space-y-2">
              {kpis.semContato.slice(0, 8).map((s) => (
                <button key={s.id} onClick={() => openEdit(s)} className="w-full flex items-center gap-3 p-2.5 rounded-lg hover:bg-background-100 text-left cursor-pointer">
                  <span className="w-8 h-8 rounded-lg bg-accent-100 text-accent-700 flex items-center justify-center flex-shrink-0"><i className="ri-building-line"></i></span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-medium text-foreground-800 truncate">{s.name}</span>
                    <span className="block text-[11px] text-foreground-400">{s.country} · {s.platform}</span>
                  </span>
                  <span className="text-[11px] text-accent-700 font-semibold whitespace-nowrap">Completar contato →</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
          <h2 className="font-heading font-semibold text-foreground-900 text-sm mb-4">Por canal</h2>
          {suppliers.length === 0 ? (
            <p className="text-sm text-foreground-500 py-6 text-center">Nenhum fornecedor.</p>
          ) : (
            <div className="space-y-3">
              {Object.entries(
                suppliers.reduce<Record<string, number>>((acc, s) => {
                  const k = s.platform || 'Outro';
                  acc[k] = (acc[k] || 0) + 1;
                  return acc;
                }, {})
              )
                .sort((a, b) => b[1] - a[1])
                .slice(0, 6)
                .map(([name, count]) => (
                  <div key={name}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs text-foreground-600">{name}</span>
                      <span className="text-xs font-semibold text-foreground-800">{count}</span>
                    </div>
                    <div className="h-1.5 bg-background-100 rounded-full overflow-hidden">
                      <div className="h-full bg-primary-500 rounded-full" style={{ width: `${Math.round((count / suppliers.length) * 100)}%` }}></div>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <AdminLayout>
      <SectionShell
        title="Fornecedores"
        subtitle="Cadastro de fornecedores internacionais e nacionais — padrão Tabela + Dashboard do sistema"
        dashboardLabel="Dashboard"
        gridLabel="Tabela"
        view={view}
        onViewChange={setView}
        actions={
          <>
            <button
              onClick={handleExport}
              disabled={suppliers.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
            >
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-download-2-line"></i></span>
              Exportar
            </button>
            <button
              onClick={() => setImportOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors whitespace-nowrap cursor-pointer"
            >
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-upload-2-line"></i></span>
              Importar
            </button>
            <button
              onClick={openNew}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 transition-colors whitespace-nowrap cursor-pointer"
            >
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-add-line"></i></span>
              Novo Fornecedor
            </button>
          </>
        }
        dashboard={dashboard}
        grid={
          <>
            {statusMsg && (
              <div className={`mb-4 px-4 py-3 rounded-lg text-sm font-medium flex items-center gap-2 ${
                statusMsg.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'
              }`}>
                <span className="w-4 h-4 flex items-center justify-center"><i className={statusMsg.type === 'success' ? 'ri-checkbox-circle-line' : 'ri-error-warning-line'}></i></span>
                {statusMsg.text}
                <button onClick={() => setStatusMsg(null)} className="ml-auto w-5 h-5 flex items-center justify-center cursor-pointer"><i className="ri-close-line"></i></button>
              </div>
            )}
            {error && (
              <div className="mb-4 px-4 py-3 rounded-lg text-sm font-medium bg-red-50 text-red-700 border border-red-200 flex items-center gap-2">
                <span className="w-4 h-4 flex items-center justify-center"><i className="ri-error-warning-line"></i></span>
                {error}
                <button onClick={refetch} className="ml-auto px-3 py-1 bg-red-600 text-white text-xs rounded-md cursor-pointer whitespace-nowrap">Tentar Novamente</button>
              </div>
            )}
            <Grid
              columns={columns}
              rows={filtered}
              rowKey={(s) => s.id}
              density="ultra"
              loading={loading}
              searchPlaceholder="Buscar fornecedor..."
              searchKeys={(s) => [s.name, s.country, s.platform, platformLabel(s.store_code), sourceTypeLabel(s.source_type)]}
              initialSort={{ key: 'name', direction: 'asc' }}
              emptyMessage="Nenhum fornecedor encontrado"
              emptyHint="Clique em Novo Fornecedor para cadastrar o primeiro."
              filters={
                <PlatformFilter value={platformFilter} onChange={setPlatformFilter} showAllLabel="Todos os departamentos" />
              }
              onEditRow={openEdit}
              editTitle={(s) => s.name}
              renderEdit={(s) => (
                <SupplierEditForm
                  supplier={s}
                  saving={saving}
                  onSave={async (data) => {
                    setSaving(true);
                    try {
                      await updateSupplier(s.id, data);
                      setStatusMsg({ type: 'success', text: 'Fornecedor atualizado com sucesso!' });
                      setEditing(null);
                    } catch (e) {
                      setStatusMsg({ type: 'error', text: e instanceof Error ? e.message : 'Erro ao salvar.' });
                    } finally {
                      setSaving(false);
                    }
                  }}
                />
              )}
            />
          </>
        }
      />

      {sheetOpen && (
        <div className="fixed inset-0 z-[60] flex justify-end">
          <div className="absolute inset-0 bg-black/40" onClick={() => { setSheetOpen(false); setEditing(null); }} />
          <div className="relative h-full w-full max-w-2xl bg-background-50 border-l border-background-200/70 flex flex-col">
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-background-200/70 bg-background-100/50">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-lg bg-primary-100 flex items-center justify-center flex-shrink-0">
                  <i className="ri-building-line text-primary-600 text-sm"></i>
                </span>
                <div className="min-w-0">
                  <p className="font-heading font-semibold text-foreground-900 text-sm truncate">
                    {editing ? editing.name : 'Novo Fornecedor'}
                  </p>
                  <p className="text-[11px] text-foreground-400">Folha de edição</p>
                </div>
              </div>
              <button onClick={() => { setSheetOpen(false); setEditing(null); }} className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-background-100 text-foreground-500 cursor-pointer flex-shrink-0">
                <i className="ri-close-line text-lg"></i>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">
              <SupplierForm value={formData} onChange={setFormData} />
            </div>
            <div className="px-5 py-4 border-t border-background-200/70 flex items-center justify-end gap-3">
              <button onClick={() => { setSheetOpen(false); setEditing(null); }} className="px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap">
                Cancelar
              </button>
              <button onClick={handleSave} disabled={saving} className="px-5 py-2.5 text-sm font-semibold bg-primary-500 text-background-50 rounded-lg hover:bg-primary-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap">
                {saving ? 'Salvando...' : editing ? 'Atualizar' : 'Criar Fornecedor'}
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteConfirmId !== null && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => setDeleteConfirmId(null)} />
          <div className="relative bg-background-50 rounded-xl w-full max-w-sm shadow-lg p-6">
            <div className="text-center">
              <span className="w-12 h-12 flex items-center justify-center mx-auto mb-4">
                <i className="ri-error-warning-line text-3xl text-red-500"></i>
              </span>
              <h3 className="font-heading font-semibold text-foreground-900 mb-2">Desativar Fornecedor</h3>
              <p className="text-sm text-foreground-500 mb-6">
                Tem certeza que deseja desativar este fornecedor? Ele não aparecerá mais nas listas, mas os dados históricos serão preservados.
              </p>
              <div className="flex items-center justify-center gap-3">
                <button onClick={() => setDeleteConfirmId(null)} className="px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap">Cancelar</button>
                <button onClick={() => handleDelete(deleteConfirmId)} disabled={saving} className="px-4 py-2.5 text-sm font-semibold bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap">
                  {saving ? 'Removendo...' : 'Sim, Desativar'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {importOpen && (
        <ImportCsvModal
          title="Importar Fornecedores"
          description="Crie ou atualize fornecedores em lote a partir de um arquivo CSV"
          templateName="fornecedores-modelo.csv"
          columns={SUPPLIER_IMPORT_COLUMNS}
          onImport={handleImport}
          onClose={() => setImportOpen(false)}
        />
      )}
    </AdminLayout>
  );
}

function SupplierEditForm({
  supplier,
  saving,
  onSave,
}: {
  supplier: Supplier;
  saving: boolean;
  onSave: (data: SupplierFormData) => Promise<void>;
}) {
  const [form, setForm] = useState<SupplierFormData>(() => toForm(supplier));
  return (
    <div className="space-y-4">
      <SupplierForm value={form} onChange={setForm} />
      <div className="flex items-center justify-end gap-3 pt-2">
        <button
          onClick={() => onSave(form)}
          disabled={saving}
          className="px-5 py-2.5 text-sm font-semibold bg-primary-500 text-background-50 rounded-lg hover:bg-primary-600 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
        >
          {saving ? 'Salvando...' : 'Salvar alterações'}
        </button>
      </div>
    </div>
  );
}