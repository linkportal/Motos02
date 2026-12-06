import { BRANDS } from '@/config/brands';

interface PlatformFilterProps {
  value: string;
  onChange: (value: string) => void;
  showAllLabel?: string;
}

export default function PlatformFilter({
  value,
  onChange,
  showAllLabel = 'Todos os departamentos',
}: PlatformFilterProps) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="px-3 py-2 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900 cursor-pointer"
    >
      <option value="all">{showAllLabel}</option>
      {BRANDS.map((b) => (
        <option key={b.key} value={b.key}>
          {b.shortLabel}
        </option>
      ))}
    </select>
  );
}