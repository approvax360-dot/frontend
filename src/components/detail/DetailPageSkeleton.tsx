import { cn } from '../../lib/cn';
import { detailPage } from './styles';

interface DetailPageSkeletonProps {
  className?: string;
  variant?: 'detail' | 'live';
}

export default function DetailPageSkeleton({
  className,
  variant = 'detail',
}: DetailPageSkeletonProps) {
  if (variant === 'live') {
    return (
      <div className={cn('flex h-full flex-col', detailPage.bgMuted, className)}>
        <div className="border-b border-slate-200 bg-white/95 px-4 py-4 dark:border-slate-800 dark:bg-slate-900/95 sm:px-6">
          <div className={detailPage.container}>
            <div className="h-4 w-24 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
            <div className="mt-2 h-6 w-2/3 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
            <div className="mt-3 h-2 w-full animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
          </div>
        </div>
        <div className={cn(detailPage.container, 'flex-1 space-y-4 py-6')}>
          <div className="h-[min(420px,55vh)] animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800/60" />
          <div className="h-12 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
          <div className="h-12 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
        </div>
      </div>
    );
  }

  return (
    <div className={cn('flex h-full items-center justify-center', detailPage.bgMuted, className)}>
      <div className={cn(detailPage.container, 'max-w-4xl space-y-3')}>
        <div className="h-8 w-2/3 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
        <div className="h-24 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
        <div className="h-48 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
      </div>
    </div>
  );
}
