import { cn } from '../../lib/cn';

const STATUS_STYLES: Record<string, string> = {
  open: 'bg-surface text-ink-secondary dark:bg-slate-800',
  in_progress: 'bg-surface text-ink-primary dark:bg-slate-800 border-l-2 border-status-attention pl-1.5',
  pending_approval: 'bg-primary-muted text-primary',
  pending_review: 'bg-primary-muted text-primary',
  completed: 'bg-status-success-muted text-status-success',
  overdue: 'bg-status-critical-muted text-status-critical',
  rejected: 'bg-status-critical-muted text-status-critical',
  changes_requested: 'bg-status-attention-muted text-status-attention',
  cancelled: 'bg-surface text-ink-caption dark:bg-slate-800',
  on_hold: 'bg-surface text-ink-secondary dark:bg-slate-800',
};

export const STATUS_LABELS: Record<string, string> = {
  open: 'Open',
  in_progress: 'In Progress',
  pending_approval: 'Pending Approval',
  pending_review: 'Pending Review',
  completed: 'Completed',
  overdue: 'Overdue',
  rejected: 'Rejected',
  changes_requested: 'Changes Requested',
  cancelled: 'Cancelled',
  on_hold: 'On Hold',
};

interface StatusBadgeProps {
  status: string;
  className?: string;
  label?: string;
}

export default function StatusBadge({ status, className, label }: StatusBadgeProps) {
  const displayStatus = status?.toLowerCase().replace(/\s+/g, '_') ?? 'open';
  return (
    <span
      className={cn(
        'inline-flex rounded-full px-2 py-0.5 text-caption font-medium ring-1 ring-transparent transition-shadow duration-fast group-hover:ring-current/20',
        STATUS_STYLES[displayStatus] ?? STATUS_STYLES.open,
        className,
      )}
    >
      {label ?? STATUS_LABELS[displayStatus] ?? status}
    </span>
  );
}

export function getStatusBadgeClasses(status: string): string {
  const displayStatus = status?.toLowerCase().replace(/\s+/g, '_') ?? 'open';
  return STATUS_STYLES[displayStatus] ?? STATUS_STYLES.open;
}
