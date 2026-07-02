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
}: FocusMetricProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${title}: ${value} ${subtitle}`}
      aria-pressed={active}
      className="group relative flex h-14 flex-col justify-center gap-0.5 px-3 text-left"
    >
      {loading ? (
        <div className="h-5 w-10 animate-pulse rounded bg-border-subtle dark:bg-slate-700" />
      ) : (
        <span
          className={cn(
            'text-xl font-semibold tabular-nums leading-tight transition-colors duration-fast',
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
          'absolute inset-x-3 bottom-1 h-px origin-left scale-x-0 bg-accent transition-transform duration-fast ease-enterprise',
          active ? 'scale-x-100' : 'group-hover:scale-x-100',
        )}
      />
    </button>
  );
}
