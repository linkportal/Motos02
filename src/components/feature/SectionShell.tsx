import type { ReactNode } from 'react';

export type SectionView = 'dashboard' | 'grid';

export interface SectionTab {
  key: string;
  label: string;
  icon?: string;
}

interface SectionShellProps {
  title: string;
  subtitle?: string;
  view: SectionView;
  onViewChange?: (view: SectionView) => void;
  dashboard: ReactNode;
  grid: ReactNode;
  /** Ações extras no cabeçalho (botões). */
  actions?: ReactNode;
  dashboardLabel?: string;
  gridLabel?: string;
  /**
   * Sub-views do assunto. Mantidos na assinatura por compatibilidade, mas a
   * seleção agora é feita por filtros internos da tabela / menu lateral.
   */
  tabs?: SectionTab[];
  activeTab?: string;
  onTabChange?: (key: string) => void;
  /** Mantido por compatibilidade. */
  hideViewTabs?: boolean;
  /** Oculta o cabeçalho (título/subtítulo) quando a seção é embutida em outra tela. */
  hideHeader?: boolean;
  /** Mostra os indicadores (dashboard) e a tabela juntos, um abaixo do outro. */
  stacked?: boolean;
}

/**
 * Shell padrão do sistema para um "assunto" do admin.
 *
 * A troca entre **Dashboard/Lembretes** (indicadores) e **Tabela** (planilha de
 * dados) é feita **exclusivamente pelo menu lateral** via `?view=dashboard|grid`.
 * A tela não exibe mais a barra de abas no topo — cada item do menu abre direto
 * a view correspondente.
 */
export default function SectionShell({
  title,
  subtitle,
  view,
  dashboard,
  grid,
  actions,
  hideHeader = false,
  stacked = false,
}: SectionShellProps) {
  return (
    <div className={`px-4 md:px-6 py-6 md:py-8 max-w-7xl ${view === 'grid' && !stacked ? 'pb-2' : ''}`}>
      {!hideHeader && (
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 mb-5">
          <div>
            <h1 className="font-heading font-bold text-2xl md:text-3xl text-foreground-900 mb-1">{title}</h1>
            {subtitle && <p className="text-sm text-foreground-500">{subtitle}</p>}
          </div>
          {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
        </div>
      )}

      {hideHeader && actions && (
        <div className="flex items-center justify-end gap-2 flex-wrap mb-4">{actions}</div>
      )}

      <div>
        {stacked ? (
          <div className="space-y-6">
            {dashboard}
            {grid}
          </div>
        ) : view === 'dashboard' ? (
          dashboard
        ) : (
          grid
        )}
      </div>
    </div>
  );
}