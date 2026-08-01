import { useState } from 'react';
import { formatSessionEventLabel, type SessionEvent } from '../../utils/meetingSessionState';

interface MeetingTimelinePeekProps {
  events: SessionEvent[];
}

function fmtTime(d?: string | null) {
  if (!d) return '';
  try {
    return new Date(d).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export default function MeetingTimelinePeek({ events }: MeetingTimelinePeekProps) {
  const [open, setOpen] = useState(false);
  const recent = [...events]
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
    .slice(0, 8);

  if (events.length === 0) return null;

  return (
    <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900/40">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left text-sm font-medium text-slate-700 dark:text-slate-200"
      >
        <span>Recent activity · {events.length} event{events.length !== 1 ? 's' : ''}</span>
        <span className="text-xs text-slate-400">{open ? 'Hide' : 'Show'}</span>
      </button>
      {open && (
        <ul className="border-t border-slate-100 px-4 py-2 dark:border-slate-800">
          {recent.map((event) => (
            <li key={event.id} className="flex gap-2 py-1.5 text-xs text-slate-600 dark:text-slate-300">
              <span className="shrink-0 tabular-nums text-slate-400">{fmtTime(event.at)}</span>
              <span>{formatSessionEventLabel(event)}</span>
            </li>
          ))}
        </ul>
      )}
      {!open && recent[0] && (
        <p className="border-t border-slate-100 px-4 py-2 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          Latest: {formatSessionEventLabel(recent[0])}
        </p>
      )}
    </section>
  );
}
