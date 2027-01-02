import type { TaskSummaryItemDto } from '../types/taskSummary';
import { taskFlagFromRecord } from './taskFlag';

/** Map TaskSummary DTO to legacy row shape consumed by table/list views. */
export function mapTaskSummaryToRow(
  item: TaskSummaryItemDto,
  extras?: { canEdit?: boolean },
): Record<string, unknown> {
  return {
    id: item.id,
    title: item.title,
    status: item.status,
    priority: item.priority,
    approvalType: item.approvalType,
    flag: taskFlagFromRecord(item),
    startDate: item.startDate,
    dueDate: item.dueDate,
    dueDateUrgency: item.dueDateUrgency,
    dueDateLabel: item.dueDateLabel,
    updatedAt: item.updatedAt,
    creatorId: item.creator?.id,
    creator: item.creator,
    assignee: item.assignee,
    project: item.project,
    folder: item.folder,
    requiresResubmission: item.requiresResubmission,
    latestComment: item.latestComment,
    _count: {
      subtasks: item.counts.subtasks,
      comments: item.counts.comments,
      attachments: item.counts.attachments,
      pendingApprovers: item.counts.pendingApprovers,
    },
    canEdit: extras?.canEdit,
    workflow: item.workflow,
  };
}
