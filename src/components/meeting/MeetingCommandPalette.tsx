import { useEffect, useMemo, useRef, useState } from 'react';
import { cn } from '../../lib/cn';
import { detailPage } from '../detail/styles';

export interface MeetingCommand {
  id: string;
  label: string;
  hint?: string;
  keywords?: string;
  shortcut?: string;
  onSelect: () => void;
}

interface MeetingCommandPaletteProps {
  open: boolean;
  commands: MeetingCommand[];
  onClose: () => void;
}

export default function MeetingCommandPalette({ open, commands, onClose }: MeetingCommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter((cmd) => {
      const hay = `${cmd.label} ${cmd.hint ?? ''} ${cmd.keywords ?? ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [commands, query]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setActiveIdx(0);
      return;
    }
    inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIdx((i) => Math.min(i + 1, Math.max(filtered.length - 1, 0)));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIdx((i) => Math.max(i - 1, 0));
      } else if (e.key === 'Enter' && filtered[activeIdx]) {
        e.preventDefault();
        filtered[activeIdx].onSelect();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, filtered, activeIdx, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-start justify-center bg-black/40 p-4 pt-[12vh]"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Meeting commands"
      >
        <div className="border-b border-slate-100 px-4 py-3 dark:border-slate-800">
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to topic, capture, or finish…"
            className={cn(detailPage.input, 'border-0 px-0 shadow-none focus:ring-0')}
          />
        </div>
        <ul className="max-h-[min(24rem,50vh)] overflow-y-auto py-1">
          {filtered.length === 0 ? (
            <li className="px-4 py-6 text-center text-sm text-slate-400">No matching commands</li>
          ) : (
            filtered.map((cmd, idx) => (
              <li key={cmd.id}>
                <button
                  type="button"
                  onClick={() => {
                    cmd.onSelect();
                    onClose();
                  }}
                  className={cn(
                    'flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-sm',
                    idx === activeIdx
                      ? 'bg-indigo-50 text-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-100'
                      : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800',
                  )}
                >
                  <span>
                    <span className="font-medium">{cmd.label}</span>
                    {cmd.hint ? (
                      <span className="ml-2 text-xs text-slate-400">{cmd.hint}</span>
                    ) : null}
                  </span>
                  {cmd.shortcut ? (
                    <kbd className="shrink-0 rounded border border-slate-200 px-1.5 py-0.5 font-mono text-[10px] text-slate-400 dark:border-slate-600">
                      {cmd.shortcut}
                    </kbd>
                  ) : null}
                </button>
              </li>
            ))
          )}
        </ul>
        <div className="border-t border-slate-100 px-4 py-2 text-[11px] text-slate-400 dark:border-slate-800">
          ↑↓ navigate · Enter run · Esc close
        </div>
      </div>
    </div>
  );
}
