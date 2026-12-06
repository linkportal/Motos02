interface SettingManagerCardProps {
  icon: string;
  tone: 'primary' | 'accent' | 'secondary' | 'foreground';
  title: string;
  description: string;
  actionLabel: string;
  onOpen: () => void;
}

const TONE_CLASSES: Record<SettingManagerCardProps['tone'], string> = {
  primary: 'bg-primary-100 text-primary-700',
  accent: 'bg-accent-100 text-accent-700',
  secondary: 'bg-secondary-100 text-secondary-700',
  foreground: 'bg-foreground-100 text-foreground-700',
};

export default function SettingManagerCard({
  icon,
  tone,
  title,
  description,
  actionLabel,
  onOpen,
}: SettingManagerCardProps) {
  return (
    <div className="flex flex-col gap-2 p-3 rounded-lg border border-background-200/70 bg-background-100/60">
      <div className="flex items-center gap-2">
        <span className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ${TONE_CLASSES[tone]}`}>
          <i className={`${icon} text-sm`}></i>
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground-900 truncate">{title}</p>
          <p className="text-[11px] text-foreground-500 line-clamp-2">{description}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={onOpen}
        className="mt-auto inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-foreground-700 border border-background-200/70 bg-background-50 rounded-lg hover:bg-background-200/60 transition-colors cursor-pointer whitespace-nowrap"
      >
        <span className="w-4 h-4 flex items-center justify-center"><i className="ri-settings-3-line"></i></span>
        {actionLabel}
      </button>
    </div>
  );
}