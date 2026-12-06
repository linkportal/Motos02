const PLATFORM_META: Record<string, { label: string; icon: string; className: string }> = {
  moto: { label: 'Motos', icon: 'ri-motorbike-line', className: 'bg-secondary-100 text-secondary-900' },
  bike: { label: 'Bikes', icon: 'ri-bike-line', className: 'bg-emerald-100 text-emerald-900' },
  calcados: { label: 'Calçados', icon: 'ri-footprint-line', className: 'bg-accent-100 text-accent-900' },
  joias: { label: 'Joias', icon: 'ri-vip-crown-2-line', className: 'bg-rose-100 text-rose-900' },
  eroticos: { label: 'Íntimos', icon: 'ri-heart-pulse-line', className: 'bg-pink-100 text-pink-900' },
  imoveis: { label: 'Imóveis', icon: 'ri-home-5-line', className: 'bg-amber-100 text-amber-900' },
  empilhadeiras: { label: 'Empilhadeiras', icon: 'ri-truck-line', className: 'bg-slate-200 text-slate-900' },
};

export function platformLabel(code?: string | null): string {
  return (code && PLATFORM_META[code]?.label) || 'Sem departamento';
}

interface PlatformBadgeProps {
  code?: string | null;
  size?: 'sm' | 'xs';
}

export default function PlatformBadge({ code, size = 'sm' }: PlatformBadgeProps) {
  const meta = code ? PLATFORM_META[code] : undefined;
  const icon = meta?.icon || 'ri-global-line';
  const color = meta?.className || 'bg-background-100 text-foreground-400';

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-semibold whitespace-nowrap ${color} ${
        size === 'xs' ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-0.5 text-xs'
      }`}
    >
      <span className={`w-3 h-3 flex items-center justify-center ${size === 'xs' ? 'text-[9px]' : 'text-[11px]'}`}>
        <i className={icon}></i>
      </span>
      {platformLabel(code)}
    </span>
  );
}