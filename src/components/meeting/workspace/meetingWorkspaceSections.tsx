import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { cn } from '../../../lib/cn';
import type { MeetingWorkspaceDto, MeetingWorkspaceState, WorkspaceAgendaItem } from '../../../hooks/useMeetingWorkspaceQuery';
import { isOverdueExemptStatus } from '../../../lib/taskOverdue';
import SectionLabel from '../../detail/SectionLabel';
import { formatSessionEventLabel, type SessionEvent } from '../../../utils/meetingSessionState';

export const STATE_LABEL: Record<MeetingWorkspaceState, string> = {
  prepare: 'Prepare',
  live: 'Live',
  wrapup: 'Wrap-up',
  in_approval: 'In approval',
  changes_requested: 'Changes requested',
  rejected: 'Rejected',
  approved: 'Approved',
};

export const fmtDate = (d?: string | null) =>
  d ? format(new Date(d), 'EEE, MMM d, yyyy') : null;

export const fmtDateTime = (d?: string | null) =>
  d ? format(new Date(d), 'MMM d, HH:mm') : null;

export const fmtTime = (d?: string | null) =>
  d ? format(new Date(d), 'HH:mm') : null;

export function actionItemStatus(
  item: Pick<WorkspaceAgendaItem, 'status' | 'taskStatus' | 'effectiveStatus'>,
): string {
  return item.effectiveStatus || item.taskStatus || item.status;
}

export function humanizeDue(d?: string | null, status?: string): string {
  if (!d) return 'No due date';
  try {
    const due = new Date(d);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    due.setHours(0, 0, 0, 0);
    const diff = Math.round((due.getTime() - today.getTime()) / 86400000);
    if (diff < 0) {
      return isOverdueExemptStatus(status) ? `Due ${format(due, 'MMM d')}` : `Overdue · ${format(due, 'MMM d')}`;
    }
    if (diff === 0) return 'Due today';
    if (diff === 1) return 'Due tomorrow';
    return `Due ${format(due, 'MMM d')}`;
  } catch {
    return d;
  }
}

export function mergeActionItems(items: WorkspaceAgendaItem[]): WorkspaceAgendaItem[] {
  const order: string[] = [];
  const groups = new Map<string, WorkspaceAgendaItem[]>();
  for (const item of items) {
    const key = item.taskId || item.id;
    if (!groups.has(key)) {
      groups.set(key, []);
      order.push(key);
    }
    groups.get(key)!.push(item);
  }
  return order.map((key) => {
    const group = groups.get(key)!;
    if (group.length === 1) return group[0];
    const base = group.find((i) => !i.isCarriedForward) ?? group[0];
    return { ...base, isCarriedForward: group.some((i) => i.isCarriedForward) };
  });
}

export function internalParticipantCount(
  participants: MeetingWorkspaceDto['meeting']['participants'],
): number {
  return participants.filter((p) => p.userId && p.role !== 'cc').length;
}

export function isReviewMode(state: MeetingWorkspaceState): boolean {
  return ['wrapup', 'in_approval', 'changes_requested', 'rejected', 'approved'].includes(state);
}

const CATEGORY_GLYPH: Record<string, { glyph: string; label: string }> = {
  discussion: { glyph: '◦', label: 'Discussion' },
  information: { glyph: 'ℹ', label: 'Information' },
  decision: { glyph: '◆', label: 'Decision' },
  action_item: { glyph: '→', label: 'Action' },
};

export interface IntelligencePayload {
  executiveSummary?: { headline?: string; text?: string; bullets?: string[] };
  decisions?: Array<{
    agendaItemId?: string;
    topic?: string;
    decision?: string;
    title?: string;
    decisionMaker?: { name?: string } | null;
    decidedBy?: { name?: string } | null;
  }>;
}

export function MeetingOutcome({
  intelligence,
  loading,
}: {
  intelligence?: IntelligencePayload | null;
  loading?: boolean;
}) {
  if (loading) {
    return <div className="h-10 animate-pulse rounded-md bg-slate-100 dark:bg-slate-800" />;
  }
  const headline = intelligence?.executiveSummary?.headline || intelligence?.executiveSummary?.text;
  if (!headline) return null;

  return (
    <section>
      <SectionLabel as="h2">Meeting outcome</SectionLabel>
      <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">{headline}</p>
    </section>
  );
}

export function DecisionsSection({
  decisions,
}: {
  decisions: Array<{
    id: string;
    title: string;
    decision?: string | null;
    decisionMaker?: { name?: string } | null;
  }>;
}) {
  if (decisions.length === 0) return null;
  return (
    <section>
      <SectionLabel as="h2">Decisions</SectionLabel>
      <ul className="divide-y divide-slate-100 border-y border-slate-100 dark:divide-slate-800 dark:border-slate-800">
        {decisions.map((d) => (
          <li key={d.id} className="flex gap-3 py-3">
            <span className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden>
              ✓
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {d.decision || d.title}
              </p>
              {d.decision && d.title !== d.decision && (
                <p className="mt-0.5 text-xs text-slate-400">{d.title}</p>
              )}
              {d.decisionMaker?.name && (
                <p className="mt-0.5 text-xs text-slate-400">{d.decisionMaker.name}</p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ActionItemsSection({ items }: { items: WorkspaceAgendaItem[] }) {
  if (items.length === 0) return null;
  return (
    <section>
      <SectionLabel as="h2">Action items</SectionLabel>
      <ul className="divide-y divide-slate-100 border-y border-slate-100 dark:divide-slate-800 dark:border-slate-800">
        {items.map((item) => {
          const status = actionItemStatus(item);
          return (
            <li key={item.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
              <span className="shrink-0 text-slate-400">→</span>
              <span className="min-w-0 flex-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                {item.title}
              </span>
              {item.isCarriedForward && (
                <span className="shrink-0 text-[10px] font-medium uppercase tracking-wide text-slate-400">
                  Carried forward
                </span>
              )}
              <span className="text-xs text-slate-500">{item.assignedTo?.name ?? 'Unassigned'}</span>
              <span
                className={cn(
                  'text-xs',
                  status === 'open' || status === 'in_progress'
                    ? 'text-amber-700 dark:text-amber-300'
                    : 'text-slate-400',
                )}
              >
                {humanizeDue(item.dueDate, status)}
              </span>
              {item.taskId && (
                <Link
                  to={`/tasks/${item.taskId}`}
                  className="text-xs font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
                >
                  Open task →
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function DiscussionTopic({
  item,
  children,
  defaultOpen,
}: {
  item: WorkspaceAgendaItem;
  children?: WorkspaceAgendaItem[];
  defaultOpen?: boolean;
}) {
  const cat = CATEGORY_GLYPH[item.category] ?? CATEGORY_GLYPH.discussion;
  return (
    <details
      open={defaultOpen}
      className="group border-b border-slate-100 py-1 last:border-b-0 dark:border-slate-800"
    >
      <summary className="cursor-pointer list-none py-3 [&::-webkit-details-marker]:hidden">
        <div className="flex items-start gap-3">
          <span className="mt-1 shrink-0 text-slate-400 transition-transform group-open:rotate-90">
            ▸
          </span>
          <span className="w-7 shrink-0 text-xs tabular-nums text-slate-400">
            {item.displayNumber ?? item.itemNumber}
          </span>
          <span className="shrink-0 text-xs text-slate-400" title={cat.label}>
            {cat.glyph}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{item.title}</p>
            {children && children.length > 0 && (
              <p className="mt-0.5 text-xs text-slate-400">
                {children.length} action item{children.length !== 1 ? 's' : ''}
              </p>
            )}
          </div>
        </div>
      </summary>

      <div className="ml-10 space-y-3 pb-3 pl-3">
        {item.description && (
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {item.description}
          </p>
        )}
        {item.decision && (
          <p className="text-sm text-slate-800 dark:text-slate-200">
            <span className="text-emerald-600 dark:text-emerald-400">✓</span> {item.decision}
            {item.decisionMaker?.name && (
              <span className="text-xs text-slate-400"> — {item.decisionMaker.name}</span>
            )}
          </p>
        )}
        {item.sessionNote && (
          <p className="whitespace-pre-wrap text-sm text-slate-600 dark:text-slate-300">{item.sessionNote}</p>
        )}
        {children && children.length > 0 && (
          <ul className="space-y-2">
            {children.map((action) => (
              <li key={action.id} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                <span className="text-slate-400">→</span>
                <span className="min-w-0 flex-1 font-medium text-slate-900 dark:text-slate-100">
                  {action.title}
                </span>
                <span className="text-xs text-slate-400">{action.assignedTo?.name ?? 'Unassigned'}</span>
                {action.taskId && (
                  <Link
                    to={`/tasks/${action.taskId}`}
                    className="text-xs font-medium text-indigo-600 dark:text-indigo-400"
                  >
                    Open task →
                  </Link>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </details>
  );
}

export function MeetingActivityPanel({
  meeting,
}: {
  meeting: MeetingWorkspaceDto['meeting'];
}) {
  const sessionEvents = (meeting.sessionEvents ?? []) as SessionEvent[];
  const lifecycleEvents = [
    { label: 'Created', at: meeting.createdAt, by: meeting.createdBy?.name },
    meeting.meetingStartedAt ? { label: 'Meeting started', at: meeting.meetingStartedAt } : null,
    meeting.submittedAt ? { label: 'Submitted', at: meeting.submittedAt } : null,
    meeting.meetingFinishedAt ? { label: 'Meeting finished', at: meeting.meetingFinishedAt } : null,
    meeting.approvedAt ? { label: 'Approved', at: meeting.approvedAt } : null,
    meeting.rejectedAt ? { label: 'Rejected', at: meeting.rejectedAt } : null,
  ].filter(Boolean) as Array<{ label: string; at: string; by?: string }>;

  const chronologicalSession = [...sessionEvents].sort(
    (a, b) => new Date(a.at).getTime() - new Date(b.at).getTime(),
  );

  return (
    <section className="rounded-xl border border-slate-100 bg-white p-3 dark:border-slate-800 dark:bg-slate-800/40">
      <SectionLabel as="h2" className="mb-2">
        Timeline
      </SectionLabel>

      {chronologicalSession.length > 0 ? (
        <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
          {chronologicalSession.map((event) => (
            <li key={event.id} className="flex gap-2">
              <span className="shrink-0 tabular-nums text-slate-400">{fmtTime(event.at)}</span>
              <span>{formatSessionEventLabel(event)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="space-y-1.5 text-xs text-slate-500 dark:text-slate-400">
          {lifecycleEvents.map((e) => (
            <li key={`${e.label}-${e.at}`}>
              {e.label} {fmtDateTime(e.at)}
              {e.by ? ` by ${e.by}` : ''}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
