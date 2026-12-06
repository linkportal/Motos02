import { authFlowLabel, isGenericGuide } from '@/config/connectionGuides';
import { channelKindLabel, type PurchaseChannelMeta } from '@/lib/purchaseChannels';

export interface ConnectionUsage {
  /** Quantos canais existem usando esta conexão. */
  channels: number;
  /** Data da sincronização mais recente entre esses canais. */
  lastSync: string | null;
}

interface ConnectionCardProps {
  connection: PurchaseChannelMeta;
  usage?: ConnectionUsage;
  onEdit: () => void;
  onDelete: () => void;
}

function fmtLastSync(value?: string | null): string {
  if (!value) return 'nunca sincronizada';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function ConnectionCard({ connection, usage, onEdit, onDelete }: ConnectionCardProps) {
  const steps = connection.steps || [];
  const kindLabel = channelKindLabel(connection.kind);
  const generic = isGenericGuide(connection.id);
  const integrated = connection.integrated === true;
  const channelCount = usage?.channels ?? 0;

  return (
    <article className="rounded-xl border border-background-200/70 bg-background-50 p-4 flex flex-col gap-3 h-full">
      <div className="flex items-start gap-2.5">
        <span className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${connection.accent}`}>
          <i className={`${connection.icon} text-base`}></i>
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-heading font-semibold text-sm text-foreground-900 truncate">{connection.name}</h3>
          <p className="text-[10px] text-foreground-400 truncate">
            {connection.country} · {connection.currency}
          </p>
        </div>
        <span
          className={`px-1.5 py-0.5 rounded-full text-[9px] font-semibold whitespace-nowrap ${
            connection.active !== false
              ? 'bg-green-100 text-green-700'
              : 'bg-background-100 text-foreground-500'
          }`}
        >
          {connection.active !== false ? 'Disponível' : 'Inativa'}
        </span>
      </div>

      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="px-1.5 py-0.5 rounded-full text-[9px] font-semibold bg-primary-100 text-primary-700 whitespace-nowrap">
          {kindLabel}
        </span>
        <span className="px-1.5 py-0.5 rounded-full text-[9px] font-semibold bg-secondary-100 text-secondary-800 whitespace-nowrap">
          {authFlowLabel(connection.auth_flow)}
        </span>
        {integrated ? (
          <span
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-semibold bg-green-100 text-green-700 whitespace-nowrap"
            title="Existe integração automática publicada para esta conexão"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-green-500"></span>
            Integração ativa
          </span>
        ) : (
          <span
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-semibold bg-amber-100 text-amber-700 whitespace-nowrap"
            title="Ainda não existe integração automática: o canal é cadastro + importação"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
            Sem integração
          </span>
        )}
        {generic && (
          <span
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-semibold bg-background-100 text-foreground-500 whitespace-nowrap"
            title="O passo a passo desta conexão ainda é o texto genérico"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-foreground-300"></span>
            Texto genérico
          </span>
        )}
      </div>

      <p className="text-[11px] leading-relaxed text-foreground-600 line-clamp-4 flex-1">{connection.explain}</p>

      <div className="rounded-lg bg-background-100/70 px-2.5 py-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-foreground-700 whitespace-nowrap">
          <span className="w-3 h-3 flex items-center justify-center text-secondary-600">
            <i className="ri-store-2-line"></i>
          </span>
          {channelCount} {channelCount === 1 ? 'canal' : 'canais'}
        </span>
        <span className="inline-flex items-center gap-1 text-[10px] text-foreground-500 whitespace-nowrap">
          <span className="w-3 h-3 flex items-center justify-center text-foreground-400">
            <i className="ri-time-line"></i>
          </span>
          {fmtLastSync(usage?.lastSync)}
        </span>
        <span className="inline-flex items-center gap-1 text-[10px] text-foreground-400 whitespace-nowrap">
          <span className="w-3 h-3 flex items-center justify-center">
            <i className="ri-list-check-2"></i>
          </span>
          {steps.length} passo{steps.length === 1 ? '' : 's'}
        </span>
      </div>

      <div className="flex items-center justify-between gap-2 pt-2 border-t border-background-200/70">
        {connection.docs_url ? (
          <a
            href={connection.docs_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[10px] font-semibold text-primary-600 hover:underline whitespace-nowrap max-w-[150px]"
          >
            <span className="w-3 h-3 flex items-center justify-center flex-shrink-0">
              <i className="ri-external-link-line"></i>
            </span>
            <span className="truncate">Documentação</span>
          </a>
        ) : (
          <span className="text-[10px] text-foreground-300 whitespace-nowrap">Sem documentação</span>
        )}

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onEdit}
            className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-primary-100 text-primary-600 cursor-pointer"
            title="Editar esta conexão"
          >
            <i className="ri-edit-line text-sm"></i>
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-red-50 text-red-500 cursor-pointer"
            title="Excluir esta conexão"
          >
            <i className="ri-delete-bin-line text-sm"></i>
          </button>
        </div>
      </div>
    </article>
  );
}