import type { TaskWorkspaceP0Dto } from '../types/taskWorkspace';
import { taskFlagFromRecord } from './taskFlag';

/** Gate 2B — on by default; set VITE_TASK_WORKSPACE_V2=false to roll back. */
export function isTaskWorkspaceV2Enabled(): boolean {
  return import.meta.env.VITE_TASK_WORKSPACE_V2 !== 'false';
}

/** Scroll window and AppShell main scroll container to top. */
export function scrollAppToTop(): void {
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  const shellScroll = document.querySelector('main .overflow-auto');
  if (shellScroll instanceof HTMLElement) {
    shellScroll.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }
}

/** Adapt P0 workspace DTO to legacy Task shape used by TaskDetailNew. */
export function mapWorkspaceToTask(ws: TaskWorkspaceP0Dto) {
  return {
    id: ws.id,
    title: ws.title,
    status: ws.status,
    approvalStatus: ws.workflow.approvalState ?? undefined,
    approvalType: ws.approvalType,
    priorityFlag: taskFlagFromRecord(ws),
    startDate: ws.startDate,
    dueDate: ws.dueDate,
    parentTaskId: ws.flags.parentTaskId,
    requiresResubmission: ws.requiresResubmission,
    createdAt: ws.updatedAt,
    updatedAt: ws.updatedAt,
    creatorId: ws.creator?.id ?? '',
    creator: ws.creator ?? { id: '', name: 'Unknown', email: '' },
    assignee: ws.assignee,
    project: ws.project,
    folder: ws.folder,
    _count: { subtasks: ws.counts.subtasks },
  };
}
