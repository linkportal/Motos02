/** Paleta única usada por status e tipos de compra (selo e bolinha de cor). */

export const PURCHASE_COLOR_OPTIONS = [
  'foreground',
  'secondary',
  'primary',
  'accent',
  'yellow',
  'green',
  'red',
];

export const PURCHASE_BADGE_CLASSES: Record<string, string> = {
  foreground: 'bg-foreground-100 text-foreground-600',
  secondary: 'bg-secondary-100 text-secondary-700',
  primary: 'bg-primary-100 text-primary-700',
  accent: 'bg-accent-100 text-accent-700',
  yellow: 'bg-yellow-100 text-yellow-700',
  green: 'bg-green-100 text-green-700',
  red: 'bg-red-100 text-red-700',
};

export const PURCHASE_DOT_CLASSES: Record<string, string> = {
  foreground: 'bg-foreground-400',
  secondary: 'bg-secondary-500',
  primary: 'bg-primary-500',
  accent: 'bg-accent-500',
  yellow: 'bg-yellow-500',
  green: 'bg-green-500',
  red: 'bg-red-500',
};

export const PURCHASE_COLOR_LABELS: Record<string, string> = {
  foreground: 'Cinza',
  secondary: 'Secundária',
  primary: 'Principal',
  accent: 'Destaque',
  yellow: 'Amarelo',
  green: 'Verde',
  red: 'Vermelho',
};

export function purchaseBadge(color?: string | null): string {
  return PURCHASE_BADGE_CLASSES[color || 'secondary'] || PURCHASE_BADGE_CLASSES.secondary;
}

export function purchaseDot(color?: string | null): string {
  return PURCHASE_DOT_CLASSES[color || 'secondary'] || PURCHASE_DOT_CLASSES.secondary;
}