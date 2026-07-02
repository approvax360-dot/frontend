import React from 'react';

interface SubtaskBadgeProps {
  status: 'pending' | 'in_progress' | 'completed' | 'blocked';
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES = {
  sm: 'text-[11px] px-2 py-0.5',
  md: 'text-xs px-2.5 py-1',
  lg: 'text-sm px-3 py-1',
};

// Dot + muted pill — mirrors the main task status indicator so subtasks read
// as part of the same visual language, not a separate louder component.
const STATUS_CONFIG: Record<SubtaskBadgeProps['status'], { dot: string; label: string }> = {
  pending: { dot: 'bg-slate-400 dark:bg-slate-500', label: 'Pending' },
  in_progress: { dot: 'bg-amber-400', label: 'In Progress' },
  completed: { dot: 'bg-emerald-400', label: 'Completed' },
  blocked: { dot: 'bg-rose-400', label: 'Blocked' },
};

const SubtaskBadge: React.FC<SubtaskBadgeProps> = ({ status, size = 'md' }) => {
  const config = STATUS_CONFIG[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full bg-slate-100 font-medium text-slate-600 dark:bg-slate-800/80 dark:text-slate-300 ${SIZE_CLASSES[size]}`}
    >
      <span className={`h-1.5 w-1.5 flex-shrink-0 rounded-full ${config.dot}`} aria-hidden />
      {config.label}
    </span>
  );
};

export default SubtaskBadge;
