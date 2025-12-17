import React from 'react';
import { Link } from 'react-router-dom';
import { format, differenceInDays } from 'date-fns';

interface Approval {
  id: string;
  status: string;
  levelOrder: number;
  createdAt: string | null | undefined;
  task?: {
    id: string;
    title: string;
    creator?: { name: string };
  };
  approver?: { name: string };
}

interface ApprovalQueueWidgetProps {
  total: number;
  urgent: number;
  items: Approval[];
  onViewAll?: () => void;
}

const ApprovalQueueWidget: React.FC<ApprovalQueueWidgetProps> = ({
  total,
  urgent,
  items,
  onViewAll,
}) => {
  const getDaysWaiting = (createdAt: string | null | undefined) => {
    if (!createdAt) return 0;
    try {
      const date = new Date(createdAt);
      if (isNaN(date.getTime())) return 0;
      return differenceInDays(new Date(), date);
    } catch {
      return 0;
    }
  };

  const formatDate = (dateString: string | null | undefined): string => {
    if (!dateString) return 'N/A';
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return 'N/A';
      return format(date, 'MMM d');
    } catch {
      return 'N/A';
    }
  };

  return (
    <div className="rounded-xl border border-slate-700 bg-slate-800/50 backdrop-blur-sm">
      <div className="flex items-center justify-between border-b border-slate-700 px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-amber-500/20 p-2">
            <svg
              className="h-5 w-5 text-amber-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          </div>
          <div>
            <h3 className="text-lg font-semibold text-slate-100">Approval Queue</h3>
            <p className="text-sm text-slate-400">
              {total} pending {urgent > 0 && <span className="text-red-400">({urgent} urgent)</span>}
            </p>
          </div>
        </div>
        {onViewAll && (
          <Link
            to="/approval-bucket"
            className="text-sm font-medium text-indigo-400 hover:text-indigo-300 transition-colors"
          >
            View All
          </Link>
        )}
      </div>

      <div className="divide-y divide-slate-700">
        {items.length > 0 ? (
          items.map((approval) => {
            const daysWaiting = getDaysWaiting(approval.createdAt);
            const isUrgent = daysWaiting > 3;
            return (
              <Link
                key={approval.id}
                to={`/tasks/${approval.task?.id}`}
                className="block px-6 py-4 transition-colors hover:bg-slate-800/70"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <h4 className="font-medium text-slate-100 truncate">
                      {approval.task?.title || 'Untitled Task'}
                    </h4>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                      <span className="flex items-center gap-1">
                        <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M9 2a1 1 0 000 2h2a1 1 0 100-2H9z" />
                          <path
                            fillRule="evenodd"
                            d="M4 5a2 2 0 012-2 3 3 0 003 3h2a3 3 0 003-3 2 2 0 012 2v11a2 2 0 01-2 2H6a2 2 0 01-2-2V5zm3 4a1 1 0 000 2h.01a1 1 0 100-2H7zm3 0a1 1 0 000 2h3a1 1 0 100-2h-3zm-3 4a1 1 0 100 2h.01a1 1 0 100-2H7zm3 0a1 1 0 100 2h3a1 1 0 100-2h-3z"
                            clipRule="evenodd"
                          />
                        </svg>
                        Level {approval.levelOrder}
                      </span>
                      {approval.task?.creator && (
                        <span>by {approval.task.creator.name}</span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    {isUrgent ? (
                      <span className="rounded-full px-2.5 py-1 text-xs font-semibold bg-red-500/20 text-red-400 border border-red-500/30">
                        Urgent
                      </span>
                    ) : (
                      <span className="rounded-full px-2.5 py-1 text-xs font-semibold bg-amber-500/20 text-amber-400 border border-amber-500/30">
                        {daysWaiting}d waiting
                      </span>
                    )}
                    <span className="text-xs text-slate-500">
                      {formatDate(approval.createdAt)}
                    </span>
                  </div>
                </div>
              </Link>
            );
          })
        ) : (
          <div className="px-6 py-12 text-center">
            <svg
              className="mx-auto h-12 w-12 text-slate-600"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <p className="mt-2 text-sm text-slate-400">No pending approvals</p>
            <p className="text-xs text-slate-500">All caught up!</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default ApprovalQueueWidget;


