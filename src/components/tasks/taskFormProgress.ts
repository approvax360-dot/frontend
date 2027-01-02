import { format } from 'date-fns';
import type { TaskFormSnapshot } from './TaskForm';

export type ProgressStatus = 'done' | 'warning' | 'pending' | 'error';

export interface TaskProgressItem {
  key: string;
  label: string;
  status: ProgressStatus;
  hint?: string;
  onClick?: () => void;
}

/**
 * Status rail rows. Each hint carries the value the user entered so the rail
 * doubles as the summary. Gray = untouched, green = the user filled it,
 * amber = optional attention. Red = required and missing after a submit attempt.
 */
export function buildTaskProgressItems(
  snapshot: TaskFormSnapshot | null,
  scrollTo?: (key: string) => void,
): TaskProgressItem[] {
  const click = (key: string) => (scrollTo ? () => scrollTo(key) : undefined);

  if (!snapshot) {
    return [
      { key: 'identity', label: 'Task Identity', status: 'pending', hint: 'Loading…' },
      { key: 'ownership', label: 'Ownership & Schedule', status: 'pending' },
      { key: 'scheduling', label: 'Scheduling Options', status: 'pending', hint: 'Optional' },
      { key: 'approval', label: 'Approval Workflow', status: 'pending' },
      { key: 'execution', label: 'Execution Prep', status: 'pending', hint: 'Optional' },
    ];
  }

  const {
    formData,
    recurrenceType,
    reminderType,
    manualApproversCount,
    checklistCount,
    attachmentCount,
    submitAttempted,
    users,
    projects,
    folders,
  } = snapshot;

  const projectName = projects.find((p) => p.id === formData.projectId)?.name;
  const folderName = folders.find((f) => f.id === formData.folderId)?.name;
  const assigneeName = users.find((u) => u.id === formData.assigneeId)?.name;

  const identityDone = Boolean(formData.title.trim() && formData.projectId);
  const identityHint = identityDone
    ? [projectName, folderName].filter(Boolean).join(' / ')
    : 'Title and project required';

  const ownershipDone = Boolean(formData.assigneeId && formData.dueDate);
  const ownershipHint = ownershipDone
    ? `${assigneeName ?? 'Assigned'} · due ${format(formData.dueDate as Date, 'd MMM yyyy')}`
    : 'Assignee and due date required';

  const schedulingParts = [
    recurrenceType !== 'none' ? `repeats ${recurrenceType}` : null,
    reminderType !== 'none' ? `${reminderType} reminder` : null,
  ].filter(Boolean);

  const sectionStatus = (done: boolean): ProgressStatus => {
    if (done) return 'done';
    if (submitAttempted) return 'error';
    return 'pending';
  };

  // 360° is the org default — counts as complete even without an explicit user choice.
  let approvalStatus: ProgressStatus = 'done';
  let approvalHint = '360° auto-routing';
  if (formData.approvalType === 'specific') {
    const ok = manualApproversCount > 0;
    approvalStatus = ok ? 'done' : submitAttempted ? 'error' : 'pending';
    approvalHint =
      manualApproversCount > 0
        ? `${manualApproversCount} approver${manualApproversCount > 1 ? 's' : ''} in sequence`
        : 'Add at least one approver';
  } else if (formData.approvalType === 'predefined') {
    const ok = Boolean(formData.approvalTemplateId);
    approvalStatus = ok ? 'done' : submitAttempted ? 'error' : 'pending';
    approvalHint = ok ? 'Template selected' : 'Select a template';
  } else if (formData.approvalType === 'none') {
    approvalStatus = 'done';
    approvalHint = 'No approval required';
  }

  const executionDone = checklistCount > 0 || attachmentCount > 0;
  const executionHint = executionDone
    ? [
        checklistCount > 0 ? `${checklistCount} checklist item${checklistCount > 1 ? 's' : ''}` : null,
        attachmentCount > 0 ? `${attachmentCount} file${attachmentCount > 1 ? 's' : ''}` : null,
      ]
        .filter(Boolean)
        .join(' · ')
    : 'Optional';

  return [
    {
      key: 'identity',
      label: 'Task Identity',
      status: sectionStatus(identityDone),
      hint: identityHint,
      onClick: click('identity'),
    },
    {
      key: 'ownership',
      label: 'Ownership & Schedule',
      status: sectionStatus(ownershipDone),
      hint: ownershipHint,
      onClick: click('ownership'),
    },
    {
      key: 'scheduling',
      label: 'Scheduling Options',
      status: schedulingParts.length > 0 ? 'done' : 'pending',
      hint: schedulingParts.length > 0 ? schedulingParts.join(' · ') : 'Optional',
      onClick: click('scheduling'),
    },
    {
      key: 'approval',
      label: 'Approval Workflow',
      status: approvalStatus,
      hint: approvalHint,
      onClick: click('approval'),
    },
    {
      key: 'execution',
      label: 'Execution Prep',
      status: executionDone ? 'done' : 'pending',
      hint: executionHint,
      onClick: click('execution'),
    },
  ];
}
