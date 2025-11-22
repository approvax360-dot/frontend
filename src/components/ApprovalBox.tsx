import ApprovalPreview from './ApprovalPreview';

interface Approver {
  id: string;
  approverUserId: string;
  levelOrder: number;
  status: 'pending' | 'approved' | 'rejected';
  approvedAt?: string | null;
  approver?: {
    id: string;
    name: string;
    email: string;
  } | null;
}

interface ApprovalBoxProps {
  approvers: Approver[];
  approvalType?: string;
  taskId?: string;
  onApprove?: () => void;
  onReject?: () => void;
  canApprove?: boolean;
  isPending?: boolean;
}

export default function ApprovalBox({
  approvers,
  approvalType = '360',
  taskId,
  onApprove,
  onReject,
  canApprove = false,
  isPending = false,
}: ApprovalBoxProps) {
  if (!approvers || approvers.length === 0) {
    return null;
  }

  const pendingApprovers = approvers.filter((a) => a.status === 'pending');
  const approvedCount = approvers.filter((a) => a.status === 'approved').length;
  const rejectedCount = approvers.filter((a) => a.status === 'rejected').length;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
      <header className="border-b border-slate-100 px-3 py-2 sm:px-4 sm:py-3 dark:border-slate-700">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <svg
              className="h-5 w-5 text-indigo-600 dark:text-indigo-400"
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
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Approval Workflow
            </h3>
            {approvalType === '360' && (
              <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300">
                360°
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            {approvedCount > 0 && (
              <span className="text-green-600 dark:text-green-400">{approvedCount} approved</span>
            )}
            {rejectedCount > 0 && (
              <span className="text-red-600 dark:text-red-400">{rejectedCount} rejected</span>
            )}
            {pendingApprovers.length > 0 && (
              <span className="text-amber-600 dark:text-amber-400">
                {pendingApprovers.length} pending
              </span>
            )}
          </div>
        </div>
      </header>

      <div className="px-3 py-3 sm:px-4 sm:py-4">
        <ApprovalPreview approvers={approvers} approvalType={approvalType} />

        {/* Action Buttons for Current User if they can approve */}
        {canApprove && isPending && pendingApprovers.length > 0 && (
          <div className="mt-3 sm:mt-4 flex gap-2 border-t border-slate-200 pt-3 sm:pt-4 dark:border-slate-700">
            <button
              onClick={onApprove}
              className="flex-1 rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2"
            >
              Approve
            </button>
            <button
              onClick={onReject}
              className="flex-1 rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 dark:border-red-700 dark:bg-slate-800 dark:text-red-400 dark:hover:bg-red-900/20"
            >
              Reject
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

