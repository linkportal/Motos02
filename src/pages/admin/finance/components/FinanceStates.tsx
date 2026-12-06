import type { ReactNode } from 'react';

interface FinanceLoadingProps {
  label: string;
}

export function FinanceLoading({ label }: FinanceLoadingProps) {
  return (
    <div className="flex items-center justify-center py-20 text-foreground-500">
      <span className="w-6 h-6 border-2 border-primary-500 border-t-transparent rounded-full animate-spin mr-3"></span>
      {label}
    </div>
  );
}

interface FinanceErrorProps {
  message: string;
  onRetry: () => void;
}

export function FinanceError({ message, onRetry }: FinanceErrorProps) {
  return (
    <div className="bg-red-50 border border-red-200 rounded-lg p-8 text-center">
      <span className="w-12 h-12 mx-auto flex items-center justify-center text-red-400 mb-3">
        <i className="ri-error-warning-line text-3xl"></i>
      </span>
      <p className="font-heading font-semibold text-red-800 text-sm mb-1">Não foi possível carregar</p>
      <p className="text-red-700 text-sm mb-4 break-words">{message}</p>
      <button
        onClick={onRetry}
        className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap"
      >
        <span className="w-4 h-4 flex items-center justify-center"><i className="ri-refresh-line"></i></span>
        Tentar novamente
      </button>
    </div>
  );
}

interface FinanceEmptyProps {
  icon: string;
  title: string;
  hint?: string;
  action?: ReactNode;
}

export function FinanceEmpty({ icon, title, hint, action }: FinanceEmptyProps) {
  return (
    <div className="bg-background-100 rounded-lg py-16 px-4 text-center">
      <span className="w-14 h-14 mx-auto flex items-center justify-center text-foreground-300 mb-3">
        <i className={`${icon} text-3xl`}></i>
      </span>
      <p className="text-foreground-700 font-medium text-sm">{title}</p>
      {hint && <p className="text-foreground-400 text-xs mt-1 max-w-sm mx-auto">{hint}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}