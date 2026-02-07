import React from 'react';
import { SubtaskReviewHistory as ReviewHistoryItem } from '../../services/subtaskReviewApi';

interface SubtaskReviewHistoryProps {
  reviewHistory: ReviewHistoryItem[];
  className?: string;
}

export const SubtaskReviewHistory: React.FC<SubtaskReviewHistoryProps> = ({
  reviewHistory,
  className = '',
}) => {
  if (!reviewHistory || reviewHistory.length === 0) {
    return null;
  }

  const getActionIcon = (action: string) => {
    switch (action) {
      case 'submitted':
      case 'auto_submitted':
        return '📤';
      case 'approved':
        return '✅';
      case 'revision_requested':
        return '⚠️';
      default:
        return '•';
    }
  };

  const getActionLabel = (action: string) => {
    switch (action) {
      case 'submitted':
        return 'Submitted for review';
      case 'auto_submitted':
        return 'Auto-submitted for review';
      case 'approved':
        return 'Approved';
      case 'revision_requested':
        return 'Changes requested';
      default:
        return action.replace(/_/g, ' ');
    }
  };

  const formatTimestamp = (timestamp: string) => {
    try {
      const date = new Date(timestamp);
      return new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      }).format(date);
    } catch {
      return timestamp;
    }
  };

  return (
    <div className={`space-y-3 ${className}`}>
      <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
        Review History
      </h4>

      <div className="space-y-3">
        {reviewHistory.map((item, index) => (
          <div
            key={index}
            className="flex gap-3 text-sm"
          >
            <div className="flex-shrink-0 w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-base">
              {getActionIcon(item.action)}
            </div>
            
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-medium text-slate-900 dark:text-slate-100">
                    {getActionLabel(item.action)}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    by {item.userName} • {formatTimestamp(item.timestamp)}
                  </p>
                </div>
                {item.revisionNumber && (
                  <span className="flex-shrink-0 inline-flex items-center rounded-full bg-orange-100 dark:bg-orange-900/30 px-2 py-0.5 text-xs font-medium text-orange-700 dark:text-orange-400">
                    Rev {item.revisionNumber}
                  </span>
                )}
              </div>
              
              {item.comments && (
                <div className="mt-2 rounded-md bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 p-3">
                  <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                    {item.comments}
                  </p>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
