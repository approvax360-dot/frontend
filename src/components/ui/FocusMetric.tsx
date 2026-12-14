import { cn } from '../../lib/cn';

export type FocusMetricTone = 'neutral' | 'attention' | 'critical';

interface FocusMetricProps {
  title: string;
  subtitle: string;
  value: number | string;
  active?: boolean;
  loading?: boolean;
  tone?: FocusMetricTone;
  onClick: () => void;
  /** Tighter tile for mobile horizontal focus strip */
  compact?: boolean;
}

const TONE_VALUE: Record<FocusMetricTone, string> = {
  neutral: 'text-ink-primary',
  attention: 'text-status-attention',
  critical: 'text-status-critical',
};

export default function FocusMetric({
  title,
  subtitle,
  value,
  active = false,
  loading = false,
  tone = 'neutral',
  onClick,
  compact = false,
}: FocusMetricProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${title}: ${value} ${subtitle}`}
      aria-pressed={active}
      className={cn(
        'group relative flex flex-col justify-center text-left transition-colors duration-fast',
        compact
          ? cn(
              'h-[3.25rem] rounded-lg px-2.5',
              active ? 'bg-primary-muted' : 'bg-surface-raised/70',
            )
          : 'h-14 gap-0.5 px-3',
      )}
    >
      {loading ? (
        <div className="h-5 w-10 animate-pulse rounded bg-border-subtle dark:bg-slate-700" />
      ) : (
        <span
          className={cn(
            'font-semibold tabular-nums leading-tight transition-colors duration-fast',
            compact ? 'text-lg' : 'text-xl',
            TONE_VALUE[tone],
          )}
        >
          {value}
        </span>
      )}
      <span className="truncate text-caption text-ink-caption">{subtitle}</span>
      <span
        aria-hidden
        className={cn(
          'absolute bottom-1 h-px origin-left scale-x-0 bg-accent transition-transform duration-fast ease-enterprise',
          compact ? 'inset-x-2' : 'inset-x-3',
          active ? 'scale-x-100' : 'group-hover:scale-x-100',
        )}
      />
    </button>
  );
}
