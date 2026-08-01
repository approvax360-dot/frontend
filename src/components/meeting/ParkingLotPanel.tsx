import { useState } from 'react';
import { cn } from '../../lib/cn';
import { detailPage } from '../detail/styles';
import type { ParkingLotItem } from '../../utils/meetingSessionState';

export interface ParkingLotPanelProps {
  items: ParkingLotItem[];
  adding: boolean;
  promotingId?: string | null;
  inputRef?: React.RefObject<HTMLInputElement | null>;
  onAdd: (title: string) => void;
  onRemove: (itemId: string) => void;
  onPromote?: (itemId: string) => void;
}

export default function ParkingLotPanel({
  items,
  adding,
  promotingId,
  inputRef,
  onAdd,
  onRemove,
  onPromote,
}: ParkingLotPanelProps) {
  const [title, setTitle] = useState('');

  const submit = () => {
    const value = title.trim();
    if (!value) return;
    onAdd(value);
    setTitle('');
  };

  return (
    <section className="rounded-xl border border-amber-200/80 bg-amber-50/50 dark:border-amber-900/50 dark:bg-amber-950/20">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200/60 px-4 py-3 dark:border-amber-900/40">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Parking lot</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Off-agenda items — capture now, discuss later</p>
        </div>
        <span className="text-xs tabular-nums text-slate-500">{items.length} item{items.length !== 1 ? 's' : ''}</span>
      </header>

      <div className="space-y-3 px-4 py-3">
        <div className="flex gap-2">
          <input
            ref={inputRef}
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                submit();
              }
            }}
            placeholder="Something to revisit later…"
            className={detailPage.input}
            disabled={adding}
          />
          <button
            type="button"
            onClick={submit}
            disabled={adding || !title.trim()}
            className={cn(detailPage.btnSecondary, 'shrink-0')}
          >
            {adding ? '…' : 'Add'}
            <kbd className="ml-1.5 hidden rounded border border-slate-200 px-1 text-[10px] font-normal text-slate-400 sm:inline dark:border-slate-600">
              P
            </kbd>
          </button>
        </div>

        {items.length > 0 ? (
          <ul className="space-y-1.5">
            {items.map((item) => (
              <li
                key={item.id}
                className="flex items-start justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900/60"
              >
                <div className="min-w-0 flex-1">
                  <span className={cn('text-slate-800 dark:text-slate-200', item.promotedAt && 'line-through opacity-60')}>
                    {item.title}
                  </span>
                  {item.promotedAt && (
                    <span className="ml-2 text-xs text-emerald-600 dark:text-emerald-400">Promoted</span>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {onPromote && !item.promotedAt && (
                    <button
                      type="button"
                      onClick={() => onPromote(item.id)}
                      disabled={promotingId === item.id}
                      className="text-xs font-medium text-indigo-600 hover:text-indigo-500 disabled:opacity-50 dark:text-indigo-400"
                    >
                      {promotingId === item.id ? '…' : '→ Topic'}
                    </button>
                  )}
                  {!item.promotedAt && (
                    <button
                      type="button"
                      onClick={() => onRemove(item.id)}
                      className="text-xs text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-slate-400">No parking lot items yet.</p>
        )}
      </div>
    </section>
  );
}
