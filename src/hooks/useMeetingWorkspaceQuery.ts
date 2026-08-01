import { useQuery, UseQueryResult } from 'react-query';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';

export type MeetingWorkspaceState =
  | 'prepare'
  | 'live'
  | 'wrapup'
  | 'in_approval'
  | 'changes_requested'
  | 'rejected'
  | 'approved';

export interface WorkspaceUserRef {
  id: string;
  name: string;
  email?: string;
}

export interface WorkspaceAgendaItem {
  id: string;
  itemNumber: number;
  displayNumber?: string | null;
  title: string;
  description?: string | null;
  category: 'discussion' | 'decision' | 'action_item' | 'information';
  status: string;
  /** Live status of the linked Task (if any), null when there is no linked task. */
  taskStatus?: string | null;
  /** `taskStatus` when present, otherwise `status` — the status that should drive UI (overdue, badges, etc). */
  effectiveStatus?: string;
  priority?: string | null;
  dueDate?: string | null;
  decision?: string | null;
  decisionMaker?: WorkspaceUserRef | null;
  assignedTo?: WorkspaceUserRef | null;
  reportTo?: WorkspaceUserRef | null;
  parentAgendaItemId?: string | null;
  parentAgendaItem?: { id: string; itemNumber: number; title: string } | null;
  taskId?: string | null;
  autoCreateTask?: boolean;
  isCarriedForward?: boolean;
  discussedInSession?: boolean;
  sessionNote?: string | null;
}

export interface MeetingWorkspaceDto {
  meeting: {
    id: string;
    title: string;
    sequenceNumber?: number;
    status: string;
    meetingPhase: string;
    meetingDate?: string | null;
    meetingTime?: string | null;
    meetingDuration?: string | null;
    meetingLocation?: string | null;
    meetingType?: string | null;
    meetingPriority?: string | null;
    confidentiality?: string | null;
    recurrenceType?: string | null;
    meetingSeriesId?: string | null;
    parentMeetingId?: string | null;
    continuationType?: string | null;
    summary?: string | null;
    notes?: string | null;
    conclusion?: string | null;
    submittedAt?: string | null;
    approvedAt?: string | null;
    rejectedAt?: string | null;
    rejectionReason?: string | null;
    meetingFinishedAt?: string | null;
    meetingStartedAt?: string | null;
    sessionEvents?: Array<{
      id: string;
      type: string;
      at: string;
      payload?: Record<string, string | undefined>;
    }> | null;
    parkingLotItems?: Array<{
      id: string;
      title: string;
      notes?: string | null;
      createdAt: string;
      promotedAt?: string | null;
    }> | null;
    createdAt: string;
    updatedAt: string;
    project?: { id: string; name: string; color?: string | null } | null;
    department?: { id: string; name: string } | null;
    documentType?: { id: string; name: string; displayName?: string } | null;
    createdBy?: WorkspaceUserRef | null;
    chair?: WorkspaceUserRef | null;
    parentMeeting?: {
      id: string;
      title: string;
      sequenceNumber?: number;
      meetingDate?: string | null;
      status: string;
    } | null;
    agendaItems: WorkspaceAgendaItem[];
    participants: Array<{
      id: string;
      role: string;
      invitationStatus?: string | null;
      respondedAt?: string | null;
      responseComment?: string | null;
      userId?: string | null;
      user?: WorkspaceUserRef | null;
      name?: string | null;
      email?: string | null;
    }>;
    approvers: Array<{
      id: string;
      levelOrder: number;
      status: string;
      comments?: string | null;
      actionAt?: string | null;
      approverUserId: string;
      approver?: WorkspaceUserRef | null;
    }>;
    attachments: Array<{
      id: string;
      filename: string;
      filepath: string;
      fileSize?: number | null;
      mimeType?: string | null;
      createdAt: string;
    }>;
    comments: Array<{
      id: string;
      content: string;
      createdAt: string;
      user?: WorkspaceUserRef | null;
    }>;
  };
  permissions: {
    isCreator: boolean;
    isChair: boolean;
    isAdmin: boolean;
    canEdit: boolean;
    canSubmit: boolean;
    canApprove: boolean;
    canStartSession: boolean;
    canGenerateTasks: boolean;
  };
  state: MeetingWorkspaceState;
  health: {
    finishedAt?: string | null;
    attendanceAccepted: number;
    attendanceTotal: number;
    decisionsCount: number;
    actionsTotal: number;
    actionsOpen: number;
    actionsMissingTask: number;
  };
}

export function useMeetingWorkspaceQuery(
  id: string | undefined,
): UseQueryResult<MeetingWorkspaceDto, Error> {
  const { isAuthenticated } = useAuth();

  return useQuery(
    ['meeting-workspace', id],
    async () => {
      const res = await api.get<MeetingWorkspaceDto>(`/meetings/${id}/workspace`);
      return res.data;
    },
    {
      enabled: isAuthenticated && !!id,
      staleTime: 15_000,
    },
  );
}
