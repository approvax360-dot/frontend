import { ReactNode } from 'react';

interface InsightsAccordionProps {
  expanded: boolean;
  onToggle: () => void;
  loading?: boolean;
  children: ReactNode;
}

const PREVIEW_ITEMS = [
  'Organization Health',
  'Execution Flow',
  'Decision Velocity',
  'Congestion Intelligence',
];

const InsightsAccordion = ({ expanded, onToggle, loading, children }: InsightsAccordionProps) => {
  return (
    <div className="rounded-2xl border border-slate-200/60 dark:border-slate-700/50 bg-white/80 dark:bg-slate-800/40 backdrop-blur-xl shadow-sm overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-700/20"
        aria-expanded={expanded}
      >
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Executive Insights</h2>
          {!expanded && (
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {PREVIEW_ITEMS.join(' · ')}
            </p>
          )}
        </div>
        <span className="flex shrink-0 items-center gap-1.5 text-sm font-medium text-indigo-600 dark:text-indigo-400">
          {expanded ? (
            <>
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
              </svg>
              Hide
            </>
          ) : (
            <>
              Expand
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </>
          )}
        </span>
      </button>

      {expanded && (
        <div className="border-t border-slate-100 dark:border-slate-700/50 px-6 py-6">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500 dark:text-slate-400">
              <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-indigo-500 dark:border-slate-600 dark:border-t-indigo-400" />
              Loading executive analytics…
            </div>
          ) : (
            children
          )}
        </div>
      )}
    </div>
  );
};

export default InsightsAccordion;
