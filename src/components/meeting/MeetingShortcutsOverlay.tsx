interface MeetingShortcutsOverlayProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  { keys: 'J / ↓', action: 'Next topic' },
  { keys: 'K / ↑', action: 'Previous topic' },
  { keys: 'Space', action: 'Mark discussed / undiscussed' },
  { keys: 'A', action: 'Focus action capture' },
  { keys: 'D', action: 'Focus decision capture' },
  { keys: 'N / T', action: 'Focus new topic' },
  { keys: 'P', action: 'Focus parking lot' },
  { keys: 'Ctrl+K / /', action: 'Command palette' },
  { keys: 'Enter', action: 'Save action (in action field)' },
  { keys: 'Ctrl+Enter', action: 'Save notes & go to next topic' },
  { keys: '?', action: 'Show shortcuts' },
  { keys: 'Esc', action: 'Close this panel' },
];

export default function MeetingShortcutsOverlay({ open, onClose }: MeetingShortcutsOverlayProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="meeting-shortcuts-title"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id="meeting-shortcuts-title" className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Keyboard shortcuts
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-sm text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Esc
          </button>
        </div>
        <ul className="mt-4 space-y-2">
          {SHORTCUTS.map((item) => (
            <li key={item.keys} className="flex items-center justify-between gap-4 text-sm">
              <span className="text-slate-600 dark:text-slate-300">{item.action}</span>
              <kbd className="shrink-0 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs text-slate-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {item.keys}
              </kbd>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
