import { useNavigate } from 'react-router-dom';
import type { ColumnConfig } from '../../stores/columnStore';
import type { TaskFlag } from '../../types/task';
import { formatDueDateDisplay } from '../../utils/taskSummary';

const cn = (...classes: Array<string | false | null | undefined>) =>
  classes.filter(Boolean).join(' ');

interface Task {
  id: string;
  title: string;
  status: string;
  approvalStatus?: string;
  approvalType?: string;
  flag?: string;
  startDate?: string;
  dueDate?: string;
  dueDateUrgency?: 'overdue' | 'today' | 'tomorrow' | 'upcoming' | 'none';
  dueDateLabel?: string;
  recurrenceType?: string | null;
  recurrenceRule?: string | null;
  parentTaskId?: string | null;
  reminderType?: string | null;
  reminderFrequency?: number;
  nextReminderDate?: string | null;
  reminderAcknowledgedAt?: string | null;
  lastReminderSentAt?: string | null;
  updatedAt: string;
  assignee?: {
    id: string;
    name: string;
    email: string;
    departmentId?: string | null;
    department?: { id: string; name: string } | null;
  };
  creator?: {
    id: string;
    name: string;
    email: string;
  };
  actualStartDate?: string | null;
  actualSubmissionDate?: string | null;
  project?: {
    id: string;
    name: string;
    color?: string;
  };
  latestComment?: {
    id: string;
    content: string;
    createdAt: string;
    user: {
      id: string;
      name: string;
      email: string;
    };
  } | null;
  _count?: {
    subtasks?: number;
  };
  subtasks?: Array<{
    id: string;
    title: string;
    description?: string;
    status: string;
    startDate?: string | null;
    dueDate?: string | null;
    completedAt?: string | null;
    priority?: string | null;
    estimatedHours?: number | null;
    orderIndex?: number;
    updatedAt: string;
    createdAt: string;
    assignee?: { 
      id: string; 
      name: string; 
      email: string;
      departmentId?: string | null;
      department?: { id: string; name: string } | null;
    } | null;
    createdBy?: {
      id: string;
      name: string;
      email: string;
    };
    comments?: Array<{
      id: string;
      content: string;
      createdAt: string;
      user: { id: string; name: string; email: string };
    }>;
    _count?: {
      comments?: number;
    };
  }>;
}

interface TaskRowProps {
  task: Task;
  columns: ColumnConfig[];
  isExpanded?: boolean;
  onToggleExpand?: () => void;
  isSubtask?: boolean;
}

const STATUS_STYLES: Record<string, string> = {
  open: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
  in_progress: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400',
  pending_review: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400',
  pending_approval: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400',
  completed: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
  overdue: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
  rejected: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
};

const FLAG_ICONS: Record<TaskFlag, string> = {
  NONE: '○',
  HIGH: '⚑',
  BLOCKED: '⛔',
  CLIENT_WAIT: '⏳',
  INTERNAL_WAIT: '🕒',
};

const FLAG_COLORS: Record<TaskFlag, string> = {
  NONE: 'text-slate-400',
  HIGH: 'text-red-600',
  BLOCKED: 'text-red-700',
  CLIENT_WAIT: 'text-orange-600',
  INTERNAL_WAIT: 'text-yellow-600',
};

const formatDate = (dateString?: string) => {
  if (!dateString) return '—';
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return '—';
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(date);
  } catch {
    return '—';
  }
};

const formatRelativeTime = (dateString: string) => {
  if (!dateString) return '—';
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return '—';
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return formatDate(dateString);
  } catch {
    return '—';
  }
};

const TaskRow = ({ task, columns, isExpanded, onToggleExpand, isSubtask }: TaskRowProps) => {
  const navigate = useNavigate();
  const hasSubtasks = task._count?.subtasks && task._count.subtasks > 0;

  const handleClick = () => {
    if (isSubtask) {
      navigate(`/subtasks/${task.id}`);
    } else {
      navigate(`/tasks/${task.id}`);
    }
  };

  const renderCell = (columnKey: string) => {
    switch (columnKey) {
      case 'title': {
        const isRecurring = task.recurrenceType && task.recurrenceType !== 'none';
        const isChildTask = task.parentTaskId !== null && task.parentTaskId !== undefined;
        
        // Check if reminder is pending acknowledgment
        // A reminder is pending if it was sent (lastReminderSentAt exists) but not acknowledged
        const hasPendingReminder = task.reminderType && 
          task.reminderType !== 'none' && 
          task.lastReminderSentAt && // Check if reminder was sent
          !task.reminderAcknowledgedAt; // Check if not yet acknowledged
        
        return (
          <div className="flex items-center gap-2">
            {/* Expand/Collapse Button for subtasks */}
            {!isSubtask && hasSubtasks ? (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleExpand?.();
                }}
                className="flex-shrink-0 p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-colors"
                title={isExpanded ? 'Collapse subtasks' : 'Expand subtasks'}
              >
                <svg
                  className={cn(
                    'w-4 h-4 text-slate-600 dark:text-slate-400 transition-transform',
                    isExpanded && 'rotate-90'
                  )}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            ) : (
              !isSubtask && <div className="w-6 flex-shrink-0" /> // Spacer for alignment
            )}
            
            {/* Tree line indicator for subtasks */}
            {isSubtask && (
              <div className="flex items-center pl-2">
                <div className="w-5 h-0.5 bg-slate-300 dark:bg-slate-700 rounded-r" />
                <svg className="w-4 h-4 text-indigo-500 dark:text-indigo-400 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                </svg>
              </div>
            )}
            
            {/* Recurring task icons (existing) */}
            {!isSubtask && isRecurring && !isChildTask && (
              <span
                className="inline-flex items-center justify-center rounded-full bg-cyan-100 dark:bg-cyan-900/30 px-1.5 py-0.5 flex-shrink-0"
                title={`Parent recurring task (${task.recurrenceType})`}
              >
                <span className="text-xs font-semibold text-cyan-600 dark:text-cyan-400">P</span>
              </span>
            )}
            {!isSubtask && isChildTask && (
              <span
                className="inline-flex items-center justify-center rounded-full bg-cyan-100 dark:bg-cyan-900/30 p-1 flex-shrink-0"
                title="Recurring task instance"
              >
                <svg
                  className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                  />
                </svg>
              </span>
            )}
            
            {/* Bell icon for pending reminder */}
            {!isSubtask && hasPendingReminder && (
              <span
                className="inline-flex items-center justify-center rounded-full bg-amber-100 dark:bg-amber-900/30 px-1.5 py-0.5 flex-shrink-0"
                title="Reminder pending acknowledgment"
              >
                <svg
                  className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                  />
                </svg>
              </span>
            )}
            
            <span className="truncate font-medium text-slate-900 dark:text-slate-100">
              {task.title}
              {!isSubtask && isChildTask && task.startDate && (
                <span className="ml-1.5 text-xs text-slate-500 dark:text-slate-400 font-normal">
                  ({formatDate(task.startDate)})
                </span>
              )}
            </span>
            
            {/* Subtask count badge */}
            {!isSubtask && hasSubtasks && (
              <span className="flex-shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400">
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
                {task._count?.subtasks}
              </span>
            )}

            {!isSubtask && (task._count?.comments ?? 0) > 0 && (
              <span
                className="flex-shrink-0 inline-flex items-center gap-0.5 text-xs text-slate-400 dark:text-slate-500"
                title={`${task._count?.comments} comment(s)`}
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
                {task._count?.comments}
              </span>
            )}

            {!isSubtask && (task._count as { attachments?: number })?.attachments > 0 && (
              <span
                className="flex-shrink-0 inline-flex items-center gap-0.5 text-xs text-slate-400 dark:text-slate-500"
                title={`${(task._count as { attachments?: number }).attachments} attachment(s)`}
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                </svg>
                {(task._count as { attachments?: number }).attachments}
              </span>
            )}
          </div>
        );
      }

      case 'status':
        const statusLabel = task.status === 'approved' ? 'completed' : task.status;
        const displayLabel = statusLabel === 'completed' ? 'Completed' : statusLabel.replace(/_/g, ' ');
        return (
          <span
            className={`inline-flex rounded-full px-2 py-1 text-xs font-medium ${
              STATUS_STYLES[statusLabel] || 'bg-slate-100 text-slate-800'
            }`}
          >
            {displayLabel}
          </span>
        );

      case 'approvalStatus':
        if (!task.approvalStatus || task.approvalStatus === 'none') {
          return <span className="text-slate-400 text-sm">—</span>;
        }
        
        const approvalColors: Record<string, string> = {
          pending: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400',
          completed: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400',
          rejected: 'bg-rose-100 text-rose-800 dark:bg-rose-900/30 dark:text-rose-400',
          partial: 'bg-sky-100 text-sky-800 dark:bg-sky-900/30 dark:text-sky-400',
        };

        return (
          <span
            className={`inline-flex rounded-full px-2 py-1 text-xs font-medium ${
              approvalColors[task.approvalStatus] || 'bg-slate-100 text-slate-800'
            }`}
          >
            {task.approvalStatus.charAt(0).toUpperCase() + task.approvalStatus.slice(1)}
          </span>
        );

      case 'assignee':
        return (
          <div className="flex items-center gap-2">
            {task.assignee ? (
              <>
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400">
                  {task.assignee.name.charAt(0).toUpperCase()}
                </div>
                <span className="truncate text-sm text-slate-700 dark:text-slate-300">
                  {task.assignee.name}
                </span>
              </>
            ) : (
              <span className="text-slate-400">Unassigned</span>
            )}
          </div>
        );

      case 'assigneeDepartment':
        return (
          <span className="text-sm text-slate-600 dark:text-slate-400">
            {task.assignee?.department?.name || '—'}
          </span>
        );

      case 'flag':
        const flag = (task.flag as TaskFlag) || 'NONE';
        if (!task.flag || flag === 'NONE') {
          return <span className="text-slate-400 text-sm" aria-hidden="true">—</span>;
        }
        return (
          <div className="flex items-center gap-1">
            <span className={`text-lg ${FLAG_COLORS[flag]}`}>
              {FLAG_ICONS[flag]}
            </span>
            <span className="text-xs text-slate-600 dark:text-slate-400">
              {flag.replace(/_/g, ' ')}
            </span>
          </div>
        );

      case 'startDate':
        return (
          <span className="text-sm text-slate-600 dark:text-slate-400">
            {formatDate(task.startDate)}
          </span>
        );

      case 'dueDate': {
        const dueDisplay = formatDueDateDisplay(
          task.dueDate,
          task.dueDateLabel,
          task.dueDateUrgency,
        );
        if (task.dueDateLabel) {
          return (
            <span className={cn('text-sm inline-flex', dueDisplay.className)}>
              {dueDisplay.label}
            </span>
          );
        }
        return (
          <span className="text-sm text-slate-600 dark:text-slate-400">
            {formatDate(task.dueDate)}
          </span>
        );
      }

      case 'project':
        return task.project ? (
          <div className="flex items-center gap-2">
            {task.project.color && (
              <div
                className="h-3 w-3 rounded-full flex-shrink-0"
                style={{ backgroundColor: task.project.color }}
              />
            )}
            <span className="truncate text-sm text-slate-600 dark:text-slate-400">
              {task.project.name}
            </span>
          </div>
        ) : (
          <span className="text-slate-400">—</span>
        );

      case 'latestComment':
        const comment = task.latestComment;
        if (!comment) {
          return <span className="text-sm text-slate-400">—</span>;
        }
        return (
          <div className="flex flex-col gap-1">
            <span className="text-sm text-slate-600 dark:text-slate-300 line-clamp-2">{comment.content}</span>
            <span className="text-xs text-slate-500">
              {comment.user.name} • {(() => {
                try {
                  const date = new Date(comment.createdAt);
                  if (isNaN(date.getTime())) return '—';
                  return date.toLocaleDateString();
                } catch {
                  return '—';
                }
              })()}
            </span>
          </div>
        );

      case 'updatedAt':
        return (
          <span className="text-sm text-slate-600 dark:text-slate-400">
            {formatRelativeTime(task.updatedAt)}
          </span>
        );

      case 'creator':
        return (
          <div className="flex items-center gap-2">
            {task.creator ? (
              <>
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-purple-100 text-xs font-semibold text-purple-700 dark:bg-purple-900/30 dark:text-purple-400">
                  {task.creator.name.charAt(0).toUpperCase()}
                </div>
                <span className="truncate text-sm text-slate-700 dark:text-slate-300">
                  {task.creator.name}
                </span>
              </>
            ) : (
              <span className="text-slate-400 text-sm">—</span>
            )}
          </div>
        );

      case 'actualStartDate':
        const actualStartValue = task.actualStartDate || task.startDate;
        return (
          <span className="text-sm text-slate-600 dark:text-slate-400">
            {formatDate(actualStartValue)}
          </span>
        );

      case 'actualSubmissionDate':
        const actualSubmissionValue = task.actualSubmissionDate || 
          (task.status === 'completed' ? task.updatedAt : null);
        return (
          <span className="text-sm text-slate-600 dark:text-slate-400">
            {formatDate(actualSubmissionValue)}
          </span>
        );

      case 'priority':
        const priority = (task as any).priority;
        if (!priority) {
          return <span className="text-sm text-slate-400">—</span>;
        }
        const priorityColors: Record<string, string> = {
          high: 'bg-rose-100 text-rose-800 dark:bg-rose-900/30 dark:text-rose-400',
          medium: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400',
          low: 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-400',
        };
        return (
          <span className={`inline-flex rounded-full px-2 py-1 text-xs font-medium ${priorityColors[priority] || priorityColors.low}`}>
            {priority.charAt(0).toUpperCase() + priority.slice(1)}
          </span>
        );

      case 'department':
        return (
          <span className="text-sm text-slate-600 dark:text-slate-400">
            {task.assignee?.department?.name || '—'}
          </span>
        );

      default:
        return null;
    }
  };

  // Defensive check: ensure columns is an array
  if (!Array.isArray(columns)) {
    console.warn('[TaskRow] columns is not an array:', columns);
    return null;
  }

  return (
    <div
      onClick={handleClick}
      className={cn(
        "flex items-center border-b cursor-pointer transition-all duration-200",
        isSubtask 
          ? "border-slate-100 dark:border-slate-800/50 bg-slate-50 dark:bg-slate-900/50 px-4 py-2.5 hover:bg-slate-100 dark:hover:bg-slate-800/70"
          : "border-slate-200 dark:border-[#1E2A38] bg-white dark:bg-slate-900/40 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-900/90 hover:border-slate-300 dark:hover:border-cyan-400/70 shadow-none dark:hover:shadow-[0_0_30px_rgba(8,145,178,0.45)]"
      )}
      style={{ width: 'max-content' }}
    >
      {columns.map((column, index) => {
        if (!column || !column.key) {
          console.warn('[TaskRow] Invalid column:', column);
          return null;
        }
        // Use listWidth if available, otherwise fall back to width
        const columnWidth = column.listWidth ?? column.width;
        const isLast = index === columns.length - 1;
        const isProjectColumn = column.key === 'project';
        return (
          <div
            key={column.key}
            style={{ 
              width: columnWidth, 
              minWidth: columnWidth, 
              maxWidth: columnWidth,
              ...(isProjectColumn ? { 
                position: 'sticky', 
                left: 0, 
                zIndex: 10
              } : {})
            }}
            className={cn(
              'px-3 overflow-hidden flex-shrink-0',
              !isLast && 'border-r border-slate-200 dark:border-[#1E2A38]',
              isProjectColumn && 'sticky left-0 z-10 bg-white dark:bg-[#0F1A2A]'
            )}
          >
            {renderCell(column.key)}
          </div>
        );
      })}
    </div>
  );
};

export default TaskRow;

