/** Meetings & Decisions V2 — shared DTO types for the /api/meetings read contracts. */

export interface MeetingRollup {
  rsvpAccepted: number;
  rsvpTotal: number;
  actionsTotal: number;
  actionsOpen: number;
  actionsOverdue: number;
  carriedCount: number;
}

export interface MeetingLight {
  id: string;
  title: string;
  sequenceNumber?: number;
  status: string;
  meetingPhase?: string;
  meetingDate?: string | null;
  meetingTime?: string | null;
  meetingDuration?: string | null;
  meetingLocation?: string | null;
  meetingType?: string | null;
  meetingPriority?: string | null;
  recurrenceType?: string | null;
  meetingSeriesId?: string | null;
  parentMeetingId?: string | null;
  project?: { id: string; name: string; color?: string | null } | null;
  department?: { id: string; name: string } | null;
  createdBy?: { id: string; name: string } | null;
  chair?: { id: string; name: string } | null;
  rollup?: MeetingRollup;
  /** Ghost series projection (not yet created). */
  projected?: boolean;
  sourceMeetingId?: string;
}

export type MeetingBucketKey = 'yourApproval' | 'invites' | 'changesRequested' | 'unfinished';

export interface MeetingHomeDto {
  today: MeetingLight[];
  upcoming: MeetingLight[];
  buckets: Record<MeetingBucketKey, number>;
  invitesPreview: Array<{
    id: string;
    documentId: string;
    invitedAt?: string | null;
    document: {
      id: string;
      title: string;
      meetingDate?: string | null;
      meetingTime?: string | null;
      status: string;
    };
  }>;
  followThrough: {
    openActions: number;
    overdueActions: number;
    unassignedActions: number;
    fromMeetings: number;
  };
  drafts: MeetingLight[];
  recent: MeetingLight[];
}

export interface MeetingCalendarEvent {
  id: string;
  kind: 'meeting' | 'projected' | 'invite';
  meetingId: string;
  seriesId?: string | null;
  title: string;
  start: string | null;
  end: string | null;
  status: string;
  phase: string;
  location?: string | null;
  project?: { id: string; name: string; color?: string | null } | null;
  myInvitationStatus?: string | null;
}

export interface MeetingListDto {
  total: number;
  page: number;
  pageSize: number;
  items: MeetingLight[];
}

/** Phase pill: one calm word per lifecycle state. */
export function meetingPhaseDisplay(
  status: string,
  phase?: string,
): { label: string; className: string } {
  if (status === 'approved') {
    return { label: 'Approved', className: 'text-status-success' };
  }
  if (status === 'rejected') {
    return { label: 'Rejected', className: 'text-status-critical' };
  }
  if (status === 'changes_requested') {
    return { label: 'Changes requested', className: 'text-status-attention' };
  }
  if (status === 'submitted') {
    return { label: 'In approval', className: 'text-primary' };
  }
  if (phase === 'live') {
    return { label: 'Live', className: 'text-status-critical font-semibold' };
  }
  if (phase === 'finalized') {
    return { label: 'Wrap-up', className: 'text-status-attention' };
  }
  return { label: 'Prepare', className: 'text-ink-secondary' };
}
