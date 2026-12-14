import { useEffect, useState } from 'react';
import { perfTracker, type PerfSample } from '../../utils/perfTracker';

const toneClass = {
  idle: 'border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-400',
  good: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300',
  ok: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300',
  slow: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300',
} as const;

const dotClass = {
  idle: 'bg-slate-400',
  good: 'bg-emerald-500',
  ok: 'bg-amber-500',
  slow: 'bg-rose-500',
} as const;

function formatAgo(at: number): string {
  const s = Math.max(0, Math.round((Date.now() - at) / 1000));
  if (s < 60) return `${s}s`;
  return `${Math.floor(s / 60)}m`;
}

/**
 * Compact navbar chip — last API round-trip + avg. Tap for recent history.
 */
const SpeedBadge = () => {
  const [, tick] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    return perfTracker.subscribe(() => tick((n) => n + 1));
  }, []);

  const tone = perfTracker.tone();
  const last = perfTracker.lastMs;
  const avg = perfTracker.avgMs;
  const loading = perfTracker.inFlight > 0;
  const history = perfTracker.history;

  const label =
    last == null
      ? '—'
      : avg != null && avg !== last
        ? `${last} · ~${avg}`
        : `${last}`;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title={
          last == null
            ? 'Data load speed'
            : `Last ${perfTracker.lastLabel} · ${last}ms${avg != null ? ` · avg ${avg}ms` : ''}`
        }
        className={`inline-flex h-9 min-w-[3.25rem] touch-manipulation items-center justify-center gap-1 rounded-md border px-2 text-[11px] font-semibold tabular-nums tracking-tight transition-colors sm:h-8 sm:min-w-0 sm:gap-1.5 sm:py-1 ${toneClass[tone]}`}
        aria-label="Data load speed"
      >
        <span
          className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotClass[tone]} ${
            loading ? 'animate-pulse' : ''
          }`}
        />
        <span className="hidden sm:inline text-[10px] font-medium uppercase opacity-70">
          net
        </span>
        <span className="max-w-[4.5rem] truncate sm:max-w-none">{label}</span>
        <span className="text-[10px] font-medium opacity-60">ms</span>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-20 mt-2 w-72 rounded-lg border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-800">
            <div className="border-b border-slate-100 px-3 py-2 dark:border-slate-700">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                Data load speed
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                Last API · rolling avg (ms)
                {loading ? ' · loading…' : ''}
              </p>
            </div>
            <div className="max-h-56 overflow-y-auto p-2">
              {history.length === 0 ? (
                <p className="px-2 py-3 text-center text-[11px] text-slate-400">
                  No requests yet
                </p>
              ) : (
                history.map((row: PerfSample, i) => (
                  <div
                    key={`${row.at}-${i}`}
                    className="flex items-start justify-between gap-2 rounded-md px-2 py-1.5 text-[11px] hover:bg-slate-50 dark:hover:bg-slate-700/50"
                  >
                    <div className="min-w-0">
                      <p
                        className={`truncate font-medium ${
                          row.ok
                            ? 'text-slate-700 dark:text-slate-200'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                        title={row.label}
                      >
                        {row.label}
                      </p>
                      <p className="text-[10px] text-slate-400">{formatAgo(row.at)} ago</p>
                    </div>
                    <span
                      className={`shrink-0 tabular-nums font-semibold ${
                        row.ms < 250
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : row.ms < 700
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {row.ms}ms
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default SpeedBadge;
