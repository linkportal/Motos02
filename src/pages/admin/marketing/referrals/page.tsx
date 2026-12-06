import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import AdminLayout from '@/components/feature/AdminLayout';
import SectionShell, { type SectionView } from '@/components/feature/SectionShell';
import Grid, { type GridColumn } from '@/components/feature/Grid';
import ConfirmDialog from '@/components/base/ConfirmDialog';
import { useReferrals, STATUS_LABELS, STATUS_COLORS, REWARD_TYPE_LABELS, type Referral, type ReferralStatus } from '@/hooks/useReferrals';
import ReferralFormModal from './components/ReferralFormModal';

function fmtDate(d: string | null): string {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function formatBRL(v: number): string {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export default function AdminReferrals() {
  const { referrals, settings, loading, error, saving, refetch, saveSettings, saveReferral, setStatus, deleteReferral } = useReferrals();
  const [searchParams, setSearchParams] = useSearchParams();
  const view: SectionView = searchParams.get('view') === 'grid' ? 'grid' : 'dashboard';
  const setView = (v: SectionView) => setSearchParams(v === 'grid' ? { view: 'grid' } : {});

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Referral | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [filter, setFilter] = useState<'all' | ReferralStatus>('all');

  // Settings form state
  const [sEnabled, setSEnabled] = useState<boolean>(settings.referral_enabled === 'true');
  const [sType, setSType] = useState(settings.referral_reward_type || 'percent');
  const [sValue, setSValue] = useState(settings.referral_reward_value || '10');
  const [sMinOrder, setSMinOrder] = useState(settings.referral_min_order || '0');
  const [sInstructions, setSInstructions] = useState(settings.referral_instructions || '');

  const stats = useMemo(() => {
    const pending = referrals.filter((r) => r.status === 'pending').length;
    const converted = referrals.filter((r) => r.status === 'converted').length;
    const rewarded = referrals.filter((r) => r.status === 'rewarded').length;
    const totalReward = referrals.reduce((s, r) => s + r.reward_amount, 0);
    const totalOrderValue = referrals.reduce((s, r) => s + (r.status !== 'pending' ? r.order_total : 0), 0);
    const pendingList = referrals.filter((r) => r.status === 'pending');
    return { pending, converted, rewarded, totalReward, totalOrderValue, pendingList, total: referrals.length };
  }, [referrals]);

  const filtered = filter === 'all' ? referrals : referrals.filter((r) => r.status === filter);

  const handleSaveSettings = async () => {
    const ok = await saveSettings({
      referral_enabled: sEnabled ? 'true' : 'false',
      referral_reward_type: sType,
      referral_reward_value: String(Number(sValue) || 0),
      referral_min_order: String(Number(sMinOrder) || 0),
      referral_instructions: sInstructions,
    });
    setStatusMsg(ok ? { type: 'success', text: 'Configurações do programa salvas com sucesso!' } : { type: 'error', text: 'Erro ao salvar configurações.' });
  };

  const handleSaveReferral = async (referral: Partial<Referral>) => {
    await saveReferral(referral);
    setStatusMsg({ type: 'success', text: editing ? 'Indicação atualizada com sucesso!' : 'Indicação criada com sucesso!' });
  };

  const handleSetStatus = async (id: number, status: ReferralStatus) => {
    try {
      await setStatus(id, status);
      setStatusMsg({ type: 'success', text: 'Status atualizado com sucesso!' });
    } catch (e) {
      setStatusMsg({ type: 'error', text: e instanceof Error ? e.message : 'Erro ao atualizar status.' });
    }
  };

  const handleDelete = async () => {
    if (deleteId === null) return;
    try {
      await deleteReferral(deleteId);
      setStatusMsg({ type: 'success', text: 'Indicação removida com sucesso!' });
      setDeleteId(null);
    } catch (e) {
      setStatusMsg({ type: 'error', text: e instanceof Error ? e.message : 'Erro ao remover indicação.' });
    }
  };

  const columns: GridColumn<Referral>[] = [
    {
      key: 'referrer',
      label: 'Quem Indica',
      width: 220,
      sortable: true,
      sortValue: (r) => r.referrer_name || r.referrer_email || '',
      render: (r) => (
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-full bg-primary-100 flex items-center justify-center flex-shrink-0">
            <i className="ri-user-star-line text-primary-600 text-xs"></i>
          </span>
          <div className="min-w-0">
            <p className="font-semibold text-foreground-900 truncate max-w-[160px]">{r.referrer_name || '—'}</p>
            {r.referrer_email && <p className="text-[9px] text-foreground-400 truncate max-w-[160px]">{r.referrer_email}</p>}
          </div>
        </div>
      ),
    },
    {
      key: 'referred',
      label: 'Indicado',
      width: 180,
      sortable: true,
      sortValue: (r) => r.referred_name || r.referred_email || '',
      render: (r) => (
        <div className="min-w-0">
          <p className="text-foreground-700 truncate max-w-[160px]">{r.referred_name || '—'}</p>
          {r.referred_email && <p className="text-[9px] text-foreground-400 truncate max-w-[160px]">{r.referred_email}</p>}
        </div>
      ),
    },
    {
      key: 'referral_code',
      label: 'Código',
      width: 130,
      sortable: true,
      sortValue: (r) => r.referral_code || '',
      render: (r) => (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-secondary-100 text-secondary-800 text-[10px] font-semibold whitespace-nowrap">
          <i className="ri-ticket-2-line"></i>
          {r.referral_code || '—'}
        </span>
      ),
    },
    {
      key: 'order',
      label: 'Pedido',
      width: 120,
      align: 'right',
      sortable: true,
      sortValue: (r) => r.order_total,
      render: (r) => (
        <span className="tabular-nums text-foreground-700 whitespace-nowrap">{r.order_id ? `#${r.order_id} · ${formatBRL(r.order_total)}` : '—'}</span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      width: 140,
      sortable: true,
      sortValue: (r) => STATUS_LABELS[r.status] || r.status,
      render: (r) => (
        <select
          value={r.status}
          onChange={(e) => handleSetStatus(r.id, e.target.value as ReferralStatus)}
          onClick={(e) => e.stopPropagation()}
          className={`px-2 py-1 rounded-full text-[10px] font-semibold border-0 focus:outline-none focus:ring-2 focus:ring-primary-300 cursor-pointer ${STATUS_COLORS[r.status] || 'bg-foreground-100 text-foreground-600'}`}
        >
          {(Object.keys(STATUS_LABELS) as ReferralStatus[]).map((s) => (
            <option key={s} value={s} className="bg-background-50 text-foreground-900">{STATUS_LABELS[s]}</option>
          ))}
        </select>
      ),
    },
    {
      key: 'reward',
      label: 'Recompensa',
      width: 130,
      align: 'right',
      sortable: true,
      sortValue: (r) => r.reward_amount,
      render: (r) => (
        <span className="tabular-nums font-semibold text-primary-700 whitespace-nowrap">
          {formatBRL(r.reward_amount)}
          <span className="text-[9px] text-foreground-400 font-normal ml-1">{r.reward_type === 'percent' ? `${r.reward_value}%` : REWARD_TYPE_LABELS[r.reward_type]}</span>
        </span>
      ),
    },
    {
      key: 'created_at',
      label: 'Data',
      width: 100,
      sortable: true,
      sortValue: (r) => r.created_at,
      render: (r) => <span className="text-foreground-500 whitespace-nowrap">{fmtDate(r.created_at)}</span>,
    },
    {
      key: 'actions',
      label: '',
      width: 80,
      align: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-1">
          <button onClick={(e) => { e.stopPropagation(); setEditing(r); setModalOpen(true); }} className="w-7 h-7 flex items-center justify-center rounded-md text-foreground-400 hover:text-primary-600 hover:bg-primary-50 transition-colors cursor-pointer" title="Editar">
            <i className="ri-pencil-line text-sm"></i>
          </button>
          <button onClick={(e) => { e.stopPropagation(); setDeleteId(r.id); }} className="w-7 h-7 flex items-center justify-center rounded-md text-foreground-400 hover:text-accent-500 hover:bg-accent-50 transition-colors cursor-pointer" title="Remover">
            <i className="ri-delete-bin-line text-sm"></i>
          </button>
        </div>
      ),
    },
  ];

  const inputCls = 'w-full px-3 py-2 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900';
  const labelCls = 'block text-[10px] uppercase tracking-wide text-foreground-400 mb-1.5';

  const banners = (
    <>
      {error && (
        <div className="mb-4 px-4 py-3 rounded-lg text-sm font-medium bg-red-50 text-red-700 border border-red-200 flex items-center gap-2">
          <span className="w-4 h-4 flex items-center justify-center"><i className="ri-error-warning-line"></i></span>
          {error}
          <button onClick={refetch} className="ml-auto px-3 py-1 bg-red-600 text-white text-xs rounded-md cursor-pointer whitespace-nowrap">Tentar Novamente</button>
        </div>
      )}
      {statusMsg && (
        <div className={`mb-4 px-4 py-3 rounded-lg text-sm font-medium flex items-center gap-2 ${
          statusMsg.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'
        }`}>
          <span className="w-4 h-4 flex items-center justify-center"><i className={statusMsg.type === 'success' ? 'ri-checkbox-circle-line' : 'ri-error-warning-line'}></i></span>
          {statusMsg.text}
          <button onClick={() => setStatusMsg(null)} className="ml-auto w-5 h-5 flex items-center justify-center cursor-pointer"><i className="ri-close-line"></i></button>
        </div>
      )}
    </>
  );

  const kpiCards = [
    { label: 'Indicações', value: String(stats.total), hint: 'total cadastradas', icon: 'ri-share-forward-line', accent: 'bg-primary-100 text-primary-700' },
    { label: 'Convertidas', value: String(stats.converted + stats.rewarded), hint: `${stats.rewarded} já recompensadas`, icon: 'ri-check-double-line', accent: 'bg-green-100 text-green-700' },
    { label: 'Pendentes', value: String(stats.pending), hint: 'aguardando conversão', icon: 'ri-time-line', accent: 'bg-accent-100 text-accent-700' },
    { label: 'Recompensas', value: formatBRL(stats.totalReward), hint: `em ${stats.converted + stats.rewarded} vendas indicadas`, icon: 'ri-gift-line', accent: 'bg-secondary-100 text-secondary-700' },
  ];

  const dashboard = (
    <div className="space-y-6">
      {banners}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((k) => (
          <div key={k.label} className="bg-background-50 border border-background-200/70 rounded-lg p-4 flex items-center gap-3">
            <span className={`w-11 h-11 rounded-lg flex items-center justify-center ${k.accent}`}><i className={k.icon}></i></span>
            <span className="min-w-0">
              <span className="block text-xs text-foreground-500">{k.label}</span>
              <span className="block font-heading font-bold text-lg text-foreground-900">{k.value}</span>
              <span className="block text-[10px] text-foreground-400 truncate">{k.hint}</span>
            </span>
          </div>
        ))}
      </div>

      <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
        <div className="flex items-center gap-2 mb-4">
          <span className="w-7 h-7 rounded-lg bg-accent-100 text-accent-700 flex items-center justify-center"><i className="ri-alarm-line text-sm"></i></span>
          <h2 className="font-heading font-semibold text-foreground-900 text-sm">Lembretes de indicações</h2>
        </div>
        {stats.pendingList.length === 0 ? (
          <p className="text-sm text-foreground-500 py-6 text-center">Nada pendente — nenhuma indicação aguardando conversão.</p>
        ) : (
          <div className="space-y-2">
            {stats.pendingList.slice(0, 6).map((r) => (
              <button key={r.id} onClick={() => { setEditing(r); setModalOpen(true); }} className="w-full flex items-center gap-3 p-2.5 rounded-lg hover:bg-background-100 text-left cursor-pointer">
                <span className="w-8 h-8 rounded-lg bg-accent-100 text-accent-700 flex items-center justify-center flex-shrink-0"><i className="ri-time-line"></i></span>
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-medium text-foreground-800 truncate">{r.referrer_name || r.referrer_email || `Indicação #${r.id}`}</span>
                  <span className="block text-[11px] text-foreground-400">Aguardando conversão da venda indicada</span>
                </span>
                <span className="text-[11px] text-primary-600 font-semibold whitespace-nowrap">Abrir →</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="bg-background-50 border border-background-200/70 rounded-lg p-5">
        <h2 className="font-heading font-semibold text-foreground-900 text-sm mb-4 flex items-center gap-2">
          <span className="w-6 h-6 rounded-lg bg-secondary-100 flex items-center justify-center text-secondary-700"><i className="ri-settings-3-line text-sm"></i></span>
          Configurações do Programa
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
          <div>
            <label className={labelCls}>Programa Ativo</label>
            <div className="flex items-center gap-3 h-10">
              <button
                onClick={() => setSEnabled(!sEnabled)}
                className={`w-11 h-6 rounded-full transition-colors cursor-pointer flex items-center ${sEnabled ? 'bg-primary-500' : 'bg-background-200'}`}
              >
                <span className={`w-5 h-5 rounded-full bg-background-50 shadow-sm transition-transform ${sEnabled ? 'translate-x-5' : 'translate-x-0.5'}`}></span>
              </button>
              <span className="text-sm text-foreground-600">{sEnabled ? 'Ativo' : 'Inativo'}</span>
            </div>
          </div>
          <div>
            <label className={labelCls}>Tipo de Recompensa</label>
            <select className={inputCls} value={sType} onChange={(e) => setSType(e.target.value)}>
              <option value="percent">% da venda</option>
              <option value="fixed">Valor fixo (R$)</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>{sType === 'percent' ? 'Percentual (%)' : 'Valor Fixo (R$)'}</label>
            <input className={inputCls} type="number" min="0" step={sType === 'percent' ? '1' : '0.01'} value={sValue} onChange={(e) => setSValue(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Pedido Mínimo (R$)</label>
            <input className={inputCls} type="number" min="0" step="0.01" value={sMinOrder} onChange={(e) => setSMinOrder(e.target.value)} />
          </div>
        </div>
        <div className="mb-4">
          <label className={labelCls}>Instruções do Programa (exibidas na página de indicação)</label>
          <textarea
            className={`${inputCls} resize-none`}
            rows={3}
            maxLength={500}
            value={sInstructions}
            onChange={(e) => setSInstructions(e.target.value)}
          ></textarea>
        </div>
        <div className="flex items-center justify-end">
          <button
            onClick={handleSaveSettings}
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="w-4 h-4 flex items-center justify-center">
              {saving ? <i className="ri-loader-4-line animate-spin"></i> : <i className="ri-save-3-line"></i>}
            </span>
            {saving ? 'Salvando...' : 'Salvar Configurações'}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <AdminLayout>
      <SectionShell
        title="Programa de Indicação"
        subtitle="Gerencie indicações e recompensas — resumo nos lembretes, dados na grelha"
        dashboardLabel="Lembretes"
        gridLabel="Tabela"
        view={view}
        onViewChange={setView}
        actions={
          <button
            onClick={() => { setEditing(null); setModalOpen(true); }}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="w-4 h-4 flex items-center justify-center"><i className="ri-add-line"></i></span>
            Nova Indicação
          </button>
        }
        dashboard={dashboard}
        grid={
          <>
            {banners}
            <Grid
              columns={columns}
              rows={filtered}
              rowKey={(r) => r.id}
              density="ultra"
              loading={loading}
              searchable
              searchPlaceholder="Buscar por nome, e-mail, código..."
              searchKeys={(r) => [r.referrer_name || '', r.referrer_email || '', r.referred_name || '', r.referred_email || '', r.referral_code || '', String(r.order_id || '')]}
              initialSort={{ key: 'created_at', direction: 'desc' }}
              emptyMessage="Nenhuma indicação cadastrada"
              emptyHint="Clique em Nova Indicação para começar"
              filters={
                <div className="inline-flex items-center gap-1 flex-wrap bg-background-100 rounded-full p-1 w-fit">
                  {([
                    { key: 'all', label: `Todas (${referrals.length})` },
                    { key: 'pending', label: `Pendentes (${stats.pending})` },
                    { key: 'converted', label: `Convertidas (${stats.converted})` },
                    { key: 'rewarded', label: `Recompensadas (${stats.rewarded})` },
                  ] as { key: 'all' | ReferralStatus; label: string }[]).map((t) => (
                    <button key={t.key} type="button" onClick={() => setFilter(t.key)} className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${filter === t.key ? 'bg-background-50 text-primary-700' : 'text-foreground-500 hover:text-foreground-700'}`}>
                      {t.label}
                    </button>
                  ))}
                </div>
              }
            />
          </>
        }
      />

      {modalOpen && (
        <ReferralFormModal
          referral={editing}
          onSave={handleSaveReferral}
          onClose={() => { setModalOpen(false); setEditing(null); }}
        />
      )}

      {deleteId !== null && (
        <ConfirmDialog
          title="Remover Indicação"
          message="Esta ação remove a indicação do programa. Deseja continuar?"
          confirmLabel="Sim, Remover"
          onConfirm={handleDelete}
          onClose={() => setDeleteId(null)}
        />
      )}
    </AdminLayout>
  );
}