import { cn } from '../../lib/cn';

interface FormSectionCardProps {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  innerRef?: (el: HTMLDivElement | null) => void;
}

export default function FormSectionCard({
  title,
  subtitle,
  right,
  children,
  className,
  innerRef,
}: FormSectionCardProps) {
  return (
    <section
      ref={innerRef}
      className={cn(
        'scroll-mt-28 rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800/60',
        className,
      )}
    >
      <header className="flex items-center justify-between border-b border-slate-100 px-4 py-4 sm:px-6 sm:py-5 dark:border-slate-700">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h2>
          {subtitle && (
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>
          )}
        </div>
        {right}
      </header>
      <div className="px-4 py-5 sm:px-6 sm:py-6">{children}</div>
    </section>
  );
}

export function FormSectionSkeleton() {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-800/60">
      <div className="h-5 w-40 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
      <div className="mt-4 space-y-3">
        <div className="h-10 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
        <div className="h-10 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
        <div className="h-24 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
      </div>
    </div>
  );
}
