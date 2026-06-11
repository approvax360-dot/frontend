import { Link } from 'react-router-dom';

export const CARRY_CONTAINER_TITLES = new Set(['Carried Forward Items', 'Carried Forward Topics']);

export interface CarriedAgendaItem {
  id: string;
  title: string;
  description?: string | null;
  category: string;
  parentAgendaItemId?: string | null;
  isCarriedForward?: boolean;
  taskId?: string | null;
  dueDate?: string | null;
  priority?: string | null;
  discussedAt?: string | null;
  discussionNotes?: string | null;
  assignedTo?: { id: string; name: string } | null;
  reportTo?: { id: string; name: string } | null;
}

/** Carried items = items flagged isCarriedForward (actions under the carry container + topics). */
export function getCarriedItems<T extends CarriedAgendaItem>(agendaItems: T[]): T[] {
  return agendaItems.filter((i) => i.isCarriedForward && !CARRY_CONTAINER_TITLES.has(i.title));
}

/** True for the synthetic container blocks and carried items — excluded from the main agenda. */
export function isCarriedOrContainer(item: CarriedAgendaItem): boolean {
  return Boolean(item.isCarriedForward) || CARRY_CONTAINER_TITLES.has(item.title);
}

const fmtDate = (d?: string | null) => {
  if (!d) return null;
  try {
    return new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return d;
  }
};

interface Props {
  items: CarriedAgendaItem[];
  /** 'detail' = read-only view; 'session' = live meeting with review checkboxes */
  variant: 'detail' | 'session';
  savingId?: string | null;
  onToggleReviewed?: (itemId: string, reviewed: boolean) => void;
  onSaveNote?: (itemId: string, note: string) => void;
}

export default function CarriedForwardSection({
  items,
  variant,
  savingId,
  onToggleReviewed,
  onSaveNote,
}: Props) {
  if (items.length === 0) return null;

  const reviewedCount = items.filter((i) => i.discussedAt).length;
  const isSession = variant === 'session';

  return (
    <section className="rounded-xl border border-amber-200 bg-amber-50/40 dark:border-amber-900/50 dark:bg-amber-950/20 print:border print:border-slate-300 print:bg-transparent">
      <header className="border-b border-amber-100 px-4 py-3 dark:border-amber-900/40 print:border-slate-300">
        <h3 className="text-sm font-semibold text-amber-900 dark:text-amber-200 print:text-black">
          Carried Forward from Previous Meetings
        </h3>
        <p className="mt-0.5 text-xs text-amber-700/80 dark:text-amber-300/80 print:text-black">
          {items.length} open loop{items.length === 1 ? '' : 's'} — not part of this meeting's agenda
          {isSession ? ` · ${reviewedCount}/${items.length} reviewed` : ''}
        </p>
      </header>
      <ul className="divide-y divide-amber-100 dark:divide-amber-900/30 print:divide-slate-200">
        {items.map((item) => {
          const reviewed = Boolean(item.discussedAt);
          return (
            <li key={item.id} className="px-4 py-3">
              <div className="flex items-start gap-3">
                {isSession && (
                  <input
                    type="checkbox"
                    checked={reviewed}
                    onChange={(e) => onToggleReviewed?.(item.id, e.target.checked)}
                    title="Reviewed in this meeting"
                    className="mt-1 h-4 w-4 rounded border-slate-300 text-amber-600"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                        item.category === 'action_item'
                          ? 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900/40 dark:text-cyan-200'
                          : 'bg-violet-100 text-violet-800 dark:bg-violet-900/40 dark:text-violet-200'
                      } print:border print:border-slate-300 print:bg-transparent print:text-black`}
                    >
                      {item.category === 'action_item' ? 'Action' : 'Topic'}
                    </span>
                    <span className="text-sm font-medium text-slate-900 dark:text-slate-100 print:text-black">
                      {item.title}
                    </span>
                    {!isSession && reviewed && (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200 print:border print:border-slate-300 print:bg-transparent print:text-black">
                        Reviewed
                      </span>
                    )}
                    {savingId === item.id && <span className="text-xs text-slate-400">Saving…</span>}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 print:text-black">
                    {item.assignedTo?.name || 'Unassigned'}
                    {item.reportTo?.name ? ` · approver ${item.reportTo.name}` : ''}
                    {item.dueDate ? ` · due ${fmtDate(item.dueDate)}` : ''}
                    {item.priority ? ` · ${item.priority}` : ''}
                  </p>
                  {!isSession && item.discussionNotes && (
                    <p className="mt-1 text-xs italic text-slate-600 dark:text-slate-300 print:text-black">
                      {item.discussionNotes}
                    </p>
                  )}
                  {isSession && reviewed && (
                    <input
                      type="text"
                      defaultValue={item.discussionNotes || ''}
                      onBlur={(e) => {
                        const v = e.target.value;
                        if (v !== (item.discussionNotes || '')) onSaveNote?.(item.id, v);
                      }}
                      placeholder="Brief review note…"
                      className="mt-2 w-full rounded border border-slate-200 px-2 py-1 text-xs dark:border-slate-600 dark:bg-slate-800"
                    />
                  )}
                </div>
                {!isSession && item.taskId && (
                  <Link
                    to={`/tasks/${item.taskId}`}
                    className="shrink-0 rounded bg-indigo-50 px-2 py-1 text-xs text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-900/30 dark:text-indigo-300 print:hidden"
                  >
                    View task
                  </Link>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
