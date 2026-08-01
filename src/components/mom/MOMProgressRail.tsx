interface ProgressItem {
  key: string;
  label: string;
  status: 'done' | 'warning' | 'pending';
  hint?: string;
  onClick?: () => void;
}

interface Props {
  items: ProgressItem[];
  /** Optional autosave indicator: 'idle' | 'saving' | 'saved' | 'error' */
  saveStatus?: 'idle' | 'saving' | 'saved' | 'error';
  savedAt?: Date | null;
}

const dotClass = (s: ProgressItem['status']) => {
  switch (s) {
    case 'done':
      return 'bg-green-500';
    case 'warning':
      return 'bg-amber-500';
    default:
      return 'bg-slate-300 dark:bg-slate-600';
  }
};

const labelTextClass = (s: ProgressItem['status']) => {
  switch (s) {
    case 'done':
      return 'text-slate-900 dark:text-slate-100';
    case 'warning':
      return 'text-amber-700 dark:text-amber-300';
    default:
      return 'text-slate-500 dark:text-slate-400';
  }
};

const StatusBadge = ({ status, savedAt }: { status: Props['saveStatus']; savedAt?: Date | null }) => {
  if (!status || status === 'idle') return null;
  if (status === 'saving') {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500" />
        Saving…
      </span>
    );
  }
  if (status === 'error') {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] text-red-600 dark:text-red-400">
        <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
        Save failed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-[11px] text-green-700 dark:text-green-400">
      <span className="h-1.5 w-1.5 rounded-full bg-green-500" />
      Saved
      {savedAt && (
        <span className="text-slate-400">
          {' '}
          · {savedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </span>
      )}
    </span>
  );
};

export default function MOMProgressRail({ items, saveStatus, savedAt }: Props) {
  const completed = items.filter((i) => i.status === 'done').length;
  return (
    <div className="rounded-2xl border border-slate-200/60 bg-white/95 p-4 shadow-sm dark:border-slate-700/60 dark:bg-slate-800/60">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Form status
          </p>
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {completed} / {items.length} sections ready
          </p>
        </div>
        <StatusBadge status={saveStatus} savedAt={savedAt} />
      </div>
      <ul className="space-y-1.5">
        {items.map((it) => (
          <li key={it.key}>
            <button
              type="button"
              onClick={it.onClick}
              disabled={!it.onClick}
              className="flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left transition hover:bg-slate-50 disabled:cursor-default disabled:hover:bg-transparent dark:hover:bg-slate-700/40"
            >
              <span className={`mt-1.5 inline-block h-2 w-2 flex-shrink-0 rounded-full ${dotClass(it.status)}`} />
              <span className="flex-1">
                <span className={`block text-sm font-medium ${labelTextClass(it.status)}`}>{it.label}</span>
                {it.hint && (
                  <span className="block text-xs text-slate-500 dark:text-slate-400">{it.hint}</span>
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
