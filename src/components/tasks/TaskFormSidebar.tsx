import type { ProgressStatus, TaskProgressItem } from './taskFormProgress';

interface TaskFormSidebarProps {
  progressItems: TaskProgressItem[];
  saveStatus?: 'idle' | 'saving' | 'saved' | 'error';
  savedAt?: Date | null;
}

const dotClass: Record<ProgressStatus, string> = {
  done: 'bg-emerald-500',
  warning: 'bg-amber-500',
  pending: 'bg-slate-300 dark:bg-slate-600',
  error: 'bg-red-500',
};

const saveLabel = (status: TaskFormSidebarProps['saveStatus'], at?: Date | null) => {
  if (status === 'saving') return 'Saving draft…';
  if (status === 'error') return 'Draft not saved';
  if (status === 'saved' && at) {
    return `Draft saved ${at.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
  }
  return null;
};

/**
 * Author-mode status rail. One panel only: each row carries the section's
 * completion state and the value the user entered, so there is no separate
 * summary panel repeating what the form already shows.
 */
export default function TaskFormSidebar({ progressItems, saveStatus, savedAt }: TaskFormSidebarProps) {
  const remaining = progressItems.filter((item) => item.status === 'error' || item.status === 'pending').length;
  const save = saveLabel(saveStatus, savedAt);

  return (
    <aside className="flex w-full flex-shrink-0 flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">Progress</p>
        <span className="text-[11px] tabular-nums text-slate-400">
          {progressItems.length - remaining}/{progressItems.length}
        </span>
      </div>

      <ul className="space-y-0.5">
        {progressItems.map((item) => (
          <li key={item.key}>
            <button
              type="button"
              onClick={item.onClick}
              disabled={!item.onClick}
              className="group flex w-full items-start gap-2.5 rounded-md px-2 py-2 text-left transition hover:bg-slate-50 disabled:cursor-default disabled:hover:bg-transparent dark:hover:bg-slate-800/60"
            >
              <span className={`mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full ${dotClass[item.status]}`} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm text-slate-700 dark:text-slate-200">{item.label}</span>
                {item.hint && (
                  <span
                    className={`mt-0.5 block truncate text-xs ${
                      item.status === 'error'
                        ? 'text-red-600 dark:text-red-400'
                        : item.status === 'warning'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {item.hint}
                  </span>
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>

      {save && (
        <p className="border-t border-slate-100 px-2 pt-3 text-[11px] text-slate-400 dark:border-slate-800">
          {save}
        </p>
      )}
    </aside>
  );
}
