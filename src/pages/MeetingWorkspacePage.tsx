import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from 'react-query';
import { format } from 'date-fns';
import api from '../services/api';
import {
  useMeetingWorkspaceQuery,
  type MeetingWorkspaceDto,
  type MeetingWorkspaceState,
  type WorkspaceAgendaItem,
} from '../hooks/useMeetingWorkspaceQuery';
import { useToast } from '../hooks/useToast';
import ToastContainer from '../components/ToastContainer';
import PreReadPanel from '../components/mom/PreReadPanel';
import VersionHistory from '../components/mom/VersionHistory';
import CarriedForwardSection, {
  getCarriedItems,
  isCarriedOrContainer,
} from '../components/mom/CarriedForwardSection';
import { meetingLiveRoute, meetingEditRoute } from '../utils/meetingsV2';
import { cn } from '../lib/cn';
import { isOverdueExemptStatus } from '../lib/taskOverdue';

// ---------------------------------------------------------------------------
// Small display helpers
// ---------------------------------------------------------------------------

const fmtDate = (d?: string | null) => (d ? format(new Date(d), 'EEE, MMM d, yyyy') : null);
const fmtDateTime = (d?: string | null) => (d ? format(new Date(d), 'MMM d, HH:mm') : null);

const STATE_LABEL: Record<MeetingWorkspaceState, string> = {
  prepare: 'Prepare',
  live: 'Live',
  wrapup: 'Wrap-up',
  in_approval: 'In approval',
  changes_requested: 'Changes requested',
  rejected: 'Rejected',
  approved: 'Approved',
};

const CATEGORY_GLYPH: Record<string, { glyph: string; label: string; className: string }> = {
  discussion: { glyph: '◦', label: 'Discussion', className: 'text-ink-caption' },
  information: { glyph: 'ℹ', label: 'Information', className: 'text-ink-caption' },
  decision: { glyph: '◆', label: 'Decision', className: 'text-primary' },
  action_item: { glyph: '→', label: 'Action', className: 'text-status-attention' },
};

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-4 text-[11px] font-semibold uppercase tracking-widest text-ink-caption">
      {children}
    </h2>
  );
}

/** Status that should drive the UI for an action item: linked task's live status wins over the (never-synced) agenda item status. */
function actionItemStatus(item: Pick<WorkspaceAgendaItem, 'status' | 'taskStatus' | 'effectiveStatus'>): string {
  return item.effectiveStatus || item.taskStatus || item.status;
}

function humanizeDue(d?: string | null, status?: string): string {
  if (!d) return 'No due date';
  try {
    const due = new Date(d);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    due.setHours(0, 0, 0, 0);
    const diff = Math.round((due.getTime() - today.getTime()) / 86400000);
    // Completed/approved/rejected/cancelled work is resolved — a past due date
    // isn't "overdue" anymore, it's just when it was due.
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

// ---------------------------------------------------------------------------
// Meeting Snapshot — lightweight KPI strip (typography only)
// ---------------------------------------------------------------------------

function MeetingSnapshot({ data, carryForwardCount }: { data: MeetingWorkspaceDto; carryForwardCount: number }) {
  const { health, state, meeting } = data;
  const attendancePct =
    health.attendanceTotal > 0
      ? Math.round((health.attendanceAccepted / health.attendanceTotal) * 100)
      : null;

  const metrics: Array<{ value: string | number; label: string; accent?: boolean }> = [
    { value: health.actionsTotal, label: 'Action items', accent: health.actionsOpen > 0 },
    { value: health.actionsOpen, label: 'Open', accent: health.actionsOpen > 0 },
    { value: health.decisionsCount, label: 'Decisions' },
    {
      value: internalParticipantCount(meeting.participants),
      label: 'Participants',
    },
  ];

  if (carryForwardCount > 0) {
    metrics.splice(3, 0, { value: carryForwardCount, label: 'Carry forward', accent: true });
  }

  if (health.finishedAt) {
    metrics.unshift({
      value: format(new Date(health.finishedAt), 'HH:mm'),
      label: 'Finished',
    });
  } else if (attendancePct !== null) {
    metrics.unshift({
      value: `${attendancePct}%`,
      label: state === 'prepare' || state === 'in_approval' ? 'RSVP in' : 'Attendance',
    });
  }

  return (
    <div className="border-y border-border-subtle bg-surface-raised">
      <div className="mx-auto grid max-w-6xl grid-cols-2 divide-x divide-border-subtle sm:grid-cols-3 lg:grid-cols-5">
        {metrics.slice(0, 5).map((m) => (
          <div key={m.label} className="flex flex-col items-center justify-center px-4 py-3">
            <span
              className={cn(
                'text-2xl font-semibold tabular-nums leading-none text-ink-primary',
                m.accent && 'text-status-attention',
              )}
            >
              {m.value}
            </span>
            <span className="mt-1.5 text-[11px] uppercase tracking-wide text-ink-caption">{m.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * A carried-forward action item can coexist with a freshly authored one that
 * points at the same task (or the same source agenda item, if carried more
 * than once) — without this, the same task shows up twice: once in "Action
 * items" and again in "Carry forward". Collapse duplicates into a single row,
 * preferring the live (non-carried) copy for display, and remember that it
 * was carried forward so it can be tagged instead of duplicated.
 */
function mergeActionItems(items: WorkspaceAgendaItem[]): WorkspaceAgendaItem[] {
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

function internalParticipantCount(
  participants: MeetingWorkspaceDto['meeting']['participants'],
): number {
  return participants.filter((p) => p.userId && p.role !== 'cc').length;
}

// ---------------------------------------------------------------------------
// Meeting Outcome — chronological narrative (from intelligence)
// ---------------------------------------------------------------------------

interface IntelligencePayload {
  executiveSummary?: { headline?: string; text?: string; bullets?: string[] };
  decisions?: Array<{
    agendaItemId?: string;
    topic?: string;
    decision?: string;
    title?: string;
    decisionMaker?: { name?: string } | null;
    decidedBy?: { name?: string } | null;
  }>;
  responsibilityMatrix?: Array<{
    owner?: { name?: string } | null;
    ownerId?: string | null;
    items?: Array<{ title: string; dueDate?: string | null; taskId?: string | null }>;
  }>;
  carryForward?: Array<{ title: string; reason?: string; assignedTo?: { name?: string } | null }>;
}

// Narrative headline only — decisions/actions/carry-forward have their own
// dedicated sections right below, so we don't repeat that detail here.
function MeetingOutcome({
  intelligence,
  loading,
}: {
  intelligence?: IntelligencePayload | null;
  loading?: boolean;
}) {
  if (loading) {
    return <div className="h-10 animate-pulse rounded-md bg-surface-sunken" />;
  }
  const headline =
    intelligence?.executiveSummary?.headline || intelligence?.executiveSummary?.text;
  if (!headline) return null;

  return (
    <section className="print-story">
      <SectionLabel>Meeting outcome</SectionLabel>
      <p className="text-[15px] leading-relaxed text-ink-primary">{headline}</p>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Decisions — dedicated section
// ---------------------------------------------------------------------------

function DecisionsSection({
  decisions,
}: {
  decisions: Array<{ id: string; title: string; decision?: string | null; decisionMaker?: WorkspaceUserRef | null }>;
}) {
  if (decisions.length === 0) return null;
  return (
    <section>
      <SectionLabel>Decisions</SectionLabel>
      <ul className="divide-y divide-border-subtle border-y border-border-subtle">
        {decisions.map((d) => (
          <li key={d.id} className="flex gap-3 py-3">
            <span className="mt-0.5 shrink-0 text-status-success" aria-hidden>
              ✓
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-semibold text-ink-primary">
                {d.decision || d.title}
              </p>
              {d.decision && d.title !== d.decision && (
                <p className="mt-0.5 text-[13px] text-ink-caption">{d.title}</p>
              )}
              {d.decisionMaker?.name && (
                <p className="mt-0.5 text-[13px] text-ink-caption">{d.decisionMaker.name}</p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Action items — task-like rows
// ---------------------------------------------------------------------------

function ActionItemsSection({ items }: { items: WorkspaceAgendaItem[] }) {
  if (items.length === 0) return null;
  return (
    <section>
      <SectionLabel>Action items</SectionLabel>
      <ul className="divide-y divide-border-subtle border-y border-border-subtle">
        {items.map((item) => {
          const status = actionItemStatus(item);
          return (
            <li key={item.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
              <span className="shrink-0 text-status-attention">→</span>
              <span className="min-w-0 flex-1 text-[15px] font-medium text-ink-primary">
                {item.title}
              </span>
              {item.isCarriedForward && (
                <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
                  Carried forward
                </span>
              )}
              <span className="text-[13px] text-ink-secondary">
                {item.assignedTo?.name ?? 'Unassigned'}
              </span>
              <span
                className={cn(
                  'text-[13px]',
                  status === 'open' || status === 'in_progress'
                    ? 'text-status-attention'
                    : 'text-ink-caption',
                )}
              >
                {humanizeDue(item.dueDate, status)}
              </span>
              {status && (
                <span className="text-[11px] uppercase tracking-wide text-ink-caption">
                  {status.replace(/_/g, ' ')}
                </span>
              )}
              {item.taskId && (
                <Link
                  to={`/tasks/${item.taskId}`}
                  className="text-[13px] font-medium text-primary hover:underline"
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

// ---------------------------------------------------------------------------
// Discussion topics — collapsible Notion-style toggles
// ---------------------------------------------------------------------------

function DiscussionTopic({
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
      className="group border-b border-border-subtle py-1 last:border-b-0"
    >
      <summary className="cursor-pointer list-none py-3 [&::-webkit-details-marker]:hidden">
        <div className="flex items-start gap-3">
          <span className="mt-1 shrink-0 text-ink-caption transition-transform group-open:rotate-90">
            ▸
          </span>
          <span className="w-7 shrink-0 text-[13px] tabular-nums text-ink-caption">
            {item.displayNumber ?? item.itemNumber}
          </span>
          <span className={cn('shrink-0 text-[13px]', cat.className)} title={cat.label}>
            {cat.glyph}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold text-ink-primary">{item.title}</p>
            {children && children.length > 0 && (
              <p className="mt-0.5 text-[13px] text-ink-caption">
                {children.length} action item{children.length !== 1 ? 's' : ''}
              </p>
            )}
          </div>
        </div>
      </summary>

      <div className="ml-10 space-y-3 pb-3 pl-3">
        {item.description && (
          <div>
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-ink-caption">
              Summary
            </p>
            <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-ink-secondary">
              {item.description}
            </p>
          </div>
        )}
        {item.decision && (
          <div>
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-ink-caption">
              Decision
            </p>
            <p className="text-[15px] text-ink-primary">
              <span className="text-status-success">✓</span> {item.decision}
              {item.decisionMaker?.name && (
                <span className="text-[13px] text-ink-caption"> — {item.decisionMaker.name}</span>
              )}
            </p>
          </div>
        )}
        {item.sessionNote && (
          <div>
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-ink-caption">
              Discussion
            </p>
            <p className="whitespace-pre-wrap text-[15px] text-ink-secondary">{item.sessionNote}</p>
          </div>
        )}
        {children && children.length > 0 && (
          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-ink-caption">
              Action items
            </p>
            <ul className="space-y-2">
              {children.map((action) => (
                <li
                  key={action.id}
                  className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px]"
                >
                  <span className="text-status-attention">→</span>
                  <span className="min-w-0 flex-1 font-medium text-ink-primary">{action.title}</span>
                  <span className="text-[13px] text-ink-caption">
                    {action.assignedTo?.name ?? 'Unassigned'}
                  </span>
                  <span className="text-[13px] text-ink-caption">
                    {humanizeDue(action.dueDate, actionItemStatus(action))}
                  </span>
                  {action.taskId && (
                    <Link
                      to={`/tasks/${action.taskId}`}
                      className="text-[13px] font-medium text-primary hover:underline"
                    >
                      Open task →
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </details>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function MeetingWorkspacePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toasts, showToast, removeToast } = useToast();

  const { data, isLoading, error } = useMeetingWorkspaceQuery(id);

  const [busy, setBusy] = useState<string | null>(null);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [suggestText, setSuggestText] = useState('');
  const [commentText, setCommentText] = useState('');

  const refresh = () => queryClient.invalidateQueries(['meeting-workspace', id]);

  const run = async (key: string, fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(key);
    try {
      await fn();
    } catch (err: any) {
      showToast(err.response?.data?.error || 'Something went wrong', 'error');
    } finally {
      setBusy(null);
    }
  };

  const startMeeting = () =>
    run('start', async () => {
      await api.patch(`/documents/${id}/meeting-phase`, { meetingPhase: 'live' });
      navigate(meetingLiveRoute(id!));
    });

  const submitForApproval = () =>
    run('submit', async () => {
      await api.post(`/documents/${id}/submit`);
      showToast('Submitted for approval', 'success');
      refresh();
    });

  const approve = () =>
    run('approve', async () => {
      await api.post(`/documents/${id}/approve`, { action: 'approve' });
      showToast('Approved', 'success');
      refresh();
    });

  const suggestChanges = () =>
    run('suggest', async () => {
      if (!suggestText.trim()) {
        showToast('Describe the changes you need', 'warning');
        return;
      }
      await api.post(`/documents/${id}/approve`, {
        action: 'suggest_changes',
        comments: suggestText.trim(),
      });
      setSuggestOpen(false);
      setSuggestText('');
      showToast('Changes requested', 'success');
      refresh();
    });

  const reject = () =>
    run('reject', async () => {
      const reason = window.prompt('Reason for rejection (optional):');
      if (reason === null) return;
      await api.post(`/documents/${id}/approve`, { action: 'reject', comments: reason || undefined });
      showToast('Meeting record rejected', 'success');
      refresh();
    });

  const generateTasks = () =>
    run('tasks', async () => {
      const res = await api.post(`/documents/${id}/generate-tasks`);
      const { created = 0, skipped = 0 } = res.data || {};
      showToast(`Tasks: ${created} created, ${skipped} skipped`, created > 0 ? 'success' : 'info');
      refresh();
    });

  const addComment = () =>
    run('comment', async () => {
      if (!commentText.trim()) return;
      await api.post(`/documents/${id}/comments`, { content: commentText.trim() });
      setCommentText('');
      refresh();
    });

  const agenda = useMemo(() => {
    const items = data?.meeting.agendaItems ?? [];
    const mains = items.filter((i) => !i.parentAgendaItemId && !isCarriedOrContainer(i));
    const childrenByParent = new Map<string, WorkspaceAgendaItem[]>();
    for (const item of items) {
      if (item.parentAgendaItemId) {
        const list = childrenByParent.get(item.parentAgendaItemId) ?? [];
        list.push(item);
        childrenByParent.set(item.parentAgendaItemId, list);
      }
    }
    return { mains, childrenByParent };
  }, [data?.meeting.agendaItems]);

  // Carried-forward action items now show inline in "Action items" (tagged, deduped
  // against any live copy of the same task) — the amber callout below is reserved
  // for carried topics that still need to be discussed, so nothing is listed twice.
  const carriedItems = useMemo(
    () => getCarriedItems(data?.meeting.agendaItems ?? []).filter((i) => i.category !== 'action_item'),
    [data?.meeting.agendaItems],
  );

  const showOutcomeFlow =
    data?.state === 'approved' || data?.state === 'wrapup';

  const { data: intelligence, isLoading: intelLoading } = useQuery<IntelligencePayload>(
    ['meeting-intelligence', id],
    async () => (await api.get(`/documents/${id}/intelligence`)).data,
    { enabled: !!id && showOutcomeFlow, staleTime: 5 * 60_000 },
  );

  const allActionItems = useMemo(() => {
    const items = (data?.meeting.agendaItems ?? []).filter((i) => i.category === 'action_item');
    return mergeActionItems(items);
  }, [data?.meeting.agendaItems]);

  const agendaDecisions = useMemo(() => {
    const items = data?.meeting.agendaItems ?? [];
    return items
      .filter((i) => i.category === 'decision' || (i.decision && i.decision.trim()))
      .map((i) => ({
        id: i.id,
        title: i.title,
        decision: i.decision,
        decisionMaker: i.decisionMaker,
      }));
  }, [data?.meeting.agendaItems]);

  const intelligenceDecisions = useMemo(() => {
    return (intelligence?.decisions ?? []).map((d, i) => ({
      id: d.agendaItemId ?? `intel-${i}`,
      title: d.topic || d.title || 'Decision',
      decision: d.decision || d.title || '',
      decisionMaker: d.decisionMaker ?? d.decidedBy ?? null,
    }));
  }, [intelligence]);

  const mergedDecisions = useMemo(() => {
    const seen = new Set<string>();
    const out: typeof agendaDecisions = [];
    for (const d of [...agendaDecisions, ...intelligenceDecisions]) {
      const key = d.decision || d.title;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(d);
    }
    return out;
  }, [agendaDecisions, intelligenceDecisions]);

  if (isLoading) {
    return (
      <div className="min-h-full bg-surface p-6">
        <div className="mx-auto max-w-4xl space-y-3">
          <div className="h-8 w-2/3 animate-pulse rounded bg-surface-sunken" />
          <div className="h-24 animate-pulse rounded bg-surface-sunken" />
          <div className="h-48 animate-pulse rounded bg-surface-sunken" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex min-h-full flex-col items-center justify-center bg-surface py-24">
        <p className="text-body text-ink-secondary">
          {(error as any)?.response?.data?.error || 'Could not load this meeting.'}
        </p>
        <Link to="/meetings" className="mt-2 text-secondary text-primary hover:underline">
          Back to Meetings
        </Link>
      </div>
    );
  }

  const { meeting, permissions, state, health } = data;
  const pendingApprovers = meeting.approvers.filter((a) => a.status === 'pending');
  const approvedCount = meeting.approvers.filter((a) => a.status === 'approved').length;
  const changeComments = meeting.approvers.filter(
    (a) => a.status === 'changes_requested' && a.comments,
  );
  const internalParticipants = meeting.participants.filter((p) => p.userId);

  // -- State hero: one primary CTA per state --------------------------------
  const hero = (() => {
    switch (state) {
      case 'prepare':
        return {
          title: meeting.meetingDate
            ? `Scheduled for ${fmtDate(meeting.meetingDate)}${meeting.meetingTime ? ` at ${meeting.meetingTime}` : ''}`
            : 'Not scheduled yet',
          sub:
            health.attendanceTotal > 0
              ? `${health.attendanceAccepted} of ${health.attendanceTotal} participants confirmed`
              : 'No internal participants yet',
          cta: permissions.canStartSession ? (
            <button
              type="button"
              onClick={startMeeting}
              disabled={busy === 'start'}
              className="rounded-md bg-primary px-4 py-2 text-secondary font-medium text-white hover:bg-primary-hover disabled:opacity-50"
            >
              Start meeting
            </button>
          ) : null,
        };
      case 'live':
        return {
          title: 'This meeting is live',
          sub: 'Capture topics, decisions and actions in the session view.',
          cta: (
            <button
              type="button"
              onClick={() => navigate(meetingLiveRoute(meeting.id))}
              className="rounded-md bg-status-critical px-4 py-2 text-secondary font-medium text-white hover:opacity-90"
            >
              Rejoin session
            </button>
          ),
        };
      case 'wrapup':
        return {
          title: 'Meeting finished — wrap up the record',
          sub: 'Review outcomes, then submit the minutes for approval.',
          cta: permissions.canSubmit ? (
            <button
              type="button"
              onClick={submitForApproval}
              disabled={busy === 'submit'}
              className="rounded-md bg-primary px-4 py-2 text-secondary font-medium text-white hover:bg-primary-hover disabled:opacity-50"
            >
              Submit for approval
            </button>
          ) : null,
        };
      case 'in_approval':
        return {
          title: `In approval — ${approvedCount} of ${meeting.approvers.length} approved`,
          sub:
            pendingApprovers.length > 0
              ? `Waiting on ${pendingApprovers.map((a) => a.approver?.name).filter(Boolean).join(', ')}`
              : 'Waiting for approvals',
          cta: permissions.canApprove ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={approve}
                disabled={busy === 'approve'}
                className="rounded-md bg-primary px-4 py-2 text-secondary font-medium text-white hover:bg-primary-hover disabled:opacity-50"
              >
                Approve
              </button>
              <button
                type="button"
                onClick={() => setSuggestOpen((v) => !v)}
                className="rounded-md border border-border-subtle px-4 py-2 text-secondary font-medium text-ink-secondary hover:bg-surface-sunken"
              >
                Suggest changes
              </button>
              <button
                type="button"
                onClick={reject}
                disabled={busy === 'reject'}
                className="px-2 py-2 text-caption text-ink-caption hover:text-status-critical"
              >
                Reject
              </button>
            </div>
          ) : null,
        };
      case 'changes_requested':
        return {
          title: 'Changes requested',
          sub: 'Address the feedback below, then resubmit.',
          cta: permissions.canEdit ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate(meetingEditRoute(meeting.id))}
                className="rounded-md bg-primary px-4 py-2 text-secondary font-medium text-white hover:bg-primary-hover"
              >
                Edit &amp; resubmit
              </button>
              {permissions.canSubmit && (
                <button
                  type="button"
                  onClick={submitForApproval}
                  disabled={busy === 'submit'}
                  className="rounded-md border border-border-subtle px-4 py-2 text-secondary text-ink-secondary hover:bg-surface-sunken disabled:opacity-50"
                >
                  Resubmit as is
                </button>
              )}
            </div>
          ) : null,
        };
      case 'rejected':
        return {
          title: 'This meeting record was rejected',
          sub: meeting.rejectionReason || undefined,
          cta: null,
        };
      case 'approved':
        return {
          title: `Approved${meeting.approvedAt ? ` on ${fmtDate(meeting.approvedAt)}` : ''}`,
          sub:
            health.actionsMissingTask > 0
              ? `${health.actionsMissingTask} action item${health.actionsMissingTask > 1 ? 's' : ''} not yet turned into tasks`
              : 'All assigned action items are tracked as tasks.',
          cta: (
            <div className="flex flex-wrap items-center gap-2">
              {permissions.canGenerateTasks && health.actionsMissingTask > 0 && (
                <button
                  type="button"
                  onClick={generateTasks}
                  disabled={busy === 'tasks'}
                  className="rounded-md bg-primary px-4 py-2 text-secondary font-medium text-white hover:bg-primary-hover disabled:opacity-50"
                >
                  Generate tasks
                </button>
              )}
              <button
                type="button"
                onClick={() => window.print()}
                className="rounded-md border border-border-subtle px-4 py-2 text-secondary text-ink-secondary hover:bg-surface-sunken"
              >
                Print / PDF
              </button>
            </div>
          ),
        };
    }
  })();

  const statusAnchor = (() => {
    switch (state) {
      case 'approved':
        return {
          label: 'Meeting approved',
          className: 'text-status-success',
          icon: '✓',
        };
      case 'in_approval':
        return { label: 'In approval', className: 'text-primary', icon: '◷' };
      case 'live':
        return { label: 'Live now', className: 'text-status-critical', icon: '●' };
      case 'wrapup':
        return { label: 'Wrap-up', className: 'text-status-attention', icon: '◷' };
      case 'changes_requested':
        return { label: 'Changes requested', className: 'text-status-attention', icon: '↩' };
      case 'rejected':
        return { label: 'Rejected', className: 'text-status-critical', icon: '✕' };
      default:
        return { label: STATE_LABEL[state], className: 'text-ink-secondary', icon: '◦' };
    }
  })();

  const meetingMetaLine = [
    meeting.sequenceNumber ? `#${meeting.sequenceNumber}` : null,
    fmtDate(meeting.meetingDate),
    meeting.meetingTime,
    meeting.meetingDuration,
    meeting.meetingLocation,
  ]
    .filter(Boolean)
    .join(' · ');

  const outcomeSummary =
    state === 'approved'
      ? [
          health.decisionsCount > 0 ? `${health.decisionsCount} decision${health.decisionsCount !== 1 ? 's' : ''}` : null,
          health.actionsTotal > 0 ? `${health.actionsTotal} action item${health.actionsTotal !== 1 ? 's' : ''}` : null,
          carriedItems.length > 0 ? `${carriedItems.length} carried forward` : null,
        ]
          .filter(Boolean)
          .join(' · ')
      : null;

  return (
    <div className="min-h-full bg-surface">
      <ToastContainer toasts={toasts} onRemove={removeToast} />

      {/* Top bar — breadcrumb + actions only */}
      <header className="border-b border-border-subtle px-6 py-3 print:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <nav className="flex items-center gap-2 text-[13px] text-ink-caption">
            <Link to="/meetings" className="hover:text-primary">
              Meetings
            </Link>
            <span>/</span>
            <span>{STATE_LABEL[state]}</span>
          </nav>
          <div className="flex shrink-0 items-center gap-2">
            {meeting.meetingSeriesId && (
              <Link
                to={`/meetings/series/${meeting.meetingSeriesId}`}
                className="rounded-md border border-border-subtle px-2.5 py-1 text-[13px] text-ink-secondary hover:bg-surface-sunken"
              >
                View series
              </Link>
            )}
            {permissions.canEdit && (
              <button
                type="button"
                onClick={() => navigate(meetingEditRoute(meeting.id))}
                className="rounded-md border border-border-subtle px-2.5 py-1 text-[13px] text-ink-secondary hover:bg-surface-sunken"
              >
                Edit
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Hero — single visual anchor */}
      <section className="border-b border-border-subtle bg-surface-raised px-6 py-6 print:py-6">
        <div className="mx-auto max-w-6xl">
          <p className={cn('flex items-center gap-2 text-[13px] font-semibold uppercase tracking-wide', statusAnchor.className)}>
            <span aria-hidden>{statusAnchor.icon}</span>
            {statusAnchor.label}
            {state === 'approved' && meeting.approvedAt && (
              <span className="font-normal normal-case text-ink-caption">
                · {fmtDate(meeting.approvedAt)}
              </span>
            )}
          </p>

          <h1 className="mt-2 text-[2.25rem] font-semibold leading-tight tracking-tight text-ink-primary">
            {meeting.recurrenceType && (
              <span className="mr-2 text-ink-caption" title={`Repeats ${meeting.recurrenceType}`}>
                ⟳
              </span>
            )}
            {meeting.title}
          </h1>

          {meetingMetaLine && (
            <p className="mt-1.5 text-[13px] text-ink-caption">{meetingMetaLine}</p>
          )}

          {outcomeSummary && (
            <p className="mt-3 text-[15px] font-medium text-ink-primary">{outcomeSummary}</p>
          )}

          {state !== 'approved' && (
            <div className="mt-4 space-y-1.5">
              <p className="text-lg font-semibold text-ink-primary">{hero.title}</p>
              {hero.sub && <p className="text-[15px] text-ink-secondary">{hero.sub}</p>}
              {changeComments.length > 0 && state === 'changes_requested' && (
                <ul className="mt-2 space-y-1">
                  {changeComments.map((a) => (
                    <li key={a.id} className="text-[15px] text-ink-primary">
                      <span className="font-medium">{a.approver?.name}:</span> {a.comments}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {state === 'approved' && hero.sub && (
            <p className="mt-1.5 text-[13px] text-ink-secondary">{hero.sub}</p>
          )}

          {(hero.cta || suggestOpen) && (
            <div className="mt-4 print:hidden">
              {hero.cta}
              {suggestOpen && permissions.canApprove && (
                <div className="mt-3">
                  <textarea
                    value={suggestText}
                    onChange={(e) => setSuggestText(e.target.value)}
                    rows={3}
                    placeholder="Describe the changes you need before you can approve…"
                    className="w-full rounded-md border border-border-subtle bg-surface px-3 py-2 text-[15px] text-ink-primary placeholder:text-ink-caption focus:border-primary focus:outline-none"
                  />
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={suggestChanges}
                      disabled={busy === 'suggest'}
                      className="rounded-md bg-status-attention px-3 py-1.5 text-[13px] font-medium text-white hover:opacity-90 disabled:opacity-50"
                    >
                      Request changes
                    </button>
                    <button
                      type="button"
                      onClick={() => setSuggestOpen(false)}
                      className="px-2 py-1.5 text-[13px] text-ink-caption hover:text-ink-secondary"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      <MeetingSnapshot data={data} carryForwardCount={carriedItems.length} />

      <main className="mx-auto grid max-w-6xl gap-10 px-6 py-6 lg:grid-cols-[1fr_15rem] lg:gap-10 print:block">
        <div className="min-w-0 space-y-8">
          {showOutcomeFlow && (
            <MeetingOutcome intelligence={intelligence} loading={intelLoading} />
          )}

          <DecisionsSection decisions={mergedDecisions} />

          <ActionItemsSection items={allActionItems} />

          {carriedItems.length > 0 && (
            <section>
              <SectionLabel>Carry forward</SectionLabel>
              <CarriedForwardSection items={carriedItems} variant="detail" />
            </section>
          )}

          <section>
            <SectionLabel>Discussion topics</SectionLabel>
            {agenda.mains.length === 0 ? (
              <p className="py-2 text-[15px] text-ink-caption">No discussion topics.</p>
            ) : (
              <div>
                {agenda.mains.map((item, index) => (
                  <DiscussionTopic
                    key={item.id}
                    item={item}
                    children={agenda.childrenByParent.get(item.id)}
                    defaultOpen={index === 0}
                  />
                ))}
              </div>
            )}
          </section>

          {meeting.parentMeeting && (
            <p className="text-[13px] text-ink-caption">
              Continues{' '}
              <Link to={`/meetings/${meeting.parentMeeting.id}`} className="text-primary hover:underline">
                {meeting.parentMeeting.title}
              </Link>
              {meeting.parentMeeting.meetingDate && ` (${fmtDate(meeting.parentMeeting.meetingDate)})`}
            </p>
          )}

          {meeting.summary && (
            <section>
              <SectionLabel>Executive summary</SectionLabel>
              <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-ink-primary">
                {meeting.summary}
              </p>
            </section>
          )}
          {meeting.notes && (
            <section>
              <SectionLabel>Notes</SectionLabel>
              <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-ink-secondary">
                {meeting.notes}
              </p>
            </section>
          )}
          {meeting.conclusion && (
            <section>
              <SectionLabel>Conclusion</SectionLabel>
              <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-ink-primary">
                {meeting.conclusion}
              </p>
            </section>
          )}

          {(state === 'prepare' || state === 'live') && (
            <div className="print:hidden">
              <PreReadPanel documentId={meeting.id} defaultCollapsed autoHideWhenEmpty />
            </div>
          )}
        </div>

        {/* Sidebar — short sections default open so the column isn't a wall of
            collapsed one-liners next to a much taller main column. */}
        <aside className="space-y-5 print:hidden lg:sticky lg:top-4 lg:self-start">
          <details open className="group">
            <summary className="cursor-pointer list-none text-[11px] font-semibold uppercase tracking-widest text-ink-caption hover:text-ink-secondary [&::-webkit-details-marker]:hidden">
              People
              <span className="ml-1.5 font-normal tabular-nums">{internalParticipants.length}</span>
            </summary>
            <ul className="mt-2.5 space-y-1.5">
              {meeting.participants.map((p) => (
                <li key={p.id} className="flex items-baseline gap-2 text-[13px]">
                  <span className="min-w-0 flex-1 truncate text-ink-primary">
                    {p.user?.name ?? p.name ?? p.email ?? 'External'}
                  </span>
                  <span className="text-ink-caption">{p.role.replace(/_/g, ' ')}</span>
                  {p.userId && p.role !== 'cc' && (
                    <span
                      className={cn(
                        p.invitationStatus === 'accepted' && 'text-status-success',
                        p.invitationStatus === 'declined' && 'text-status-critical',
                        (!p.invitationStatus || p.invitationStatus === 'pending') && 'text-ink-caption',
                      )}
                    >
                      {p.invitationStatus === 'accepted' ? '✓' : p.invitationStatus === 'declined' ? '✗' : '·'}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </details>

          {meeting.approvers.length > 0 && (
            <details open>
              <summary className="cursor-pointer list-none text-[11px] font-semibold uppercase tracking-widest text-ink-caption hover:text-ink-secondary [&::-webkit-details-marker]:hidden">
                Approvals
                <span className="ml-1.5 font-normal tabular-nums">
                  {approvedCount}/{meeting.approvers.length}
                </span>
              </summary>
              <ul className="mt-2.5 space-y-1.5">
                {meeting.approvers.map((a) => (
                  <li key={a.id} className="flex items-baseline gap-2 text-[13px]">
                    <span className="min-w-0 flex-1 truncate text-ink-primary">{a.approver?.name}</span>
                    <span
                      className={cn(
                        a.status === 'approved' && 'text-status-success',
                        a.status === 'changes_requested' && 'text-status-attention',
                        a.status === 'rejected' && 'text-status-critical',
                        a.status === 'pending' && 'text-ink-caption',
                      )}
                    >
                      {a.status.replace(/_/g, ' ')}
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          )}

          <details open>
            <summary className="cursor-pointer list-none text-[11px] font-semibold uppercase tracking-widest text-ink-caption hover:text-ink-secondary [&::-webkit-details-marker]:hidden">
              Attachments
              <span className="ml-1.5 font-normal tabular-nums">{meeting.attachments.length}</span>
            </summary>
            {meeting.attachments.length === 0 ? (
              <p className="mt-2.5 text-[13px] text-ink-caption">No attachments</p>
            ) : (
              <ul className="mt-2.5 space-y-1.5">
                {meeting.attachments.map((att) => (
                  <li key={att.id} className="text-[13px]">
                    <a
                      href={att.filepath}
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary hover:underline"
                    >
                      {att.filename}
                    </a>
                    {att.fileSize ? (
                      <span className="ml-1 text-ink-caption">
                        {(att.fileSize / 1024).toFixed(0)} KB
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </details>

          <details open>
            <summary className="cursor-pointer list-none text-[11px] font-semibold uppercase tracking-widest text-ink-caption hover:text-ink-secondary [&::-webkit-details-marker]:hidden">
              Comments
              <span className="ml-1.5 font-normal tabular-nums">{meeting.comments.length}</span>
            </summary>
            <div className="mt-2.5 space-y-2.5">
              {meeting.comments.map((c) => (
                <div key={c.id} className="text-[13px]">
                  <p className="text-ink-primary">{c.content}</p>
                  <p className="mt-0.5 text-ink-caption">
                    {c.user?.name} · {fmtDateTime(c.createdAt)}
                  </p>
                </div>
              ))}
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addComment()}
                  placeholder="Add a comment…"
                  className="min-w-0 flex-1 rounded-md border border-border-subtle bg-surface-raised px-2 py-1.5 text-[13px] text-ink-primary placeholder:text-ink-caption focus:border-primary focus:outline-none"
                />
                <button
                  type="button"
                  onClick={addComment}
                  disabled={busy === 'comment' || !commentText.trim()}
                  className="rounded-md border border-border-subtle px-2 py-1.5 text-[13px] text-ink-secondary hover:bg-surface-sunken disabled:opacity-40"
                >
                  Post
                </button>
              </div>
            </div>
          </details>

          <details open>
            <summary className="cursor-pointer list-none text-[11px] font-semibold uppercase tracking-widest text-ink-caption hover:text-ink-secondary [&::-webkit-details-marker]:hidden">
              Timeline
            </summary>
            <ul className="mt-2.5 space-y-1.5 text-[13px] text-ink-caption">
              <li>Created {fmtDateTime(meeting.createdAt)} by {meeting.createdBy?.name}</li>
              {meeting.submittedAt && <li>Submitted {fmtDateTime(meeting.submittedAt)}</li>}
              {meeting.meetingFinishedAt && <li>Meeting finished {fmtDateTime(meeting.meetingFinishedAt)}</li>}
              {meeting.approvedAt && <li>Approved {fmtDateTime(meeting.approvedAt)}</li>}
              {meeting.rejectedAt && <li>Rejected {fmtDateTime(meeting.rejectedAt)}</li>}
            </ul>
          </details>

          <details>
            <summary className="cursor-pointer list-none text-[11px] font-semibold uppercase tracking-widest text-ink-caption hover:text-ink-secondary [&::-webkit-details-marker]:hidden">
              Versions
            </summary>
            <div className="mt-2.5">
              <VersionHistory documentId={meeting.id} autoHideWhenEmpty={false} />
            </div>
          </details>
        </aside>
      </main>
    </div>
  );
}
