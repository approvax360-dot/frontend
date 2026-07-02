import ApprovalPreview from './ApprovalPreview';
import { format } from 'date-fns';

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

interface ApprovalBoxProps {
  approvers: Approver[];
  approvalType?: string;
  taskId?: string;
  onApprove?: () => void;
  onReject?: () => void;
  onSuggestChanges?: () => void;
  canApprove?: boolean;
  isPending?: boolean;
}

export default function ApprovalBox({
  approvers,
  approvalType = '360',
  taskId,
  onApprove,
  onReject,
  onSuggestChanges,
  canApprove = false,
  isPending = false,
}: ApprovalBoxProps) {
  if (!approvers || approvers.length === 0) {
    return null;
  }

  const pendingApprovers = approvers.filter((a) => a.status === 'pending');
  const approvedCount = approvers.filter((a) => a.status === 'approved').length;
  const rejectedCount = approvers.filter((a) => a.status === 'rejected' || a.status === 'changes_requested').length;
  const sortedApprovers = [...approvers].sort((a, b) => a.levelOrder - b.levelOrder);

  return (
    <div className="rounded-xl border border-slate-100 bg-white dark:border-slate-800 dark:bg-slate-800/40 print:border print:border-slate-300 print:rounded-none print:shadow-none">
      {/* Screen View Header */}
      <header className="no-print px-3 py-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h3 className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">
              Approval
            </h3>
            {approvalType === '360' && (
              <span className="rounded-full bg-violet-100 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700 dark:bg-violet-900/30 dark:text-violet-300">
                360°
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 text-[11px] text-slate-400">
            {approvedCount > 0 && (
              <span className="text-emerald-600 dark:text-emerald-400">{approvedCount} approved</span>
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

      <div className="px-3 pb-3">
        {/* Print View - Minimalistic Table */}
        <div className="hidden print:block">
          <table className="w-full border-collapse print:border print:border-slate-300">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/50 print:bg-slate-100 print:border-b print:border-slate-300">
                <th className="px-3 py-1.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 print:text-black print:border-r print:border-slate-300">Level</th>
                <th className="px-3 py-1.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 print:text-black print:border-r print:border-slate-300">Approver</th>
                <th className="px-3 py-1.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 print:text-black print:border-r print:border-slate-300">Status</th>
                <th className="px-3 py-1.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 print:text-black">Date</th>
              </tr>
            </thead>
            <tbody>
              {sortedApprovers.map((approver) => (
                <tr
                  key={approver.id}
                  className="border-b border-slate-100 dark:border-slate-700/50 print:border-b print:border-slate-300"
                >
                  <td className="px-3 py-2 text-sm font-medium text-slate-900 dark:text-slate-100 print:text-black print:border-r print:border-slate-300">
                    {approver.levelOrder}
                  </td>
                  <td className="px-3 py-2 text-sm text-slate-900 dark:text-slate-100 print:text-black print:border-r print:border-slate-300">
                    {approver.approver?.name || 'Unknown'}
                  </td>
                  <td className="px-3 py-2 text-sm print:text-black print:border-r print:border-slate-300">
                    <span className={`capitalize ${
                      approver.status === 'approved' ? 'text-green-700 dark:text-green-400 print:text-black' :
                      approver.status === 'rejected' ? 'text-red-700 dark:text-red-400 print:text-black' :
                      approver.status === 'changes_requested' ? 'text-blue-700 dark:text-blue-400 print:text-black' :
                      'text-slate-600 dark:text-slate-400 print:text-black'
                    }`}>
                      {approver.status === 'changes_requested' ? 'changes requested' : approver.status}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-sm text-slate-600 dark:text-slate-400 print:text-black">
                    {approver.approvedAt 
                      ? format(new Date(approver.approvedAt), 'MMM d, yyyy')
                      : '-'
                    }
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Screen View - Visual Preview */}
        <div className="no-print">
          <ApprovalPreview approvers={approvers} approvalType={approvalType} />
        </div>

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
              onClick={onSuggestChanges}
              className="flex-1 rounded-lg border border-blue-300 bg-white px-4 py-2 text-sm font-semibold text-blue-600 transition hover:bg-blue-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:border-blue-700 dark:bg-slate-800 dark:text-blue-400 dark:hover:bg-blue-900/20"
            >
              Suggest Changes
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

