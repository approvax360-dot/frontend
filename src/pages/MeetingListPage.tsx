import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from 'react-query';
import { format, isThisWeek, isToday } from 'date-fns';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useProjectStore } from '../stores/projectStore';
import {
  meetingPhaseDisplay,
  type MeetingLight,
  type MeetingListDto,
} from '../types/meetings';
import { cn } from '../lib/cn';
import ListSortControl from '../components/lists/ListSortControl';
import { useListSort } from '../hooks/useListSort';
import { sortByTime, timeOf } from '../utils/listSort';

const BUCKET_LABELS: Record<string, string> = {
  yourApproval: 'Your approval',
  invites: 'Invitations',
  changesRequested: 'Changes requested',
  unfinished: 'Unfinished',
};

const STATUS_OPTIONS = [
  { value: '', label: 'Any status' },
  { value: 'draft', label: 'Draft' },
  { value: 'submitted', label: 'In approval' },
  { value: 'changes_requested', label: 'Changes requested' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
];

const PHASE_OPTIONS = [
  { value: '', label: 'Any phase' },
  { value: 'prepare', label: 'Prepare' },
  { value: 'live', label: 'Live' },
  { value: 'finalized', label: 'Finalized' },
];

type Group = { key: string; label: string; items: MeetingLight[] };

function groupByTime(items: MeetingLight[]): Group[] {
  const now = new Date();
  const upcoming: MeetingLight[] = [];
  const today: MeetingLight[] = [];
  const thisWeek: MeetingLight[] = [];
  const earlier: MeetingLight[] = [];
  const unscheduled: MeetingLight[] = [];
  for (const m of items) {
    if (!m.meetingDate) {
      unscheduled.push(m);
      continue;
    }
    const d = new Date(m.meetingDate);
    if (isToday(d)) today.push(m);
    else if (d > now) upcoming.push(m);
    else if (isThisWeek(d, { weekStartsOn: 1 })) thisWeek.push(m);
    else earlier.push(m);
  }
  return [
    { key: 'today', label: 'Today', items: today },
    { key: 'upcoming', label: 'Upcoming', items: upcoming.reverse() },
    { key: 'thisWeek', label: 'This week', items: thisWeek },
    { key: 'earlier', label: 'Earlier', items: earlier },
    { key: 'unscheduled', label: 'Unscheduled', items: unscheduled },
  ].filter((g) => g.items.length > 0);
}

/** Outcome column: RSVP progress before the meeting, action rollup after. */
function outcomeText(m: MeetingLight): string {
  const rollup = m.rollup;
  if (!rollup) return '';
  const isPast =
    m.meetingPhase === 'finalized' ||
    m.status === 'approved' ||
    (m.meetingDate ? new Date(m.meetingDate).getTime() < Date.now() : false);
  if (isPast && rollup.actionsTotal > 0) {
    return `${rollup.actionsTotal} actions · ${rollup.actionsOpen} open`;
  }
  if (!isPast && rollup.rsvpTotal > 0) {
    return `${rollup.rsvpAccepted}/${rollup.rsvpTotal} in`;
  }
  return '';
}

function MeetingListRow({ meeting }: { meeting: MeetingLight }) {
  const phase = meetingPhaseDisplay(meeting.status, meeting.meetingPhase);
  const outcome = outcomeText(meeting);
  return (
    <Link
      to={`/meetings/${meeting.id}`}
      className="group grid grid-cols-[5.5rem_1fr_auto_auto] items-baseline gap-3 border-b border-border-subtle px-3 py-2 transition-colors duration-fast hover:bg-surface-sunken sm:grid-cols-[5.5rem_1fr_10rem_8rem_auto]"
    >
      <span className="text-caption tabular-nums text-ink-caption">
        {meeting.meetingDate ? format(new Date(meeting.meetingDate), 'MMM d') : '—'}
        {meeting.meetingTime ? ` · ${meeting.meetingTime}` : ''}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-title text-ink-primary group-hover:text-primary">
          {meeting.recurrenceType && (
            <span className="mr-1 text-ink-caption" title={`Repeats ${meeting.recurrenceType}`}>
              ⟳
            </span>
          )}
          {meeting.title}
        </span>
        <span className="block truncate text-caption text-ink-caption">
          {[
            meeting.sequenceNumber ? `#${meeting.sequenceNumber}` : null,
            meeting.project?.name,
            meeting.chair?.name ? `Chair: ${meeting.chair.name}` : meeting.createdBy?.name,
          ]
            .filter(Boolean)
            .join(' · ')}
        </span>
      </span>
      <span className="hidden truncate text-caption text-ink-caption sm:block">
        {meeting.department?.name ?? ''}
      </span>
      <span className="text-right text-caption tabular-nums text-ink-secondary">{outcome}</span>
      <span className={cn('text-right text-caption', phase.className)}>{phase.label}</span>
    </Link>
  );
}

export default function MeetingListPage() {
  const { user, isAuthenticated } = useAuth();
  const { projects, fetchProjects } = useProjectStore();
  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    void fetchProjects();
  }, [fetchProjects]);

  const bucket = searchParams.get('bucket') || '';
  const status = searchParams.get('status') || '';
  const phase = searchParams.get('phase') || '';
  const projectId = searchParams.get('projectId') || '';
  const q = searchParams.get('q') || '';
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);

  const [searchInput, setSearchInput] = useState(q);
  const { order: meetingOrder } = useListSort('meetings');
  useEffect(() => setSearchInput(q), [q]);
  useEffect(() => {
    const handle = setTimeout(() => {
      if (searchInput !== q) updateParams({ q: searchInput, page: '' });
    }, 350);
    return () => clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  const updateParams = (patch: Record<string, string>) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(patch).forEach(([key, value]) => {
      if (value) next.set(key, value);
      else next.delete(key);
    });
    setSearchParams(next, { replace: true });
  };

  const queryParams = useMemo(
    () => ({ bucket, status, phase, projectId, q, page }),
    [bucket, status, phase, projectId, q, page],
  );

  const { data, isLoading, isError, refetch } = useQuery<MeetingListDto, Error>(
    ['meetings-list', user?.id, queryParams],
    async () => {
      const res = await api.get<MeetingListDto>('/meetings', {
        params: {
          ...(bucket ? { bucket } : {}),
          ...(status ? { status } : {}),
          ...(phase ? { phase } : {}),
          ...(projectId ? { projectId } : {}),
          ...(q ? { q } : {}),
          page,
          pageSize: 30,
        },
      });
      return res.data;
    },
    { enabled: isAuthenticated && !!user?.id, keepPreviousData: true, staleTime: 15_000 },
  );

  const groups = useMemo(
    () => groupByTime(sortByTime(data?.items ?? [], meetingOrder, (meeting) => timeOf(meeting.meetingDate))),
    [data?.items, meetingOrder],
  );
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <div className="min-h-full bg-surface">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle px-6 py-3">
        <div className="flex items-center gap-3">
          <h1 className="text-page-title text-ink-primary">All Meetings</h1>
          {bucket && (
            <button
              type="button"
              onClick={() => updateParams({ bucket: '', page: '' })}
              className="rounded-full bg-primary-muted px-2.5 py-0.5 text-caption font-medium text-primary"
              title="Clear filter"
            >
              {BUCKET_LABELS[bucket] ?? bucket} ✕
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search title or #number…"
            className="w-52 rounded-md border border-border-subtle bg-surface-raised px-2.5 py-1 text-secondary text-ink-primary placeholder:text-ink-caption focus:border-primary focus:outline-none"
          />
          <ListSortControl tabId="meetings" />
          <select
            value={status}
            onChange={(e) => updateParams({ status: e.target.value, page: '' })}
            className="rounded-md border border-border-subtle bg-surface-raised px-2 py-1 text-caption text-ink-secondary focus:outline-none"
          >
            {STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <select
            value={phase}
            onChange={(e) => updateParams({ phase: e.target.value, page: '' })}
            className="rounded-md border border-border-subtle bg-surface-raised px-2 py-1 text-caption text-ink-secondary focus:outline-none"
          >
            {PHASE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <select
            value={projectId}
            onChange={(e) => updateParams({ projectId: e.target.value, page: '' })}
            className="max-w-[10rem] rounded-md border border-border-subtle bg-surface-raised px-2 py-1 text-caption text-ink-secondary focus:outline-none"
          >
            <option value="">All projects</option>
            {projects
              .filter((p: any) => p.id !== 'all')
              .map((p: any) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </select>
          <Link
            to="/meetings/new"
            className="rounded-md bg-primary px-3 py-1.5 text-secondary font-medium text-white transition-colors duration-fast hover:bg-primary-hover"
          >
            New meeting
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-3 py-3">
        {isError && (
          <div className="mb-3 flex items-center justify-between rounded-md bg-status-critical-muted px-4 py-2">
            <span className="text-secondary text-status-critical">Couldn't load meetings.</span>
            <button
              onClick={() => refetch()}
              className="text-secondary font-medium text-status-critical underline-offset-2 hover:underline"
            >
              Retry
            </button>
          </div>
        )}
        {isLoading && !data ? (
          <div className="space-y-2 p-3">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="h-10 animate-pulse rounded bg-surface-sunken" />
            ))}
          </div>
        ) : (data?.items.length ?? 0) === 0 ? (
          <div className="py-16 text-center">
            <p className="text-body text-ink-secondary">No meetings match these filters.</p>
            <Link to="/meetings/new" className="mt-2 inline-block text-secondary text-primary hover:underline">
              Create your first meeting
            </Link>
          </div>
        ) : (
          <>
            {groups.map((group) => (
              <section key={group.key} className="mb-4">
                <h2 className="px-3 pb-1 text-caption font-semibold uppercase tracking-wide text-ink-caption">
                  {group.label}
                  <span className="ml-1.5 font-normal">{group.items.length}</span>
                </h2>
                <div className="border-t border-border-subtle">
                  {group.items.map((m) => (
                    <MeetingListRow key={m.id} meeting={m} />
                  ))}
                </div>
              </section>
            ))}
            {totalPages > 1 && (
              <div className="flex items-center justify-between px-3 py-2 text-caption text-ink-secondary">
                <span>
                  Page {data?.page} of {totalPages} · {data?.total} meetings
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => updateParams({ page: String(page - 1) })}
                    className="rounded border border-border-subtle px-2 py-0.5 hover:bg-surface-sunken disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => updateParams({ page: String(page + 1) })}
                    className="rounded border border-border-subtle px-2 py-0.5 hover:bg-surface-sunken disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
