interface StatusBadgeProps {
  variant: 'success' | 'danger' | 'warning' | 'info' | 'neutral';
  label: string;
  pulse?: boolean;
}

const STYLES: Record<StatusBadgeProps['variant'], string> = {
  success: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  danger: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border-rose-200 dark:border-rose-800',
  warning: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  info: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300 border-sky-200 dark:border-sky-800',
  neutral: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700',
};

const DOT_STYLES: Record<StatusBadgeProps['variant'], string> = {
  success: 'bg-emerald-500',
  danger: 'bg-rose-500',
  warning: 'bg-amber-500',
  info: 'bg-sky-500',
  neutral: 'bg-slate-400',
};

export function StatusBadge({ variant, label, pulse }: StatusBadgeProps) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${STYLES[variant]}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${DOT_STYLES[variant]} ${pulse ? 'animate-pulse' : ''}`} />
      {label}
    </span>
  );
}
