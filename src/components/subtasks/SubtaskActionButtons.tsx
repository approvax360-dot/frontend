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

  // Determine which buttons to show based on status
  const showStart = subtask.status === 'pending' || subtask.status === 'blocked';
  const showComplete = subtask.status === 'in_progress' || subtask.status === 'blocked';

  if (!showStart && !showComplete) {
    return null; // No actions available for completed subtasks
  }

  return (
    <section className="rounded-2xl p-6 bg-white dark:bg-slate-800/60 backdrop-blur-sm border border-slate-200 dark:border-slate-700">
      <div className="relative flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {showStart && (
            <button
              onClick={onStart}
              disabled={startBusy}
              className={`px-4 py-2 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 bg-indigo-600 text-white hover:bg-indigo-500 focus:ring-indigo-600 ${startBusy ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              {startBusy ? 'Starting...' : 'Start Subtask'}
            </button>
          )}
          {showComplete && (
            <button
              onClick={onComplete}
              disabled={completeBusy}
              className={`px-4 py-2 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 bg-cyan-400 text-slate-900 hover:bg-cyan-300 focus:ring-cyan-400 ${completeBusy ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              {completeBusy ? 'Completing...' : 'Complete Subtask'}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

