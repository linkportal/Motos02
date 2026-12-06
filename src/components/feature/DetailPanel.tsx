import type { ReactNode } from 'react';

interface DetailGridProps {
  children: ReactNode;
}

/** Grade responsiva de cartões de campo (mestre-escravo). */
export function DetailGrid({ children }: DetailGridProps) {
  return <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-4">{children}</div>;
}

interface DetailCardProps {
  children: ReactNode;
  className?: string;
}

/** Cartão de campo com fundo leve para agrupar informações. */
export function DetailCard({ children, className = '' }: DetailCardProps) {
  return <div className={`bg-background-100 rounded-lg p-3.5 ${className}`}>{children}</div>;
}

interface DetailLabelProps {
  icon: string;
  children: ReactNode;
}

/** Rótulo com ícone para cada grupo de campos. */
export function DetailLabel({ icon, children }: DetailLabelProps) {
  return (
    <p className="text-[10px] uppercase tracking-wide text-foreground-400 mb-2 flex items-center gap-1.5">
      <span className="w-3.5 h-3.5 flex items-center justify-center text-foreground-400">
        <i className={icon}></i>
      </span>
      {children}
    </p>
  );
}

/** Linha de valor exibida dentro de um cartão. */
export function DetailRow({ label, value, strong = false }: { label: string; value: ReactNode; strong?: boolean }) {
  return (
    <p className={`${strong ? 'text-foreground-900 font-semibold' : 'text-foreground-700'} text-xs leading-relaxed`}>
      <span className="text-foreground-400 mr-1">{label}:</span>
      {value}
    </p>
  );
}

/** Rodapé de ações alinhado à direita. */
export function PanelFooter({ children }: { children: ReactNode }) {
  return (
    <div className="mt-4 pt-3 border-t border-background-200/70 flex flex-wrap items-center justify-end gap-2">
      {children}
    </div>
  );
}

interface ActionButtonProps {
  onClick: () => void;
  icon: string;
  children: ReactNode;
  tone?: 'default' | 'primary' | 'danger';
  disabled?: boolean;
}

/** Botão de ação padrão do painel. */
export function ActionButton({ onClick, icon, children, tone = 'default', disabled = false }: ActionButtonProps) {
  const tones: Record<string, string> = {
    default: 'text-foreground-600 border-background-200/70 hover:bg-background-100',
    primary: 'bg-primary-500 text-background-50 hover:bg-primary-600 border-transparent',
    danger: 'text-red-600 border-red-200 hover:bg-red-50',
  };
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border rounded-lg transition-colors whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${tones[tone]}`}
    >
      <span className="w-3.5 h-3.5 flex items-center justify-center">
        <i className={icon}></i>
      </span>
      {children}
    </button>
  );
}

/** Cabeçalho resumido do painel: destaque do valor total + badge de status. */
export function DetailSummary({
  icon,
  badge,
  title,
  value,
  valueHint,
}: {
  icon: string;
  badge: ReactNode;
  title: string;
  value: ReactNode;
  valueHint?: string;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-3 bg-primary-50/50 border border-primary-100 rounded-lg p-3.5 mb-4">
      <span className="w-9 h-9 rounded-lg bg-primary-100 flex items-center justify-center flex-shrink-0">
        <i className={`${icon} text-primary-600 text-base`}></i>
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <p className="font-heading font-semibold text-foreground-900 text-sm truncate">{title}</p>
          {badge}
        </div>
        {valueHint && <p className="text-[11px] text-foreground-500 mt-0.5">{valueHint}</p>}
      </div>
      <div className="text-left sm:text-right flex-shrink-0">
        <p className="text-[10px] uppercase tracking-wide text-foreground-400">Total</p>
        <p className="font-heading font-bold text-xl text-foreground-900 whitespace-nowrap">{value}</p>
      </div>
    </div>
  );
}