interface SubtaskActionButtonsProps {
  subtask: {
    id: string;
    status: 'pending' | 'in_progress' | 'completed' | 'blocked';
  };
  onStart: () => void;
  onComplete: () => void;
  startBusy?: boolean;
  completeBusy?: boolean;
}

export default function SubtaskActionButtons({
  subtask,
  onStart,
  onComplete,
  startBusy = false,
  completeBusy = false,
}: SubtaskActionButtonsProps) {

  const renderPrimary = () => {
    switch (subtask.status) {
      case 'pending':
        return { 
          label: 'Start Subtask', 
          onClick: onStart, 
          className: 'bg-indigo-600 text-white hover:bg-indigo-500 focus:ring-indigo-600',
          disabled: startBusy
        };
      case 'in_progress':
      case 'blocked':
        return { 
          label: completeBusy ? 'Completing...' : 'Complete Subtask', 
          onClick: onComplete, 
          className: 'bg-cyan-400 text-slate-900 hover:bg-cyan-300 focus:ring-cyan-400',
          disabled: completeBusy
        };
      default:
        return undefined;
    }
  };

  const primary = renderPrimary();

  if (!primary) {
    return null; // No actions available for completed subtasks
  }

  return (
    <section className="rounded-2xl p-6 bg-white dark:bg-slate-800/60 backdrop-blur-sm border border-slate-200 dark:border-slate-700">
      <div className="relative flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {primary && (
            <button
              onClick={primary.onClick}
              disabled={primary.disabled}
              className={`px-4 py-2 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 ${primary.className} ${primary.disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              {primary.label}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

