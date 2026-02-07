import React from 'react';
import { getReviewStatusBadge } from '../../services/subtaskReviewApi';

interface SubtaskReviewBadgeProps {
  reviewStatus: string;
  className?: string;
  showIcon?: boolean;
}

export const SubtaskReviewBadge: React.FC<SubtaskReviewBadgeProps> = ({
  reviewStatus,
  className = '',
  showIcon = true,
}) => {
  const badge = getReviewStatusBadge(reviewStatus);

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.color} ${className}`}
    >
      {showIcon && <span>{badge.icon}</span>}
      <span>{badge.label}</span>
    </span>
  );
};
