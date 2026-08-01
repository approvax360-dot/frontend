import { cn } from '../../lib/cn';

export interface MetaCellProps {
  label: string;
  children: React.ReactNode;
  emphasis?: 'high' | 'normal' | 'low';
  className?: string;
}

export default function MetaCell({
  label,
  children,
  emphasis = 'normal',
  className,
}: MetaCellProps) {
  return (
    <div className={className}>
      <p className="text-[11px] font-normal uppercase tracking-wider text-slate-400">{label}</p>
      <div
        className={cn(
          'mt-0.5',
          emphasis === 'high'
            ? 'text-[15px] font-semibold text-slate-900 dark:text-slate-100'
            : emphasis === 'low'
              ? 'text-[13px] font-medium text-slate-500 dark:text-slate-400'
              : 'text-sm font-semibold text-slate-700 dark:text-slate-200',
        )}
      >
        {children}
      </div>
    </div>
  );
}
