interface Approver {
  id: string;
  approverUserId: string;
  levelOrder: number;
  status: 'pending' | 'approved' | 'rejected' | 'changes_requested';
  approvedAt?: string | null;
  approver?: {
    id: string;
    name: string;
    email: string;
  } | null;
}

interface ApprovalPreviewProps {
  approvers: Approver[];
  approvalType: string;
}

const STATUS_DOT: Record<string, string> = {
  approved: 'bg-emerald-500',
  rejected: 'bg-rose-500',
  changes_requested: 'bg-rose-500',
  pending: 'bg-slate-300 dark:bg-slate-600',
};

const STATUS_TEXT: Record<string, string> = {
  approved: 'text-emerald-600 dark:text-emerald-400',
  rejected: 'text-rose-600 dark:text-rose-400',
  changes_requested: 'text-rose-600 dark:text-rose-400',
  pending: 'text-slate-400 dark:text-slate-500',
};

const STATUS_LABEL: Record<string, string> = {
  approved: 'Approved',
  rejected: 'Rejected',
  changes_requested: 'Changes requested',
  pending: 'Pending',
};

// A dense, git-log style vertical chain — no gradients, no nested cards.
// Clarity over decoration: dot, name, status; a thin line connects levels.
export default function ApprovalPreview({ approvers }: ApprovalPreviewProps) {
  if (!approvers || approvers.length === 0) {
    return null;
  }

  const sortedApprovers = [...approvers].sort((a, b) => a.levelOrder - b.levelOrder);

  return (
    <div className="mt-1">
      {sortedApprovers.map((approver, index) => {
        const isLast = index === sortedApprovers.length - 1;
        return (
          <div key={approver.id} className="flex items-stretch gap-2.5">
            <div className="flex flex-col items-center flex-shrink-0">
              <span className={`mt-1.5 h-1.5 w-1.5 rounded-full ${STATUS_DOT[approver.status] ?? STATUS_DOT.pending}`} aria-hidden />
              {!isLast && <span className="w-px flex-1 my-0.5 bg-slate-200 dark:bg-slate-700" aria-hidden />}
            </div>
            <div className={`min-w-0 flex-1 ${isLast ? 'pb-0' : 'pb-3'}`}>
              <div className="flex items-baseline justify-between gap-2">
                <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-200">
                  {approver.approver?.name || 'Unknown'}
                  <span className="ml-1.5 text-[11px] font-normal text-slate-400">L{approver.levelOrder}</span>
                </p>
                <span className={`flex-shrink-0 text-[11px] font-medium ${STATUS_TEXT[approver.status] ?? STATUS_TEXT.pending}`}>
                  {STATUS_LABEL[approver.status] ?? approver.status}
                </span>
              </div>
              {approver.approvedAt && (
                <p className="mt-0.5 text-[11px] text-slate-400 dark:text-slate-500">
                  {new Date(approver.approvedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
