import { cn } from '../../lib/cn';
import { detailPage } from '../detail/styles';
import type { SessionEvent } from '../../utils/meetingSessionState';

export interface MeetingMemoryStripProps {
  decisions: SessionEvent[];
  onInsertDecision: (text: string) => void;
}

export default function MeetingMemoryStrip({ decisions, onInsertDecision }: MeetingMemoryStripProps) {
  if (decisions.length === 0) return null;

  return (
    <section
      className="rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3 dark:border-slate-700 dark:bg-slate-800/40"
      aria-label="Earlier decisions"
    >
      <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">Earlier we decided</p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {decisions.map((event) => {
          const text = event.payload?.decision?.trim();
          if (!text) return null;
          return (
            <li key={event.id}>
              <button
                type="button"
                onClick={() => onInsertDecision(text)}
                title="Insert reference into notes"
                className={cn(
                  'rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-left text-sm text-slate-700',
                  'transition-colors hover:border-indigo-300 hover:bg-indigo-50 dark:border-slate-600 dark:bg-slate-900',
                  'dark:text-slate-200 dark:hover:border-indigo-500 dark:hover:bg-indigo-950/30',
                )}
              >
                <span className="font-medium">{text}</span>
                {event.payload?.topicTitle ? (
                  <span className="ml-1.5 text-xs text-slate-400">· {event.payload.topicTitle}</span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
