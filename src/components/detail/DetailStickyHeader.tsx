import { cn } from '../../lib/cn';
import { detailPage } from './styles';

interface DetailStickyHeaderProps {
  backLabel?: string;
  onBack: () => void;
  breadcrumb: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}

export default function DetailStickyHeader({
  backLabel = 'Back',
  onBack,
  breadcrumb,
  actions,
  className,
}: DetailStickyHeaderProps) {
  return (
    <header
      className={cn(
        'fixed top-[68px] left-0 lg:left-[256px] right-0 z-10 border-b border-slate-100 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 print:hidden',
        className,
      )}
    >
      <div className={cn(detailPage.container, 'flex items-center justify-between gap-3 py-2.5')}>
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            {backLabel}
          </button>
          <div className="h-4 w-px shrink-0 bg-slate-200 dark:bg-slate-700" />
          <nav className="flex min-w-0 items-center gap-1.5 overflow-hidden text-sm text-slate-500 dark:text-slate-400">
            {breadcrumb}
          </nav>
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}
