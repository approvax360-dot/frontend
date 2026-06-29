import type { FocusPreset } from '../../stores/filterStore';
import type { WorkspaceFocusDto } from '../../hooks/useWorkspaceFocusQuery';

const cn = (...classes: Array<string | false | null | undefined>) =>
  classes.filter(Boolean).join(' ');

type CardDef = {
  preset: FocusPreset;
  key: keyof WorkspaceFocusDto;
  title: string;
  subtitle: string;
  accentBar: string;
  valueClass: string;
};

const CARDS: CardDef[] = [
  {
    preset: 'needsAttention',
    key: 'needsAttention',
    title: 'My Focus',
    subtitle: 'Needs attention',
    accentBar: 'bg-indigo-500',
    valueClass: 'text-indigo-600 dark:text-indigo-400',
  },
  {
    preset: 'dueToday',
    key: 'dueToday',
    title: 'Due Today',
    subtitle: 'High priority',
    accentBar: 'bg-amber-500',
    valueClass: 'text-amber-600 dark:text-amber-400',
  },
  {
    preset: 'overdue',
    key: 'overdue',
    title: 'Overdue',
    subtitle: 'Take action',
    accentBar: 'bg-red-500',
    valueClass: 'text-red-600 dark:text-red-400',
  },
  {
    preset: 'inProgress',
    key: 'inProgress',
    title: 'In Progress',
    subtitle: 'On track',
    accentBar: 'bg-sky-500',
    valueClass: 'text-sky-600 dark:text-sky-400',
  },
  {
    preset: 'completedMonth',
    key: 'completedThisMonth',
    title: 'Completed',
    subtitle: 'This month',
    accentBar: 'bg-emerald-500',
    valueClass: 'text-emerald-600 dark:text-emerald-400',
  },
];

interface WorkspaceFocusCardsProps {
  data?: WorkspaceFocusDto;
  loading?: boolean;
  activePreset: FocusPreset;
  activeListTotal?: number;
  onSelect: (preset: FocusPreset) => void;
}

export default function WorkspaceFocusCards({
  data,
  loading,
  activePreset,
  activeListTotal,
  onSelect,
}: WorkspaceFocusCardsProps) {
  return (
    <div className="border-b border-slate-200/80 bg-white/60 px-3 py-1 dark:border-slate-700/80 dark:bg-slate-900/30">
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-5">
        {CARDS.map((card) => {
          const active = activePreset === card.preset;
          const bucketCount = data?.[card.key] ?? 0;
          const value =
            active && activeListTotal !== undefined ? activeListTotal : bucketCount;
          return (
            <button
              key={card.preset}
              type="button"
              onClick={() => onSelect(active ? 'none' : card.preset)}
              className={cn(
                'relative flex h-[58px] flex-col justify-center overflow-hidden rounded-md border px-2.5 text-left transition-all',
                active
                  ? 'border-indigo-400/60 bg-indigo-50/80 shadow-sm dark:border-indigo-500/50 dark:bg-indigo-950/30'
                  : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50 dark:hover:border-slate-600',
              )}
            >
              {active && (
                <span
                  className={cn('absolute left-0 top-0 h-full w-1', card.accentBar)}
                  aria-hidden
                />
              )}
              <div className="flex items-center gap-1.5">
                {active && (
                  <svg className="h-3 w-3 text-indigo-500" viewBox="0 0 20 20" fill="currentColor">
                    <path
                      fillRule="evenodd"
                      d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                      clipRule="evenodd"
                    />
                  </svg>
                )}
                <p className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {card.title}
                </p>
              </div>
              {loading ? (
                <div className="mt-1 h-6 w-10 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
              ) : (
                <p className={cn('text-lg font-bold leading-tight tabular-nums', card.valueClass)}>
                  {value}
                </p>
              )}
              <p className="truncate text-[10px] text-slate-400 dark:text-slate-500">{card.subtitle}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
