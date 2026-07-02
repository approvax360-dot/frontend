import React from 'react';
import { getReviewStatusBadge } from '../../services/subtaskReviewApi';

interface SubtaskReviewBadgeProps {
  reviewStatus: string;
  className?: string;
  showIcon?: boolean;
}

// Dot color keyed by status — kept separate from getReviewStatusBadge's
// (much louder) `color` classes so this reads as a muted, dense pill.
const DOT_CLASSES: Record<string, string> = {
  not_submitted: 'bg-slate-400 dark:bg-slate-500',
  pending_review: 'bg-amber-400',
  approved: 'bg-emerald-400',
  revision_needed: 'bg-rose-400',
};

export const SubtaskReviewBadge: React.FC<SubtaskReviewBadgeProps> = ({
  reviewStatus,
  className = '',
}) => {
  const badge = getReviewStatusBadge(reviewStatus);
  const dot = DOT_CLASSES[reviewStatus] ?? DOT_CLASSES.not_submitted;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:bg-slate-800/80 dark:text-slate-300 ${className}`}
    >
      <span className={`h-1.5 w-1.5 flex-shrink-0 rounded-full ${dot}`} aria-hidden />
      {badge.label}
    </span>
  );
};
