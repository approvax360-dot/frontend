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
      case 'at_risk': // Parent task with overdue subtasks — allow submit once work is done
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

  return (
    <div className="relative flex flex-wrap items-center gap-2">
        {primary && (
          <button
            onClick={primary.onClick}
            disabled={primary.disabled}
            title={primary.title}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 ${primary.className}`}
          >
            {primary.label}
          </button>
        )}
        <div className="relative">
          <button
            onClick={() => setMenuOpen((s) => !s)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-600 dark:text-slate-300 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-slate-400"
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
                {(task.status === 'in_progress' || task.status === 'overdue' || task.status === 'at_risk') && (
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
                {/* Duplicate option - always available when handler is provided */}
                {onDuplicate && (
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
              </div>
            </>
          )}
        </div>
    </div>
  );
}


