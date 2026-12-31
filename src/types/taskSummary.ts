/** Due-date urgency for attention-first listing and color coding. */
export type DueDateUrgency = 'overdue' | 'today' | 'tomorrow' | 'upcoming' | 'none';

/**
 * Workflow context — reserved for ApprovaX workflow model evolution.
 */
export interface TaskSummaryWorkflowContext {
  workflowStage?: string | null;
  currentHolder?: { id: string; name: string } | null;
  awaitingActionFrom?: { id: string; name: string } | null;
  originator?: { id: string; name: string } | null;
  returnPath?: string | null;
  approvalState?: string | null;
}

export interface TaskSummaryItemDto {
  id: string;
  title: string;
  status: string;
  priority: string | null;
  flag: { id: string; name: string; color?: string | null } | null;
  startDate: string | null;
  dueDate: string | null;
  dueDateUrgency: DueDateUrgency;
  dueDateLabel: string;
  updatedAt: string;
  assignee: {
    id: string;
    name: string;
    email: string;
    department?: { id: string; name: string } | null;
  } | null;
  creator: { id: string; name: string; email: string } | null;
  project: { id: string; name: string; color?: string | null } | null;
  folder: { id: string; name: string; color?: string | null } | null;
  approvalType: string;
  requiresResubmission: boolean;
  permissions: {
    canView: boolean;
    canEdit: boolean;
    canDelete: boolean;
  };
  counts: {
    subtasks: number;
    comments: number;
    attachments: number;
    pendingApprovers: number;
  };
  latestComment: {
    id: string;
    content: string;
    createdAt: string;
    user: { id: string; name: string };
  } | null;
  sortKey: string;
  workflow?: TaskSummaryWorkflowContext;
}

export interface TaskSummaryPageDto {
  items: TaskSummaryItemDto[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  nextCursor: string | null;
}

export interface TaskSummaryQueryParams {
  page?: number;
  pageSize?: number;
  projectId?: string | null;
  folderId?: string | null;
  status?: string[];
  assigneeId?: string | string[] | null;
  creatorId?: string | string[] | null;
  departmentId?: string | string[] | null;
  showOverdueOnly?: boolean;
  showParentRecurringOnly?: boolean;
  showChildTasksOnly?: boolean;
  showPendingRemindersOnly?: boolean;
  showNeedsAttentionOnly?: boolean;
  showCompletedThisMonthOnly?: boolean;
  dueDateFrom?: string | null;
  dueDateTo?: string | null;
  search?: string;
  meMode?: boolean;
  order?: 'default' | 'oldest';
}

export interface TaskSummaryQueryResult {
  tasks: TaskSummaryItemDto[];
  pagination?: {
    total: number;
    totalPages: number;
    currentPage: number;
    pageSize: number;
  };
}
