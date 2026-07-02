import { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';

export interface NavItemProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  icon?: ReactNode;
  badge?: ReactNode;
  attentionBadge?: boolean;
}

export default function NavItem({
  active = false,
  icon,
  badge,
  attentionBadge = false,
  className,
  children,
  ...props
}: NavItemProps) {
  return (
    <button
      type="button"
      aria-current={active ? 'page' : undefined}
      className={cn(
        'relative flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-body transition-colors duration-fast ease-enterprise',
        active
          ? 'bg-accent-muted font-medium text-ink-primary'
          : 'text-ink-secondary hover:bg-surface-raised/80 hover:text-ink-primary',
        className,
      )}
      {...props}
    >
      {active && (
        <span
          className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-accent"
          aria-hidden
        />
      )}
      {icon && <span className="flex shrink-0 text-ink-secondary">{icon}</span>}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {badge != null && badge !== false && (
        <span
          className={cn(
            'flex-shrink-0 rounded-full px-2 py-0.5 text-caption font-medium tabular-nums',
            attentionBadge
              ? 'bg-status-attention-muted text-status-attention'
              : 'bg-surface text-ink-secondary dark:bg-slate-800',
          )}
        >
          {badge}
        </span>
      )}
    </button>
  );
}
