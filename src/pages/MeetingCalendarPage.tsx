import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from 'react-query';
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import api from '../services/api';
import { useMeetingCalendarQuery } from '../hooks/useMeetingCalendarQuery';
import { useProjectStore } from '../stores/projectStore';
import { useToast } from '../hooks/useToast';
import ToastContainer from '../components/ToastContainer';
import CalendarSyncControl from '../components/calendar/CalendarSyncControl';
import { useCalendarSyncQuery } from '../hooks/useCalendarSync';
import type { MeetingCalendarEvent } from '../types/meetings';
import { cn } from '../lib/cn';

type ViewMode = 'week' | 'month';

// Each event tone returns { pill, bar } — pill is the event block class, bar is the 3px left accent
const eventTone = (event: MeetingCalendarEvent): { pill: string; bar: string } => {
  if (event.kind === 'projected') {
    return {
      pill: 'border border-dashed border-border-subtle text-ink-caption italic bg-transparent',
      bar: '',
    };
  }
  if (event.myInvitationStatus === 'pending') {
    return {
      pill: 'bg-status-attention-muted text-status-attention',
      bar: 'bg-status-attention',
    };
  }
  if (event.phase === 'live') {
    return {
      pill: 'bg-status-critical-muted text-status-critical font-semibold',
      bar: 'bg-status-critical',
    };
  }
  if (event.status === 'approved') {
    return {
      pill: 'bg-status-success-muted text-status-success',
      bar: 'bg-status-success',
    };
  }
  return { pill: 'bg-primary-muted text-primary', bar: 'bg-primary' };
};

export default function MeetingCalendarPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toasts, showToast, removeToast } = useToast();
  const { projects, fetchProjects } = useProjectStore();

  const [view, setView] = useState<ViewMode>('month');
  const [anchor, setAnchor] = useState<Date>(new Date());
  const [projectId, setProjectId] = useState<string>('');
  const [respondingId, setRespondingId] = useState<string | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const { refetch: refetchSyncStatus } = useCalendarSyncQuery();

  useEffect(() => {
    void fetchProjects();
  }, [fetchProjects]);

  useEffect(() => {
    const sync = searchParams.get('sync');
    if (!sync) return;
    if (sync === 'connected') {
      showToast('Google Calendar connected — meetings will sync to your ApprovaX calendar', 'success');
      refetchSyncStatus();
    } else if (sync === 'error') {
      const reason = searchParams.get('reason') || 'unknown';
      showToast(`Calendar connection failed (${reason})`, 'error');
    }
    searchParams.delete('sync');
    searchParams.delete('reason');
    setSearchParams(searchParams, { replace: true });
  }, [searchParams, setSearchParams, showToast, refetchSyncStatus]);

  const range = useMemo(() => {
    if (view === 'week') {
      const from = startOfWeek(anchor, { weekStartsOn: 1 });
      return { from, to: addDays(from, 7) };
    }
    const from = startOfWeek(startOfMonth(anchor), { weekStartsOn: 1 });
    const to = addDays(endOfWeek(endOfMonth(anchor), { weekStartsOn: 1 }), 1);
    return { from, to };
  }, [view, anchor]);

  const { data, isLoading, isError, refetch } = useMeetingCalendarQuery(range.from, range.to, projectId || undefined);
  const events = data?.events ?? [];

  const eventsByDay = useMemo(() => {
    const map = new Map<string, MeetingCalendarEvent[]>();
    for (const event of events) {
      if (!event.start) continue;
      const key = format(new Date(event.start), 'yyyy-MM-dd');
      const list = map.get(key) ?? [];
      list.push(event);
      map.set(key, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => new Date(a.start!).getTime() - new Date(b.start!).getTime());
    }
    return map;
  }, [events]);

  const step = (direction: 1 | -1) => {
    setAnchor((prev) => (view === 'week' ? addDays(prev, 7 * direction) : addMonths(prev, direction)));
  };

  const openEvent = (event: MeetingCalendarEvent) => {
    if (event.kind === 'projected') {
      const params = new URLSearchParams();
      params.set('parentMeetingId', event.meetingId);
      if (event.start) params.set('date', event.start);
      if (event.project?.id) params.set('projectId', event.project.id);
      navigate(`/meetings/new?${params.toString()}`);
      return;
    }
    navigate(`/meetings/${event.meetingId}`);
  };

  const respondToInvite = async (
    event: MeetingCalendarEvent,
    status: 'accepted' | 'declined',
  ) => {
    setRespondingId(event.id);
    try {
      await api.post(`/documents/${event.meetingId}/invitation/respond`, { status });
      showToast(status === 'accepted' ? 'Invitation accepted' : 'Invitation declined', 'success');
      queryClient.invalidateQueries('meetings-calendar');
      queryClient.invalidateQueries('meetings-home');
    } catch (error: any) {
      showToast(error.response?.data?.error || 'Failed to respond', 'error');
    } finally {
      setRespondingId(null);
    }
  };

  const exportIcs = async () => {
    try {
      const res = await api.get('/meetings/calendar.ics', { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([res.data], { type: 'text/calendar' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'approvax-meetings.ics';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      showToast('Failed to export calendar', 'error');
    }
  };

  const days = useMemo(() => {
    const out: Date[] = [];
    let cursor = range.from;
    while (cursor < range.to) {
      out.push(cursor);
      cursor = addDays(cursor, 1);
    }
    return out;
  }, [range]);

  const rangeLabel =
    view === 'week'
      ? `${format(range.from, 'MMM d')} – ${format(addDays(range.to, -1), 'MMM d, yyyy')}`
      : format(anchor, 'MMMM yyyy');

  return (
    <div className="flex min-h-full flex-col bg-surface">
      <ToastContainer toasts={toasts} onRemove={removeToast} />

      {/* ── Header ── */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle px-6 py-3">
        <div className="flex items-center gap-4">
          <h1 className="text-page-title text-ink-primary">Calendar</h1>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => step(-1)}
              className="flex h-7 w-7 items-center justify-center rounded text-body text-ink-secondary transition-colors duration-fast hover:bg-surface-sunken"
              aria-label="Previous"
            >
              ‹
            </button>
            <button
              type="button"
              onClick={() => setAnchor(new Date())}
              className="rounded px-2 py-0.5 text-caption font-medium text-ink-secondary transition-colors duration-fast hover:bg-surface-sunken"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => step(1)}
              className="flex h-7 w-7 items-center justify-center rounded text-body text-ink-secondary transition-colors duration-fast hover:bg-surface-sunken"
              aria-label="Next"
            >
              ›
            </button>
          </div>
          <span className="text-title font-semibold text-ink-primary">{rangeLabel}</span>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className="rounded-md border border-border-subtle bg-surface-raised px-2 py-1 text-caption text-ink-secondary focus:outline-none"
            aria-label="Scope"
          >
            <option value="">My meetings</option>
            {projects
              .filter((p: any) => p.id !== 'all')
              .map((p: any) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </select>
          <div className="flex overflow-hidden rounded-md border border-border-subtle">
            {(['week', 'month'] as ViewMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setView(mode)}
                className={cn(
                  'px-3 py-1 text-caption capitalize transition-colors duration-fast',
                  view === mode
                    ? 'bg-primary text-white font-medium'
                    : 'text-ink-secondary hover:bg-surface-sunken',
                )}
              >
                {mode}
              </button>
            ))}
          </div>
          <CalendarSyncControl compact />
          <button
            type="button"
            onClick={exportIcs}
            className="rounded-md border border-border-subtle px-2.5 py-1 text-caption text-ink-secondary transition-colors duration-fast hover:bg-surface-sunken"
            title="Download .ics feed of your meetings"
          >
            Export .ics
          </button>
        </div>
      </header>

      {isLoading && <div className="h-0.5 w-full animate-pulse bg-primary-muted" />}

      {isError && (
        <div className="flex items-center justify-between border-b border-border-subtle bg-status-critical-muted px-4 py-2">
          <span className="text-secondary text-status-critical">Couldn't load the calendar.</span>
          <button
            onClick={() => refetch()}
            className="text-secondary font-medium text-status-critical underline-offset-2 hover:underline"
          >
            Retry
          </button>
        </div>
      )}

      {view === 'week' ? (
        /* ── Week view ── */
        <div className="grid flex-1 grid-cols-7 divide-x divide-border-subtle overflow-hidden">
          {days.map((day) => {
            const key = format(day, 'yyyy-MM-dd');
            const dayEvents = eventsByDay.get(key) ?? [];
            const today = isToday(day);
            return (
              <div key={key} className="flex min-h-[28rem] flex-col">
                {/* Column header */}
                <div
                  className={cn(
                    'flex flex-col items-center gap-0.5 border-b border-border-subtle px-2 py-2',
                    today && 'bg-primary-muted',
                  )}
                >
                  <span
                    className={cn(
                      'text-[11px] font-semibold uppercase tracking-widest',
                      today ? 'text-primary' : 'text-ink-caption',
                    )}
                  >
                    {format(day, 'EEE')}
                  </span>
                  <span
                    className={cn(
                      'flex h-8 w-8 items-center justify-center rounded-full text-title tabular-nums',
                      today ? 'bg-primary font-bold text-white' : 'font-medium text-ink-primary',
                    )}
                  >
                    {format(day, 'd')}
                  </span>
                </div>
                {/* Events */}
                <div className="flex-1 space-y-1.5 p-2">
                  {dayEvents.map((event) => {
                    const tone = eventTone(event);
                    return (
                      <div
                        key={event.id}
                        className={cn(
                          'group relative overflow-hidden rounded-md',
                          tone.pill,
                          event.kind !== 'projected' && 'pl-3',
                        )}
                      >
                        {tone.bar && (
                          <span className={cn('absolute inset-y-0 left-0 w-[3px]', tone.bar)} />
                        )}
                        <button
                          type="button"
                          onClick={() => openEvent(event)}
                          className="block w-full px-1.5 py-1.5 text-left"
                          title={event.title}
                        >
                          {event.start && (
                            <div className="mb-0.5 text-[11px] font-medium tabular-nums opacity-70">
                              {format(new Date(event.start), 'h:mm a')}
                            </div>
                          )}
                          <div className="line-clamp-2 text-caption font-semibold leading-[1.35]">
                            {event.kind === 'projected' ? `↻ ${event.title}` : event.title}
                          </div>
                          {event.project?.name && (
                            <div className="mt-0.5 truncate text-[11px] opacity-60">
                              {event.project.name}
                            </div>
                          )}
                        </button>
                        {event.myInvitationStatus === 'pending' && (
                          <div className="flex gap-2 px-2 pb-1.5">
                            <button
                              type="button"
                              disabled={respondingId === event.id}
                              onClick={() => respondToInvite(event, 'accepted')}
                              className="text-[11px] font-semibold text-status-success hover:underline disabled:opacity-50"
                            >
                              Accept
                            </button>
                            <button
                              type="button"
                              disabled={respondingId === event.id}
                              onClick={() => respondToInvite(event, 'declined')}
                              className="text-[11px] text-ink-caption hover:text-status-critical disabled:opacity-50"
                            >
                              Decline
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* ── Month view ── */
        <div className="flex flex-1 flex-col overflow-hidden">
          {/* Day-of-week header */}
          <div className="grid grid-cols-7 border-b border-border-subtle">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((label) => (
              <div
                key={label}
                className="py-2 text-center text-[11px] font-semibold uppercase tracking-widest text-ink-caption"
              >
                {label}
              </div>
            ))}
          </div>
          {/* Grid */}
          <div className="grid flex-1 grid-cols-7 divide-x divide-y divide-border-subtle">
            {days.map((day) => {
              const key = format(day, 'yyyy-MM-dd');
              const dayEvents = eventsByDay.get(key) ?? [];
              const inMonth = isSameMonth(day, anchor);
              const today = isToday(day);
              return (
                <div
                  key={key}
                  className={cn(
                    'min-h-[7.5rem] p-2',
                    !inMonth && 'opacity-35',
                    today && 'bg-primary-muted',
                  )}
                >
                  <div className="mb-1.5 flex items-center justify-between">
                    <span
                      className={cn(
                        'flex h-6 w-6 items-center justify-center rounded-full text-caption tabular-nums',
                        today
                          ? 'bg-primary font-bold text-white'
                          : 'font-semibold text-ink-primary',
                      )}
                    >
                      {format(day, 'd')}
                    </span>
                    {dayEvents.length > 3 && (
                      <button
                        type="button"
                        onClick={() => { setAnchor(day); setView('week'); }}
                        className="text-[10px] font-medium text-ink-caption hover:text-primary"
                      >
                        +{dayEvents.length - 3} more
                      </button>
                    )}
                  </div>
                  <div className="space-y-1">
                    {dayEvents.slice(0, 3).map((event) => {
                      const tone = eventTone(event);
                      return (
                        <button
                          key={event.id}
                          type="button"
                          onClick={() => openEvent(event)}
                          className={cn(
                            'relative flex w-full items-center overflow-hidden rounded px-1.5 py-1 text-left',
                            event.kind !== 'projected' && 'pl-2.5',
                            tone.pill,
                          )}
                          title={event.title}
                        >
                          {tone.bar && (
                            <span className={cn('absolute inset-y-0 left-0 w-[3px]', tone.bar)} />
                          )}
                          <span className="truncate text-xs font-semibold leading-[1.25]">
                            {event.kind === 'projected' ? `↻ ${event.title}` : event.title}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Legend ── */}
      <footer className="flex flex-wrap items-center gap-5 border-t border-border-subtle px-6 py-2.5">
        {[
          { bar: 'bg-primary', label: 'Meeting' },
          { bar: 'bg-status-success', label: 'Approved' },
          { bar: 'bg-status-attention', label: 'Awaiting RSVP' },
          { bar: 'bg-status-critical', label: 'Live now' },
        ].map(({ bar, label }) => (
          <span key={label} className="flex items-center gap-1.5 text-caption text-ink-caption">
            <span className={cn('inline-block h-3 w-[3px] rounded-full', bar)} />
            {label}
          </span>
        ))}
        <span className="flex items-center gap-1.5 text-caption text-ink-caption">
          <span className="inline-block h-3 w-3 rounded border border-dashed border-border-subtle" />
          Series — click to schedule
        </span>
      </footer>
    </div>
  );
}
