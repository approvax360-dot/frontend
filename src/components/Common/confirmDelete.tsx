import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';

/**
 * - `type`: GitHub-style — the Delete button unlocks only after retyping the confirm text.
 *   Use for records that matter (tasks, projects, users, templates…).
 * - `hold`: press and hold the button. Use for small items (comments, checklist rows, attachments).
 */
export type DeleteConfirmMode = 'type' | 'hold';

export interface ConfirmDeleteOptions {
  title: string;
  /** What will happen / what else is affected. */
  message?: string;
  /** Name of the thing being deleted; shown and (in `type` mode) used as the confirm text. */
  itemName?: string;
  mode?: DeleteConfirmMode;
  /** Override the text to retype (defaults to `itemName`, or `DELETE` when it is long/missing). */
  confirmText?: string;
  /** Button label, e.g. "Remove". */
  actionLabel?: string;
}

const HOLD_MS = 1200;
const MAX_TYPED_NAME = 60;

function resolveConfirmText(opts: ConfirmDeleteOptions): string {
  if (opts.confirmText) return opts.confirmText;
  const name = opts.itemName?.trim() ?? '';
  return name && name.length <= MAX_TYPED_NAME ? name : 'DELETE';
}

function DeleteDialog({
  opts,
  onDone,
}: {
  opts: ConfirmDeleteOptions;
  onDone: (ok: boolean) => void;
}) {
  const mode = opts.mode ?? 'type';
  const action = opts.actionLabel ?? 'Delete';
  const confirmText = resolveConfirmText(opts);
  const [typed, setTyped] = useState('');
  const [holdPct, setHoldPct] = useState(0);
  const holdStart = useRef<number | null>(null);
  const raf = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const unlocked = mode === 'type' && typed === confirmText;

  useEffect(() => {
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDone(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (raf.current) cancelAnimationFrame(raf.current);
    };
  }, [onDone]);

  const tick = () => {
    if (holdStart.current == null) return;
    const pct = Math.min(1, (performance.now() - holdStart.current) / HOLD_MS);
    setHoldPct(pct);
    if (pct >= 1) {
      holdStart.current = null;
      onDone(true);
      return;
    }
    raf.current = requestAnimationFrame(tick);
  };

  const startHold = () => {
    if (holdStart.current != null) return;
    holdStart.current = performance.now();
    raf.current = requestAnimationFrame(tick);
  };

  const cancelHold = () => {
    holdStart.current = null;
    if (raf.current) cancelAnimationFrame(raf.current);
    setHoldPct(0);
  };

  return (
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/50 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onDone(false);
      }}
      role="presentation"
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-delete-title"
        className="w-full max-w-md rounded-xl bg-white p-5 shadow-2xl dark:bg-slate-800"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-rose-100 text-rose-600 dark:bg-rose-900/30 dark:text-rose-400">
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M19 7l-.87 12.14A2 2 0 0116.14 21H7.86a2 2 0 01-1.99-1.86L5 7m5 4v6m4-6v6M9 7V4a1 1 0 011-1h4a1 1 0 011 1v3M4 7h16"
              />
            </svg>
          </div>
          <div className="min-w-0 flex-1">
            <h2 id="confirm-delete-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {opts.title}
            </h2>
            {opts.message && (
              <p className="mt-1.5 whitespace-pre-line text-sm text-slate-600 dark:text-slate-300">{opts.message}</p>
            )}
            {opts.itemName && (
              <p className="mt-2 break-words rounded-md bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 dark:bg-slate-900/50 dark:text-slate-100">
                {opts.itemName}
              </p>
            )}
            <p className="mt-2 text-xs font-medium text-rose-600 dark:text-rose-400">This cannot be undone.</p>
          </div>
        </div>

        {mode === 'type' && (
          <div className="mt-4">
            <label className="block text-sm text-slate-700 dark:text-slate-300">
              To confirm, type{' '}
              <code className="select-all rounded bg-slate-100 px-1.5 py-0.5 font-semibold text-slate-900 dark:bg-slate-900 dark:text-slate-100">
                {confirmText}
              </code>{' '}
              below
            </label>
            <input
              ref={inputRef}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && unlocked) onDone(true);
              }}
              onPaste={(e) => e.preventDefault()}
              autoComplete="off"
              spellCheck={false}
              className="mt-2 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>
        )}

        <div className="mt-5 flex gap-3">
          <button
            type="button"
            onClick={() => onDone(false)}
            className="flex-1 rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            Cancel
          </button>
          {mode === 'type' ? (
            <button
              type="button"
              disabled={!unlocked}
              onClick={() => onDone(true)}
              className="flex-1 rounded-md bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {action}
            </button>
          ) : (
            <button
              type="button"
              autoFocus
              onPointerDown={startHold}
              onPointerUp={cancelHold}
              onPointerLeave={cancelHold}
              onPointerCancel={cancelHold}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
                  e.preventDefault();
                  startHold();
                }
              }}
              onKeyUp={cancelHold}
              className="relative flex-1 select-none overflow-hidden rounded-md bg-rose-600 px-4 py-2 text-sm font-semibold text-white"
            >
              <span
                aria-hidden
                className="absolute inset-y-0 left-0 bg-rose-900/60"
                style={{ width: `${holdPct * 100}%` }}
              />
              <span className="relative">{holdPct > 0 ? `Keep holding…` : `Hold to ${action.toLowerCase()}`}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** Strong delete confirmation; resolves true only when the user completes the type/hold step. */
export function confirmDelete(opts: ConfirmDeleteOptions): Promise<boolean> {
  return new Promise((resolve) => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    let settled = false;
    const done = (ok: boolean) => {
      if (settled) return;
      settled = true;
      resolve(ok);
      // Unmount after the current event finishes.
      setTimeout(() => {
        root.unmount();
        host.remove();
      }, 0);
    };
    root.render(<DeleteDialog opts={opts} onDone={done} />);
  });
}
