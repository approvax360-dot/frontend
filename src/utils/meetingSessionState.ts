export type SessionEventType =
  | 'meeting_started'
  | 'topic_discussed'
  | 'topic_undiscussed'
  | 'decision_recorded'
  | 'action_created'
  | 'topic_added'
  | 'parking_added'
  | 'parking_removed';

export type SessionEventPayload = {
  title?: string;
  topicTitle?: string;
  decision?: string;
  actionTitle?: string;
  notes?: string;
};

export type SessionEvent = {
  id: string;
  type: SessionEventType;
  at: string;
  userId?: string | null;
  agendaItemId?: string | null;
  payload?: SessionEventPayload;
};

export type ParkingLotItem = {
  id: string;
  title: string;
  notes?: string | null;
  createdAt: string;
  sourceAgendaItemId?: string | null;
  createdById?: string | null;
  promotedAt?: string | null;
};

export function formatSessionEventLabel(event: SessionEvent): string {
  const p = event.payload ?? {};
  switch (event.type) {
    case 'meeting_started':
      return 'Meeting started';
    case 'topic_discussed':
      return `Discussed: ${p.topicTitle ?? 'Topic'}`;
    case 'topic_undiscussed':
      return `Reopened: ${p.topicTitle ?? 'Topic'}`;
    case 'decision_recorded':
      return `Decision: ${p.decision ?? p.topicTitle ?? 'Recorded'}`;
    case 'action_created':
      return `Action: ${p.actionTitle ?? 'Created'}`;
    case 'topic_added':
      return `Topic added: ${p.topicTitle ?? p.title ?? 'New topic'}`;
    case 'parking_added':
      return `Parking lot: ${p.title ?? 'Item added'}`;
    case 'parking_removed':
      return `Removed from parking: ${p.title ?? 'Item'}`;
    default:
      return 'Session event';
  }
}

export function recentDecisions(events: SessionEvent[], limit = 3): SessionEvent[] {
  return [...events]
    .filter((e) => e.type === 'decision_recorded' && e.payload?.decision)
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
    .slice(0, limit);
}

export function formatElapsedMinutes(startedAt: string | null | undefined): string {
  if (!startedAt) return '0 min';
  const ms = Date.now() - new Date(startedAt).getTime();
  const mins = Math.max(0, Math.floor(ms / 60000));
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}
