import { useState } from 'react';

interface ActionButtonsProps {
  task: any;
  canApprove: boolean;
  onApprove: () => void;
  onReject: () => void;
  onForward: () => void;
  onComplete: () => void;
  onStart: () => void;
  onBackToOpen: () => void;
  onDuplicate?: () => void;
  approveBusy?: boolean;
  rejectBusy?: boolean;
}

// Helper function to format approval type
const formatApprovalType = (approvalType: string | undefined): string => {
  if (!approvalType) return 'Not Set';
  
  switch (approvalType) {
    case '360':
      return '360° Approval';
    case 'specific':
      return 'Specific Approvers';
    case 'predefined':
      return 'Predefined Template';
    case 'none':
      return 'No Approval';
    default:
      return approvalType;
  }
};

export default function ActionButtons({
  task,
  canApprove,
  onApprove,
  onReject,
  onForward,
  onComplete,
  onStart,
  onBackToOpen,
  onDuplicate,
  approveBusy = false,
  rejectBusy = false,
}: ActionButtonsProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  const renderPrimary = () => {
    switch (task.status) {
      case 'open':
        return { label: 'Start Task', onClick: onStart, className: 'bg-indigo-600 text-white hover:bg-indigo-500 focus:ring-indigo-600' };
      case 'in_progress':
      case 'overdue': // Allow overdue tasks to submit for approval
        return { label: 'Submit for Approval', onClick: onComplete, className: 'bg-cyan-400 text-slate-900 hover:bg-cyan-300 focus:ring-cyan-400' };
      case 'pending_approval':
        return { 
          label: approveBusy ? 'Approving...' : 'Approve', 
          onClick: onApprove, 
          className: `bg-cyan-400 text-slate-900 hover:bg-cyan-300 focus:ring-cyan-400 ${!canApprove || approveBusy ? 'opacity-50 cursor-not-allowed hover:bg-cyan-400' : ''}`, 
          disabled: !canApprove || approveBusy, 
          title: !canApprove ? 'This task is not in your approval bucket' : approveBusy ? 'Approving...' : 'Approve this task'
        };
      default:
        return undefined;
    }
  };

  const primary = renderPrimary();
  const approvalTypeLabel = formatApprovalType(task?.approvalType);

  return (
    <section className="rounded-2xl p-6 bg-white dark:bg-slate-800/60 backdrop-blur-sm border border-slate-200 dark:border-slate-700">
      <div className="relative flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
        {primary && (
          <button
            onClick={primary.onClick}
            disabled={primary.disabled}
            title={primary.title}
            className={`px-4 py-2 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 ${primary.className}`}
          >
            {primary.label}
          </button>
        )}
        <div className="relative">
          <button
            onClick={() => setMenuOpen((s) => !s)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 transition-colors hover:bg-slate-50 dark:hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-slate-600"
          >
            More actions
          </button>
          {menuOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
              <div
                role="menu"
                className="absolute z-20 mt-2 min-w-[220px] rounded-md border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 p-1 shadow-xl"
              >
                {(task.status === 'in_progress' || task.status === 'overdue') && (
                  <>
                    <div className="px-3 py-2 text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Assignee actions
                    </div>
                    <button
                      onClick={() => { setMenuOpen(false); onForward(); }}
                      className="inline-flex w-full items-center gap-2 rounded px-3 py-2 text-left text-sm text-slate-700 dark:text-slate-200 transition hover:bg-slate-100 dark:hover:bg-slate-700"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                      Forward…
                    </button>
                    <button
                      onClick={() => { setMenuOpen(false); onBackToOpen(); }}
                      className="inline-flex w-full items-center gap-2 rounded px-3 py-2 text-left text-sm text-slate-700 dark:text-slate-200 transition hover:bg-slate-100 dark:hover:bg-slate-700"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-slate-400 dark:bg-slate-300" />
                      Mark Back to Open
                    </button>
                  </>
                )}
                {task.status === 'pending_approval' && (
                  <>
                    <div className="px-3 py-2 text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Approver actions
                    </div>
                    <button
                      onClick={() => { setMenuOpen(false); onReject(); }}
                      disabled={!canApprove || rejectBusy}
                      className={`inline-flex w-full items-center gap-2 rounded px-3 py-2 text-left text-sm text-slate-900 dark:text-slate-200 transition hover:bg-amber-100 dark:hover:bg-amber-500/20 ${!canApprove || rejectBusy ? 'opacity-50 cursor-not-allowed' : ''}`}
                      style={{ backgroundColor: 'rgba(245, 158, 11, 0.2)' }}
                      title={!canApprove ? 'This task is not in your approval bucket' : ''}
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                      {rejectBusy ? 'Rejecting...' : 'Request Changes…'}
                    </button>
                  </>
                )}
                {task.status === 'open' && (
                  <>
                    <div className="px-3 py-2 text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Available actions
                    </div>
                    <button
                      onClick={() => { setMenuOpen(false); onForward(); }}
                      className="inline-flex w-full items-center gap-2 rounded px-3 py-2 text-left text-sm text-slate-700 dark:text-slate-200 transition hover:bg-slate-100 dark:hover:bg-slate-700"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                      Forward…
                    </button>
                  </>
                )}
                {/* Duplicate option - available for all statuses */}
                {onDuplicate && (
                  <>
                    {(task.status === 'open' || task.status === 'in_progress' || task.status === 'overdue' || task.status === 'pending_approval' || task.status === 'completed' || task.status === 'rejected') && (
                      <>
                        {task.status !== 'open' && (
                          <div className="px-3 py-2 text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
                            Task actions
                          </div>
                        )}
                        <button
                          onClick={() => { setMenuOpen(false); onDuplicate(); }}
                          className="inline-flex w-full items-center gap-2 rounded px-3 py-2 text-left text-sm text-slate-700 dark:text-slate-200 transition hover:bg-slate-100 dark:hover:bg-slate-700"
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-indigo-400" />
                          Duplicate to…
                        </button>
                      </>
                    )}
                  </>
                )}
              </div>
            </>
          )}
          </div>
        </div>
        
        {/* Approval Type Display */}
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wide">
            Approval Type:
          </span>
          <span className="inline-flex items-center px-2.5 py-1 rounded-md text-sm font-medium bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-300">
            {approvalTypeLabel}
          </span>
        </div>
      </div>
    </section>
  );
}


