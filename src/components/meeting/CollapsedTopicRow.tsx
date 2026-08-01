import { cn } from '../../lib/cn';

interface CollapsedTopicRowProps {
  displayNumber?: string | null;
  title: string;
  isDiscussed: boolean;
  isNext?: boolean;
  actionCount: number;
  onClick: () => void;
}

export default function CollapsedTopicRow({
  displayNumber,
  title,
  isDiscussed,
  isNext,
  actionCount,
  onClick,
}: CollapsedTopicRowProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex w-full items-center gap-3 rounded-lg border px-4 py-3 text-left transition-colors',
        isDiscussed
          ? 'border-slate-100 bg-slate-50/80 text-slate-500 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900/30 dark:text-slate-400 dark:hover:bg-slate-800/40'
          : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900/20 dark:hover:border-slate-600',
      )}
    >
      <span
        className={cn(
          'flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold',
          isDiscussed
            ? 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
            : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400',
        )}
        aria-hidden
      >
        {isDiscussed ? '✓' : '○'}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          {displayNumber && (
            <span className="text-xs tabular-nums text-slate-400">{displayNumber}</span>
          )}
          <span className="truncate text-sm font-medium text-slate-800 dark:text-slate-200">
            {title}
          </span>
        </div>
        {(isNext || actionCount > 0) && (
          <p className="mt-0.5 text-xs text-slate-400">
            {isNext && 'Up next'}
            {isNext && actionCount > 0 && ' · '}
            {actionCount > 0 && `${actionCount} action${actionCount !== 1 ? 's' : ''}`}
          </p>
        )}
      </div>
    </button>
  );
}
