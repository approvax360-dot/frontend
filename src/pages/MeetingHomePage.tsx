import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueryClient } from 'react-query';
import { format } from 'date-fns';
import api from '../services/api';
import { useMeetingHomeQuery } from '../hooks/useMeetingHomeQuery';
import { useToast } from '../hooks/useToast';
import ToastContainer from '../components/ToastContainer';
import FocusMetric from '../components/ui/FocusMetric';
import {
  meetingPhaseDisplay,
  type MeetingBucketKey,
  type MeetingLight,
} from '../types/meetings';
import { cn } from '../lib/cn';

const BUCKETS: Array<{
  key: MeetingBucketKey;
  title: string;
  subtitle: string;
  tone: 'neutral' | 'attention' | 'critical';
}> = [
  { key: 'yourApproval', title: 'Your approval', subtitle: 'Waiting on you', tone: 'attention' },
  { key: 'invites', title: 'Invitations', subtitle: 'Respond', tone: 'neutral' },
  { key: 'changesRequested', title: 'Changes requested', subtitle: 'Fix and resubmit', tone: 'critical' },
  { key: 'unfinished', title: 'Unfinished', subtitle: 'Finish minutes', tone: 'attention' },
];

function formatDay(date?: string | null): string {
  if (!date) return 'Unscheduled';
  return format(new Date(date), 'EEE, MMM d');
}

function MeetingRow({ meeting, showDate }: { meeting: MeetingLight; showDate?: boolean }) {
  const phase = meetingPhaseDisplay(meeting.status, meeting.meetingPhase);
  const rollup = meeting.rollup;
  return (
    <Link
      to={`/meetings/${meeting.id}`}
      className="group flex items-baseline gap-3 px-2 py-2 -mx-2 rounded transition-colors duration-fast hover:bg-surface-sunken"
    >
      <span className="w-20 shrink-0 text-caption tabular-nums text-ink-caption">
        {showDate ? formatDay(meeting.meetingDate) : meeting.meetingTime || '—'}
      </span>
      <span className="min-w-0 flex-1 truncate text-title text-ink-primary group-hover:text-primary">
        {meeting.title}
        {meeting.recurrenceType && (
          <span className="ml-1.5 text-caption text-ink-caption" title={`Repeats ${meeting.recurrenceType}`}>
            ⟳
          </span>
        )}
      </span>
      {meeting.project && (
        <span className="hidden sm:block max-w-[10rem] truncate text-caption text-ink-caption">
          {meeting.project.name}
        </span>
      )}
      {rollup && rollup.carriedCount > 0 && (
        <span className="text-caption text-ink-caption">{rollup.carriedCount} carried</span>
      )}
      {rollup && rollup.rsvpTotal > 0 && (
        <span className="text-caption tabular-nums text-ink-caption">
          {rollup.rsvpAccepted}/{rollup.rsvpTotal} in
        </span>
      )}
      <span className={cn('shrink-0 text-caption', phase.className)}>{phase.label}</span>
    </Link>
  );
}

function GhostRow({
  meeting,
  onConfirm,
}: {
  meeting: MeetingLight;
  onConfirm: (m: MeetingLight) => void;
}) {
  return (
    <div className="flex items-baseline gap-3 px-2 py-2 -mx-2 rounded border border-dashed border-border-subtle">
      <span className="w-20 shrink-0 text-caption tabular-nums text-ink-caption">
        {formatDay(meeting.meetingDate)}
      </span>
      <span className="min-w-0 flex-1 truncate text-title text-ink-caption italic">
        {meeting.title}
      </span>
      <button
        type="button"
        onClick={() => onConfirm(meeting)}
        className="shrink-0 text-caption font-medium text-primary hover:text-primary-hover"
      >
        Create from series
      </button>
    </div>
  );
}

function SectionHeading({ title, hint, to }: { title: string; hint?: string; to?: string }) {
  return (
    <div className="mb-1.5 flex items-baseline justify-between">
      <h2 className="text-caption font-semibold uppercase tracking-wide text-ink-caption">
        {title}
      </h2>
      {to && hint && (
        <Link to={to} className="text-caption text-primary hover:text-primary-hover">
          {hint}
        </Link>
      )}
    </div>
  );
}

export default function MeetingHomePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data, isLoading, isError, refetch } = useMeetingHomeQuery();
  const { toasts, showToast, removeToast } = useToast();
  const [respondingId, setRespondingId] = useState<string | null>(null);

  const respondToInvite = async (documentId: string, status: 'accepted' | 'declined') => {
    setRespondingId(documentId);
    try {
      await api.post(`/documents/${documentId}/invitation/respond`, { status });
      showToast(status === 'accepted' ? 'Invitation accepted' : 'Invitation declined', 'success');
      queryClient.invalidateQueries('meetings-home');
    } catch (error: any) {
      showToast(error.response?.data?.error || 'Failed to respond to invitation', 'error');
    } finally {
      setRespondingId(null);
    }
  };

  const confirmGhost = (m: MeetingLight) => {
    const params = new URLSearchParams();
    if (m.sourceMeetingId) params.set('parentMeetingId', m.sourceMeetingId);
    if (m.meetingDate) params.set('date', m.meetingDate);
    if (m.project?.id) params.set('projectId', m.project.id);
    navigate(`/meetings/new?${params.toString()}`);
  };

  const today = data?.today ?? [];
  const upcoming = data?.upcoming ?? [];
  const invites = data?.invitesPreview ?? [];
  const follow = data?.followThrough;
  const drafts = data?.drafts ?? [];
  const recent = data?.recent ?? [];

  return (
    <div className="min-h-full bg-surface">
      <ToastContainer toasts={toasts} onRemove={removeToast} />

      <header className="flex items-center justify-between border-b border-border-subtle px-6 py-3">
        <div>
          <h1 className="text-page-title text-ink-primary">Meetings &amp; Decisions</h1>
          <p className="text-caption text-ink-caption">{format(new Date(), 'EEEE, MMMM d')}</p>
        </div>
        <div className="flex items-center gap-3">
          <Link to="/meetings/calendar" className="text-secondary text-ink-secondary hover:text-ink-primary">
            Calendar
          </Link>
          <Link to="/meetings/all" className="text-secondary text-ink-secondary hover:text-ink-primary">
            All meetings
          </Link>
          <Link
            to="/meetings/new"
            className="rounded-md bg-primary px-3 py-1.5 text-secondary font-medium text-white transition-colors duration-fast hover:bg-primary-hover"
          >
            New meeting
          </Link>
        </div>
      </header>

      {isError && (
        <div className="flex items-center justify-between border-b border-border-subtle bg-status-critical-muted px-6 py-2">
          <span className="text-secondary text-status-critical">
            Couldn't load your meetings. The numbers below may be incomplete.
          </span>
          <button
            onClick={() => refetch()}
            className="text-secondary font-medium text-status-critical underline-offset-2 hover:underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* Attention buckets — counts share where-clauses with /meetings/all presets */}
      <section className="border-b border-border-subtle bg-surface-sunken px-4 py-1">
        <div className="grid grid-cols-2 divide-x divide-border-subtle sm:grid-cols-4">
          {BUCKETS.map((bucket) => (
            <FocusMetric
              key={bucket.key}
              title={bucket.title}
              subtitle={bucket.subtitle}
              value={data?.buckets?.[bucket.key] ?? 0}
              loading={isLoading}
              tone={(data?.buckets?.[bucket.key] ?? 0) > 0 ? bucket.tone : 'neutral'}
              onClick={() =>
                bucket.key === 'invites'
                  ? navigate('/documents/invitations')
                  : navigate(`/meetings/all?bucket=${bucket.key}`)
              }
            />
          ))}
        </div>
      </section>

      <main className="mx-auto max-w-4xl space-y-7 px-6 py-5">
        {/* Today */}
        <section>
          <SectionHeading title="Today" />
          {isLoading ? (
            <div className="h-16 animate-pulse rounded bg-surface-sunken" />
          ) : today.length === 0 ? (
            <p className="py-2 text-secondary text-ink-caption">No meetings today.</p>
          ) : (
            <div className="divide-y divide-border-subtle">
              {today.map((m) => (
                <MeetingRow key={m.id} meeting={m} />
              ))}
            </div>
          )}
        </section>

        {/* Pending invitations with inline RSVP */}
        {invites.length > 0 && (
          <section>
            <SectionHeading title="Invitations" hint="View all" to="/documents/invitations" />
            <div className="divide-y divide-border-subtle">
              {invites.map((invite) => (
                <div key={invite.id} className="flex items-baseline gap-3 py-2">
                  <span className="w-20 shrink-0 text-caption tabular-nums text-ink-caption">
                    {formatDay(invite.document.meetingDate)}
                  </span>
                  <Link
                    to={`/documents/${invite.documentId}/invitation`}
                    className="min-w-0 flex-1 truncate text-title text-ink-primary hover:text-primary"
                  >
                    {invite.document.title}
                  </Link>
                  <button
                    type="button"
                    disabled={respondingId === invite.documentId}
                    onClick={() => respondToInvite(invite.documentId, 'accepted')}
                    className="text-caption font-medium text-status-success hover:underline disabled:opacity-50"
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    disabled={respondingId === invite.documentId}
                    onClick={() => respondToInvite(invite.documentId, 'declined')}
                    className="text-caption font-medium text-ink-caption hover:text-status-critical disabled:opacity-50"
                  >
                    Decline
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Upcoming (7 days, incl. ghost series projections) */}
        <section>
          <SectionHeading title="Upcoming" hint="Open calendar" to="/meetings/calendar" />
          {isLoading ? (
            <div className="h-16 animate-pulse rounded bg-surface-sunken" />
          ) : upcoming.length === 0 ? (
            <p className="py-2 text-secondary text-ink-caption">Nothing scheduled in the next 7 days.</p>
          ) : (
            <div className="space-y-0.5">
              {upcoming.map((m) =>
                m.projected ? (
                  <GhostRow key={m.id} meeting={m} onConfirm={confirmGhost} />
                ) : (
                  <MeetingRow key={m.id} meeting={m} showDate />
                ),
              )}
            </div>
          )}
        </section>

        {/* Follow-through */}
        <section>
          <SectionHeading title="Follow-through (last 30 days)" />
          {follow && follow.openActions === 0 ? (
            <p className="py-2 text-secondary text-ink-caption">
              All action items from recent meetings are closed.
            </p>
          ) : (
            <div className="flex items-baseline gap-6 py-1">
              <div>
                <span className="text-xl font-semibold tabular-nums text-ink-primary">
                  {follow?.openActions ?? 0}
                </span>
                <span className="ml-1.5 text-caption text-ink-caption">open actions</span>
              </div>
              <div>
                <span
                  className={cn(
                    'text-xl font-semibold tabular-nums',
                    (follow?.overdueActions ?? 0) > 0 ? 'text-status-critical' : 'text-ink-primary',
                  )}
                >
                  {follow?.overdueActions ?? 0}
                </span>
                <span className="ml-1.5 text-caption text-ink-caption">overdue</span>
              </div>
              <div>
                <span
                  className={cn(
                    'text-xl font-semibold tabular-nums',
                    (follow?.unassignedActions ?? 0) > 0 ? 'text-status-attention' : 'text-ink-primary',
                  )}
                >
                  {follow?.unassignedActions ?? 0}
                </span>
                <span className="ml-1.5 text-caption text-ink-caption">unassigned</span>
              </div>
              <span className="text-caption text-ink-caption">
                across {follow?.fromMeetings ?? 0} meetings
              </span>
            </div>
          )}
        </section>

        {/* Drafts & recent — progressive disclosure */}
        {(drafts.length > 0 || recent.length > 0) && (
          <details className="group">
            <summary className="cursor-pointer list-none text-caption font-semibold uppercase tracking-wide text-ink-caption hover:text-ink-secondary">
              <span className="mr-1 inline-block transition-transform duration-fast group-open:rotate-90">
                ›
              </span>
              Drafts &amp; recent
            </summary>
            <div className="mt-2 grid gap-6 sm:grid-cols-2">
              <div>
                <p className="mb-1 text-caption text-ink-caption">My drafts</p>
                {drafts.length === 0 ? (
                  <p className="text-caption text-ink-caption">None</p>
                ) : (
                  <div className="divide-y divide-border-subtle">
                    {drafts.map((m) => (
                      <MeetingRow key={m.id} meeting={m} showDate />
                    ))}
                  </div>
                )}
              </div>
              <div>
                <p className="mb-1 text-caption text-ink-caption">Recently updated</p>
                {recent.length === 0 ? (
                  <p className="text-caption text-ink-caption">None</p>
                ) : (
                  <div className="divide-y divide-border-subtle">
                    {recent.map((m) => (
                      <MeetingRow key={m.id} meeting={m} showDate />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </details>
        )}
      </main>
    </div>
  );
}
