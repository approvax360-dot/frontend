import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { format } from 'date-fns';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnOrderState,
  type ColumnSizingState,
  type SortingState,
} from '@tanstack/react-table';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import { useQuery, useQueryClient } from 'react-query';
import { useColumnStore } from '../../stores/columnStore';
import { useFilterStore } from '../../stores/filterStore';
import { useProjectStore } from '../../stores/projectStore';
import { useAuth } from '../../contexts/AuthContext';
import StickyHorizontalScrollbar from './StickyHorizontalScrollbar';
import { useWorkspaceTasksQuery, useUsersQuery } from '../../hooks/useWorkspaceTasksQuery';
import { isTaskSummaryV2Enabled, formatDueDateDisplay } from '../../utils/taskSummary';
import { mapTaskSummaryToRow } from '../../utils/mapTaskSummaryToRow';
import api from '../../services/api';
import subtaskAPI from '../../services/subtaskApi';
import { confirmDelete } from '../Common/confirmDelete';
import type { TaskFlag } from '../../types/task';
import ModernCalendar from '../shared/ModernCalendar';
import { cn } from '../../lib/cn';
import { isDateOnOrAfter, isDateOnOrBefore } from '../../lib/dates';
import { isTaskOverdueByDueDate } from '../../lib/taskOverdue';
import StatusBadge, { STATUS_LABELS as BADGE_STATUS_LABELS } from '../ui/StatusBadge';

// Helper function to generate page numbers with ellipsis
const getPageNumbers = (currentPage: number, totalPages: number): (number | string)[] => {
  const pages: (number | string)[] = [];
  const maxVisible = 7; // Show max 7 page numbers
  
  if (totalPages <= maxVisible) {
    // Show all pages if total is less than max
    for (let i = 1; i <= totalPages; i++) {
      pages.push(i);
    }
  } else {
    // Always show first page
    pages.push(1);
    
    if (currentPage <= 4) {
      // Near the start: 1, 2, 3, 4, 5, ..., last
      for (let i = 2; i <= 5; i++) {
        pages.push(i);
      }
      pages.push('...');
      pages.push(totalPages);
    } else if (currentPage >= totalPages - 3) {
      // Near the end: 1, ..., n-4, n-3, n-2, n-1, n
      pages.push('...');
      for (let i = totalPages - 4; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      // In the middle: 1, ..., current-1, current, current+1, ..., last
      pages.push('...');
      for (let i = currentPage - 1; i <= currentPage + 1; i++) {
        pages.push(i);
      }
      pages.push('...');
      pages.push(totalPages);
    }
  }
  
  return pages;
};

type TaskRow = {
  id: string;
  title: string;
  description?: string;
  isSubtask?: boolean;
  status: string;
  approvalStatus?: string;
  approvalType?: string;
  flag?: TaskFlag | null;
  startDate?: string | null;
  dueDate?: string | null;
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
  canEdit?: boolean;
  canDelete?: boolean;
  creatorId?: string;
  creator?: { 
    id: string; 
    name: string; 
    email: string;
  } | null;
  actualStartDate?: string | null;
  actualSubmissionDate?: string | null;
  assignee?: { 
    id: string; 
    name: string; 
    email: string;
    departmentId?: string | null;
    department?: { id: string; name: string } | null;
  } | null;
  project?: { id: string; name: string; color?: string } | null;
  latestComment?: { id: string; content: string; createdAt: string; user: { id: string; name: string; email: string } } | null;
  _count?: {
    subtasks?: number;
    comments?: number;
    attachments?: number;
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
};

type UserOption = { id: string; name: string; email: string };

const columnHelper = createColumnHelper<TaskRow>();

const STATUS_LABELS: Record<string, string> = {
  ...BADGE_STATUS_LABELS,
  pending_review: 'Pending Review',
};

const FLAG_LABELS: Record<TaskFlag, string> = {
  NONE: 'None',
  HIGH: 'High Priority',
  BLOCKED: 'Blocked',
  CLIENT_WAIT: 'Client Wait',
  INTERNAL_WAIT: 'Internal Wait',
};

const SpinnerMini = ({ className = '' }: { className?: string }) => (
  <span
    className={cn(
      'inline-block h-4 w-4 animate-spin rounded-full border-2 border-primary/60 border-t-transparent',
      className
    )}
  />
);

const CheckMini = ({ className = '' }: { className?: string }) => (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={cn('h-4 w-4 text-emerald-400', className)}
  >
    <path d="M16.2 5.6 8.8 13l-3-3" />
  </svg>
);

const ChevronDownMini = ({ className = '' }: { className?: string }) => (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={cn('h-4 w-4', className)}
  >
    <path d="M5 7.5 10 12 15 7.5" />
  </svg>
);

const CalendarIcon = ({ className = '' }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={cn('h-4 w-4', className)}
  >
    <rect x="3" y="4.5" width="18" height="16" rx="2" />
    <path d="M16 2v4.5M8 2v4.5M3 10.5h18" />
  </svg>
);

const EditIcon = ({ className = '' }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={cn('h-4 w-4', className)}
  >
    <path d="M12 20h9" />
    <path d="m16.5 3.5 4 4L7 21H3v-4z" />
  </svg>
);

const ViewIcon = ({ className = '' }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={cn('h-4 w-4', className)}
  >
    <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

const DeleteIcon = ({ className = '' }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={cn('h-4 w-4', className)}
  >
    <path d="M3 6h18" />
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
    <path d="M10 11v6M14 11v6" />
    <path d="M9 6V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2" />
  </svg>
);

const useIsMobile = () => {
  // Sync init — first paint after reload must use mobile cards, not desktop table (0 height).
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 900 : false,
  );
  useEffect(() => {
    const calc = () => setIsMobile(window.innerWidth <= 900);
    calc();
    window.addEventListener('resize', calc);
    return () => window.removeEventListener('resize', calc);
  }, []);
  return isMobile;
};

const formatDate = (value?: string | null) => {
  if (!value) return '';
  try {
    // Handle date-only strings (YYYY-MM-DD) and ISO strings
    let date: Date;
    if (value.includes('T')) {
      date = new Date(value);
    } else {
      // Date-only string, create at local midnight to avoid timezone issues
      date = new Date(value + 'T00:00:00');
    }
    if (isNaN(date.getTime())) return '';
    return date.toLocaleDateString();
  } catch {
    return '';
  }
};

type TitleCellProps = {
  task: TaskRow;
  canEdit: boolean;
  busy: boolean;
  justSaved: boolean;
  onSave: (value: string) => void;
  selected?: boolean;
  onToggleSelect?: () => void;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
};

const TitleCell = ({ task, canEdit, busy, justSaved, onSave, selected, onToggleSelect, isExpanded, onToggleExpand }: TitleCellProps) => {
  const [value, setValue] = useState(task.title);
  const [isFocused, setIsFocused] = useState(false);
  const isCompleted = task.status === 'completed';
  const hasSubtasks = task._count?.subtasks && task._count.subtasks > 0;

  useEffect(() => {
    // Only sync when not focused to prevent interrupting user typing
    if (!isFocused) {
    setValue(task.title);
    }
  }, [task.title, task.status, isFocused, isCompleted, task.id]);

  const handleCommit = () => {
    if (!canEdit) return;
    const trimmed = value.trim();
    if (trimmed && trimmed !== task.title) {
      onSave(trimmed);
    } else {
      setValue(task.title);
    }
    setIsFocused(false);
  };

  const isRecurring = task.recurrenceType && task.recurrenceType !== 'none';
  const isChildTask = task.parentTaskId !== null && task.parentTaskId !== undefined;

  // Check if reminder is pending acknowledgment
  // A reminder is pending if it was sent (lastReminderSentAt exists) but not acknowledged
  const hasPendingReminder = task.reminderType && 
    task.reminderType !== 'none' && 
    task.lastReminderSentAt && // Check if reminder was sent
    !task.reminderAcknowledgedAt; // Check if not yet acknowledged

  const commentCount = task._count?.comments ?? 0;
  const attachmentCount = task._count?.attachments ?? 0;
  const hasMetadata = !!hasSubtasks || commentCount > 0 || attachmentCount > 0;

  return (
    <div className="flex min-w-0 items-center gap-1.5">
      {/* Expand/Collapse Button for subtasks */}
      {hasSubtasks ? (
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
              'w-4 h-4 text-slate-500 dark:text-slate-400 transition-transform',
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
        <div className="w-6 flex-shrink-0" />
      )}
      
      {onToggleSelect && (
        <input
          type="checkbox"
          checked={!!selected}
          onChange={onToggleSelect}
          aria-label={`Select ${task.title}`}
          title="Select"
          className="h-4 w-4 flex-shrink-0 cursor-pointer rounded border-slate-300 text-purple-600 focus:ring-2 focus:ring-purple-500 dark:border-slate-600 dark:bg-slate-700"
        />
      )}
      {/* Recurring task icons (existing) */}
      {isRecurring && !isChildTask && (
        <span
          className="inline-flex items-center justify-center rounded-full bg-primary-muted px-1.5 py-0.5 flex-shrink-0"
          title={`Parent recurring task (${task.recurrenceType})`}
        >
          <span className="text-caption font-medium text-primary">P</span>
        </span>
      )}
      {isChildTask && (
        <span
          className="inline-flex items-center justify-center rounded-full bg-primary-muted p-1 flex-shrink-0"
          title="Recurring task instance"
        >
          <svg
            className="h-3.5 w-3.5 text-primary"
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
      {hasPendingReminder && (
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

      <input
        value={value}
        onChange={(event) => setValue(event.target.value)}
        onFocus={() => setIsFocused(true)}
        onBlur={handleCommit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.currentTarget.blur();
          }
          if (event.key === 'Escape') {
            setValue(task.title);
            event.currentTarget.blur();
          }
        }}
        disabled={!canEdit || busy}
        title={task.title}
        className={cn(
          'min-w-0 flex-1 rounded-md border border-transparent bg-transparent text-title text-ink-primary focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary/30',
          !isFocused && 'truncate',
          (!canEdit || busy) && 'cursor-not-allowed opacity-70',
          isCompleted && 'line-through text-slate-500 dark:text-slate-400'
        )}
        placeholder="Task title"
      />
      {busy && <SpinnerMini />}
      {!busy && justSaved && <CheckMini />}
      
      {isChildTask && task.startDate && (
        <span className="flex-shrink-0 text-secondary text-ink-secondary font-normal">
          ({(() => {
            try {
              const date = new Date(task.startDate);
              if (isNaN(date.getTime())) return '';
              return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
            } catch {
              return '';
            }
          })()})
        </span>
      )}

      {/* Metadata — own group, never compresses the title */}
      {hasMetadata && (
        <div className="flex flex-shrink-0 items-center gap-3 pl-2 text-secondary text-ink-caption">
          {hasSubtasks && (
            <span className="inline-flex items-center gap-1" title={`${task._count?.subtasks} subtask(s)`}>
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
              {task._count?.subtasks}
            </span>
          )}
          {commentCount > 0 && (
            <span className="inline-flex items-center gap-1" title={`${commentCount} comment(s)`}>
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
              {commentCount}
            </span>
          )}
          {attachmentCount > 0 && (
            <span className="inline-flex items-center gap-1" title={`${attachmentCount} attachment(s)`}>
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
              </svg>
              {attachmentCount}
            </span>
          )}
        </div>
      )}
    </div>
  );
};

type StatusCellProps = {
  task: TaskRow;
  busy: boolean;
  justSaved: boolean;
};

const StatusCell = ({ task, busy, justSaved }: StatusCellProps) => {
  const statusLabel = task.status === 'approved' ? 'completed' : task.status;
  const displayLabel =
    statusLabel === 'completed' ? 'Completed' : statusLabel.replace(/_/g, ' ');

  return (
    <div className="flex items-center gap-2">
      <StatusBadge status={statusLabel} label={displayLabel} />
      {busy && <SpinnerMini />}
      {!busy && justSaved && <CheckMini />}
    </div>
  );
};

type AssigneeCellProps = {
  task: TaskRow;
  canEdit: boolean;
  busy: boolean;
  justSaved: boolean;
  users: UserOption[];
  onChange: (value: string | null) => void;
};

const AssigneeCell = ({
  task,
  canEdit,
  busy,
  justSaved,
  users,
  onChange,
}: AssigneeCellProps) => (
  <div className="flex items-center gap-2">
    <select
      value={task.assignee?.id ?? ''}
      onChange={(event) => onChange(event.target.value || null)}
      disabled={!canEdit || busy}
      className={cn(
        'w-full rounded-lg border border-transparent bg-white dark:bg-slate-800/60 px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 transition hover:bg-slate-50 dark:hover:bg-slate-800 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary/30',
        (!canEdit || busy) && 'cursor-not-allowed opacity-60'
      )}
    >
      <option value="">Unassigned</option>
      {users.map((option) => (
        <option key={option.id} value={option.id}>
          {option.name}
        </option>
      ))}
    </select>
    {busy && <SpinnerMini />}
    {!busy && justSaved && <CheckMini />}
  </div>
);

type FlagCellProps = {
  task: TaskRow;
  canEdit: boolean;
  busy: boolean;
  justSaved: boolean;
  onChange: (value: TaskFlag) => void;
};

const FlagCell = ({ task, canEdit, busy, justSaved, onChange }: FlagCellProps) => {
  const value = (task.flag ?? 'NONE') as TaskFlag;
  return (
    <div className="flex items-center gap-2">
      <select
        value={value}
        onChange={(event) => onChange(event.target.value as TaskFlag)}
        disabled={!canEdit || busy}
        className={cn(
          'rounded-lg border border-transparent bg-white dark:bg-slate-800/60 px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 transition focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary/30',
          (!canEdit || busy) && 'cursor-not-allowed opacity-60'
        )}
      >
        {Object.entries(FLAG_LABELS).map(([flagKey, label]) => (
          <option key={flagKey} value={flagKey}>
            {label}
          </option>
        ))}
      </select>
      {busy && <SpinnerMini />}
      {!busy && justSaved && <CheckMini />}
    </div>
  );
};

type DueDateCellProps = {
  task: TaskRow;
  canEdit: boolean;
  busy: boolean;
  justSaved: boolean;
  onChange: (value: string | null) => void;
};

// Helper — delegates to shared overdue rules (excludes pending approval, etc.)
const isTaskOverdue = (task: TaskRow): boolean =>
  isTaskOverdueByDueDate(task.dueDate, task.status);

const DueDateCell = ({ task, canEdit, busy, justSaved, onChange }: DueDateCellProps) => {
  const { user } = useAuth();
  const dateValue = task.dueDate ? (() => {
    try {
      const date = new Date(task.dueDate);
      return isNaN(date.getTime()) ? null : date;
    } catch {
      return null;
    }
  })() : null;
  
  const overdue = isTaskOverdue(task);
  const isCreator = task.creatorId === user?.id;
  const canEditDueDate = canEdit && isCreator;
  const dueDisplay = formatDueDateDisplay(task.dueDate, task.dueDateLabel, task.dueDateUrgency);
  
  return (
    <div className="flex flex-col gap-1">
      {task.dueDateLabel && (
        <span className={cn('inline-flex w-fit text-xs', dueDisplay.className)}>
          {dueDisplay.label}
        </span>
      )}
      <div className="flex items-center gap-2">
      <div className={cn('flex-1', (!canEditDueDate || busy) && 'pointer-events-none opacity-60')}>
        <ModernCalendar
          id={`dueDate-${task.id}`}
          name={`dueDate-${task.id}`}
          value={dateValue}
          onChange={(date) => {
            // Check if user is creator
            if (!isCreator) {
              alert('Only the task creator can change the due date. Please use "Request to change due date" option.');
              return;
            }
            // Convert to date-only string (YYYY-MM-DD) to avoid timezone issues
            if (date) {
              const year = date.getFullYear();
              const month = String(date.getMonth() + 1).padStart(2, '0');
              const day = String(date.getDate()).padStart(2, '0');
              onChange(`${year}-${month}-${day}`);
            } else {
              onChange(null);
            }
          }}
          placeholder="Due date"
          excludeWeekends={true}
          excludeHolidays={true}
        />
      </div>
      {overdue && !task.dueDateLabel && dateValue && (
        <span className="text-xs font-bold text-red-600 dark:text-red-400">
          {format(dateValue, 'MMM d, yyyy')}
        </span>
      )}
      {busy && <SpinnerMini />}
      {!busy && justSaved && <CheckMini />}
      </div>
    </div>
  );
};

type StartDateCellProps = {
  task: TaskRow;
  canEdit: boolean;
  busy: boolean;
  justSaved: boolean;
  onChange: (value: string | null) => void;
};

const StartDateCell = ({ task, canEdit, busy, justSaved, onChange }: StartDateCellProps) => {
  const dateValue = task.startDate ? (() => {
    try {
      const date = new Date(task.startDate);
      return isNaN(date.getTime()) ? null : date;
    } catch {
      return null;
    }
  })() : null;
  return (
    <div className="flex items-center gap-2">
      <div className={cn('flex-1', (!canEdit || busy) && 'pointer-events-none opacity-60')}>
        <ModernCalendar
          id={`startDate-${task.id}`}
          name={`startDate-${task.id}`}
          value={dateValue}
          onChange={(date) => {
            // Convert to date-only string (YYYY-MM-DD) to avoid timezone issues
            if (date) {
              const year = date.getFullYear();
              const month = String(date.getMonth() + 1).padStart(2, '0');
              const day = String(date.getDate()).padStart(2, '0');
              onChange(`${year}-${month}-${day}`);
            } else {
              onChange(null);
            }
          }}
          placeholder="Start date"
          excludeWeekends={true}
          excludeHolidays={true}
        />
      </div>
      {busy && <SpinnerMini />}
      {!busy && justSaved && <CheckMini />}
    </div>
  );
};

const TasksTableView = () => {
  const { enqueueSnackbar } = useSnackbar();
  const navigate = useNavigate();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isMobile = useIsMobile();
  
  // Column resize sensitivity multiplier (higher = more sensitive)
  const COLUMN_RESIZE_SENSITIVITY = 2.5;

  const [toolbarVisible, setToolbarVisible] = useState(true);
  const [savingMap, setSavingMap] = useState<Record<string, string | null>>({});
  const [lastSavedField, setLastSavedField] = useState<Record<string, string | null>>({});
  const currentPage = useFilterStore((s) => s.currentPage);
  const setCurrentPage = useFilterStore((s) => s.setCurrentPage);
  const [pageSize] = useState(50); // Load 50 tasks at a time for better initial experience
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [subtasksByTaskId, setSubtasksByTaskId] = useState<Record<string, TaskRow['subtasks']>>({});
  const [subtasksLoadingIds, setSubtasksLoadingIds] = useState<Set<string>>(new Set());
  const taskSummaryV2 = isTaskSummaryV2Enabled();
  const meMode = useFilterStore((s) => s.meMode);
  const toggleMeModeStore = useFilterStore((s) => s.toggleMeMode);
  const lastScrollY = useRef(0);

  const loadSubtasksForTask = useCallback(async (taskId: string) => {
    if (subtasksByTaskId[taskId] || subtasksLoadingIds.has(taskId)) return;
    setSubtasksLoadingIds((prev) => new Set(prev).add(taskId));
    try {
      const response = await subtaskAPI.getByParent(taskId);
      setSubtasksByTaskId((prev) => ({
        ...prev,
        [taskId]: response.data || [],
      }));
    } catch (err) {
      console.error('[TasksTableView] Failed to load subtasks:', err);
    } finally {
      setSubtasksLoadingIds((prev) => {
        const next = new Set(prev);
        next.delete(taskId);
        return next;
      });
    }
  }, [subtasksByTaskId, subtasksLoadingIds]);

  const toggleRowExpansion = useCallback((taskId: string) => {
    setExpandedRows((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(taskId)) {
        newSet.delete(taskId);
      } else {
        newSet.add(taskId);
        if (taskSummaryV2) {
          void loadSubtasksForTask(taskId);
        }
      }
      return newSet;
    });
  }, [loadSubtasksForTask, taskSummaryV2]);

  const {
    columns: storedColumns,
    setTableColumnWidth,
    reorderColumns,
  } = useColumnStore();

  const filterStore = useFilterStore();
  const { selectedProjectId, selectedFolderId } = useProjectStore();

  // Build query parameters
  const statusFilter = useMemo(() => {
    return filterStore.selectedStatuses.filter(s => s !== 'overdue');
  }, [filterStore.selectedStatuses]);

  const debouncedSearch = useDebouncedValue(filterStore.searchQuery || '');

  // Use React Query for tasks
  const {
    data: tasksData,
    isLoading: loading,
    isFetching: loadingMore,
    error: tasksError,
  } = useWorkspaceTasksQuery(
    {
      page: currentPage,
      pageSize,
      projectId: selectedProjectId && selectedProjectId !== 'all' ? selectedProjectId : null,
      folderId: selectedFolderId || null,
      status: statusFilter.length > 0 ? statusFilter : undefined,
      assigneeId: filterStore.selectedAssignees.length > 0 ? filterStore.selectedAssignees : null,
      creatorId: filterStore.selectedCreators.length > 0 ? filterStore.selectedCreators : null,
      departmentId: filterStore.selectedDepartments.length > 0 ? filterStore.selectedDepartments : null,
      showOverdueOnly: filterStore.showOverdueOnly,
      showParentRecurringOnly: filterStore.showParentRecurringOnly,
      showChildTasksOnly: filterStore.showChildTasksOnly,
      showPendingRemindersOnly: filterStore.showPendingRemindersOnly,
      showNeedsAttentionOnly: filterStore.showNeedsAttentionOnly,
      showCompletedThisMonthOnly: filterStore.showCompletedThisMonthOnly,
      dueDateFrom: filterStore.dueDateFrom,
      dueDateTo: filterStore.dueDateTo,
      search: debouncedSearch.trim().length > 0 ? debouncedSearch.trim() : undefined,
      meMode: meMode,
    },
    {
      staleTime: 30 * 1000, // 30 seconds
      cacheTime: 5 * 60 * 1000, // 5 minutes
    }
  );

  // Use React Query for users (cached longer)
  const {
    data: usersData = [],
    isLoading: usersLoading,
  } = useUsersQuery({
    staleTime: 5 * 60 * 1000, // 5 minutes
    cacheTime: 10 * 60 * 1000, // 10 minutes
  });

  const { data: mySubtasks = [] } = useQuery(
    ['my-subtasks', user?.id],
    async () => {
      if (!user?.id) return [];
      const response = await subtaskAPI.getMy();
      return response.data || [];
    },
    {
      enabled: !!user?.id,
      staleTime: 30 * 1000,
      cacheTime: 5 * 60 * 1000,
    }
  );

  // Transform users to UserOption format
  const users = useMemo(() => {
    return usersData.map((u: any) => ({
      id: u.id,
      name: u.name || u.email || 'Unknown',
      email: u.email || '',
    }));
  }, [usersData]);

  // Extract tasks and pagination from query result
  const rawTasks = useMemo(() => tasksData?.tasks || [], [tasksData?.tasks]);
  const pagination = tasksData?.pagination;
  const totalTasks = pagination?.total || 0;
  const totalPages = pagination?.totalPages || Math.ceil(totalTasks / pageSize);
  const hasMore = currentPage < totalPages;

  // Transform tasks to TaskRow format
  const tasks = useMemo(() => {
    return rawTasks.map((task: any) => {
      if (taskSummaryV2) {
        const row = mapTaskSummaryToRow(task, {
          canEdit: task.permissions?.canEdit ?? false,
        });
        return { ...row, canDelete: task.permissions?.canDelete ?? false } as TaskRow;
      }

      // Legacy GET /tasks shape
      let flagValue: TaskFlag | null = null;
      if (task.flag) {
        if (typeof task.flag === 'object' && task.flag.name) {
          const flagName = task.flag.name;
          const flagKey = Object.keys(FLAG_LABELS).find(
            (key) => FLAG_LABELS[key as TaskFlag].toLowerCase() === flagName.toLowerCase()
          ) as TaskFlag | undefined;
          flagValue = flagKey || (flagName as TaskFlag);
        } else if (typeof task.flag === 'string') {
          flagValue = task.flag as TaskFlag;
        }
      }

      return {
        ...task,
        flag: flagValue,
        canEdit:
          task.permissions?.canEdit ??
          (user?.role === 'admin' || (task.assignee && task.assignee.id === user?.id)),
        canDelete: task.permissions?.canDelete ?? (user?.role === 'admin'),
      };
    });
  }, [rawTasks, user, taskSummaryV2]);

  const subtaskRows = useMemo(() => {
    return (mySubtasks || []).map((subtask: any) => ({
      id: subtask.id,
      title: subtask.title,
      description: subtask.description,
      status: subtask.status,
      approvalStatus: undefined,
      approvalType: undefined,
      flag: null,
      startDate: subtask.startDate ?? null,
      dueDate: subtask.dueDate ?? null,
      recurrenceType: null,
      recurrenceRule: null,
      parentTaskId: subtask.parentTaskId ?? null,
      reminderType: null,
      reminderFrequency: undefined,
      nextReminderDate: null,
      reminderAcknowledgedAt: null,
      lastReminderSentAt: null,
      updatedAt: subtask.updatedAt,
      assignee: subtask.assignee ?? null,
      project: subtask.parentTask?.project ?? null,
      latestComment: subtask.comments?.[0] ?? null,
      _count: subtask._count,
      isSubtask: true,
      canEdit: false,
    }));
  }, [mySubtasks]);

  // "My subtasks" are fetched unconditionally (independent of the active focus
  // preset/filters) so they can be nested under their parent task in the default,
  // unfiltered view. When any filter or focus preset is active, injecting these
  // unrelated rows would silently break the "N of N" count the user is relying on,
  // so we only merge them into the unfiltered view.
  const hasActiveFilterOrPreset =
    filterStore.focusPreset !== 'none' ||
    filterStore.selectedStatuses.length > 0 ||
    filterStore.selectedAssignees.length > 0 ||
    filterStore.selectedCreators.length > 0 ||
    filterStore.selectedFlags.length > 0 ||
    filterStore.selectedDepartments.length > 0 ||
    filterStore.showOverdueOnly ||
    filterStore.showParentRecurringOnly ||
    filterStore.showChildTasksOnly ||
    filterStore.showPendingRemindersOnly ||
    filterStore.showNeedsAttentionOnly ||
    filterStore.showCompletedThisMonthOnly ||
    Boolean(filterStore.startDateFrom) ||
    Boolean(filterStore.startDateTo) ||
    Boolean(filterStore.dueDateFrom) ||
    Boolean(filterStore.dueDateTo) ||
    Boolean(filterStore.searchQuery && filterStore.searchQuery.trim().length > 0);

  const combinedTasks = useMemo(() => {
    if (subtaskRows.length === 0 || hasActiveFilterOrPreset) return tasks;

    const taskIds = new Set(tasks.map((task) => task.id));
    const subtasksByParent = new Map<string, TaskRow[]>();
    const orphanSubtasks: TaskRow[] = [];

    subtaskRows.forEach((subtask) => {
      const parentId = subtask.parentTaskId;
      if (parentId && taskIds.has(parentId)) {
        const list = subtasksByParent.get(parentId) || [];
        list.push(subtask);
        subtasksByParent.set(parentId, list);
      } else {
        orphanSubtasks.push(subtask);
      }
    });

    const merged: TaskRow[] = [];
    tasks.forEach((task) => {
      merged.push(task);
      const childSubtasks = subtasksByParent.get(task.id);
      if (childSubtasks && childSubtasks.length > 0) {
        merged.push(...childSubtasks);
      }
    });

    if (orphanSubtasks.length > 0) {
      merged.push(...orphanSubtasks);
    }

    return merged;
  }, [tasks, subtaskRows, hasActiveFilterOrPreset]);


  // Toolbar auto-hide/show on scroll
  useEffect(() => {
    const container = tableContainerRef.current;
    if (!container) return;
    
    let ticking = false;
    
    const handleToolbarScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          const currentScrollY = container.scrollTop;
          if (currentScrollY > lastScrollY.current && currentScrollY > 100) {
            // Scrolling down - hide toolbar
            setToolbarVisible(false);
          } else if (currentScrollY < lastScrollY.current) {
            // Scrolling up - show toolbar
            setToolbarVisible(true);
          }
          lastScrollY.current = currentScrollY;
          ticking = false;
        });
        ticking = true;
      }
    };
    
    container.addEventListener('scroll', handleToolbarScroll, { passive: true });
    return () => container.removeEventListener('scroll', handleToolbarScroll);
  }, []);

  // Infinite scroll removed - using pagination UI only

  // Manual refresh function (for refresh button)
  const refreshTasks = useCallback(() => {
    queryClient.invalidateQueries(['tasks']);
    queryClient.invalidateQueries(['task-summary']);
    queryClient.invalidateQueries(['workspace-focus']);
    queryClient.invalidateQueries(['users']);
  }, [queryClient]);

  // Toggle Me Mode
  const toggleMeMode = useCallback(() => {
    toggleMeModeStore();
  }, [toggleMeModeStore]);

  // Reset to page 1 when filters or project/folder selection changes
  // Skip the initial mount so persisted page is preserved when navigating back
  const isInitialMountTable = useRef(true);
  useEffect(() => {
    if (isInitialMountTable.current) {
      isInitialMountTable.current = false;
      return;
    }
    setCurrentPage(1);
    // React Query will automatically refetch when query key changes
  }, [selectedProjectId, selectedFolderId, filterStore.selectedStatuses, filterStore.selectedAssignees, filterStore.selectedCreators, filterStore.searchQuery, filterStore.selectedFlags, filterStore.startDateFrom, filterStore.startDateTo, filterStore.dueDateFrom, filterStore.dueDateTo, filterStore.focusPreset, meMode]);

  const visibleColumnOrder = useMemo(() => {
    return storedColumns
      .filter((col) => col.visible)
      .sort((a, b) => a.order - b.order)
      .map((col) => col.key);
  }, [storedColumns]);

  const columnSizingState = useMemo(() => {
    return storedColumns.reduce<ColumnSizingState>((acc, column) => {
      // Use tableWidth if available, otherwise fall back to width
      acc[column.key] = column.tableWidth ?? column.width;
      return acc;
    }, {});
  }, [storedColumns]);

  const columnVisibilityState = useMemo(() => {
    return storedColumns.reduce<Record<string, boolean>>((acc, column) => {
      acc[column.key] = column.visible;
      return acc;
    }, {});
  }, [storedColumns]);

  const [columnOrder, setColumnOrder] = useState<ColumnOrderState>(visibleColumnOrder);
  const [columnSizing, setColumnSizing] = useState<ColumnSizingState>(columnSizingState);
  const [sorting, setSorting] = useState<SortingState>([]);

  useEffect(() => {
    setColumnOrder(visibleColumnOrder);
  }, [visibleColumnOrder]);

  // Track if we're updating from store to prevent circular updates
  const isUpdatingFromStoreRef = useRef(false);
  const prevColumnSizingRef = useRef<ColumnSizingState>(columnSizingState);

  // Update columnSizing from store, but only if values actually changed
  useEffect(() => {
    // Check if values actually changed
    const hasChanged = Object.keys(columnSizingState).some(
      (key) => columnSizingState[key] !== prevColumnSizingRef.current[key]
    ) || Object.keys(prevColumnSizingRef.current).some(
      (key) => columnSizingState[key] !== prevColumnSizingRef.current[key]
    );

    if (hasChanged) {
      isUpdatingFromStoreRef.current = true;
      setColumnSizing(columnSizingState);
      prevColumnSizingRef.current = { ...columnSizingState };
    }
  }, [columnSizingState]);

  // Sync column sizing to store when user resizes (but skip if update came from store)
  useEffect(() => {
    // Skip if this update came from the store (to prevent circular updates)
    if (isUpdatingFromStoreRef.current) {
      isUpdatingFromStoreRef.current = false;
      return;
    }

    // Sync to store only if values actually changed
    Object.entries(columnSizing).forEach(([key, size]) => {
      if (typeof size === 'number') {
        const roundedSize = Math.max(90, Math.round(size));
        const column = storedColumns.find((col) => col.key === key);
        const currentTableWidth = column?.tableWidth;
        // Only update if the value actually changed
        if (currentTableWidth !== roundedSize) {
          setTableColumnWidth(key, roundedSize);
        }
      }
    });
  }, [columnSizing, setTableColumnWidth, storedColumns]);

  const filteredTasks = useMemo(() => {
    const {
      searchQuery,
      selectedStatuses,
      selectedAssignees,
      selectedCreators,
      selectedFlags,
      startDateFrom,
      startDateTo,
      dueDateFrom,
      dueDateTo,
      showOverdueOnly,
      showParentRecurringOnly,
    } = filterStore;

    return combinedTasks.filter((task) => {
      // Hide completed tasks by default (unless explicitly selected in filter, or the
      // active focus preset is specifically asking for completed work, e.g. "This month")
      if (
        task.status === 'completed' &&
        !selectedStatuses.includes('completed') &&
        !filterStore.showCompletedThisMonthOnly
      ) {
        return false;
      }
      
      // Note: searchQuery is now handled by the backend via useTasksQuery
      // No need to filter by search here since backend already filtered before pagination
      if (selectedStatuses.length > 0) {
        // Handle "overdue" as both a real status and computed status
        const hasOverdueFilter = selectedStatuses.includes('overdue');
        const hasOtherStatusFilters = selectedStatuses.some(s => s !== 'overdue');
        
        if (hasOverdueFilter && hasOtherStatusFilters) {
          // If both overdue and other statuses are selected, task must match either
          const isOverdue = isTaskOverdue(task);
          const matchesOtherStatus = selectedStatuses.some(s => s !== 'overdue' && task.status === s);
          if (!isOverdue && !matchesOtherStatus) return false;
        } else if (hasOverdueFilter && !hasOtherStatusFilters) {
          // Only overdue filter is selected - check both status='overdue' and computed overdue
          if (!isTaskOverdue(task)) return false;
        } else if (hasOtherStatusFilters && !hasOverdueFilter) {
          // Only other status filters (no overdue) - check if task status matches
          // Note: tasks with status='overdue' should also be included if overdue filter is not selected
          if (task.status === 'overdue') {
            // If task has overdue status but overdue filter is not selected, exclude it
            return false;
          }
          if (!selectedStatuses.includes(task.status)) return false;
        }
      }
      if (selectedAssignees.length > 0) {
        const assigneeId = task.assignee?.id;
        if (!assigneeId || !selectedAssignees.includes(assigneeId)) return false;
      }
      if (selectedCreators.length > 0) {
        const creatorId = task.creator?.id ?? task.creatorId;
        if (!creatorId || !selectedCreators.includes(creatorId)) return false;
      }
      if (selectedFlags.length > 0) {
        // Handle both flag as string (TaskFlag enum) and flag as object
        let flagKey: string = 'NONE';
        if (task.flag) {
          if (typeof task.flag === 'object' && (task.flag as any).name) {
            // Map flag name to TaskFlag enum
            const flagName = (task.flag as any).name;
            const mappedKey = Object.keys(FLAG_LABELS).find(
              (key) => FLAG_LABELS[key as TaskFlag].toLowerCase() === flagName.toLowerCase()
            );
            flagKey = mappedKey || flagName;
          } else {
            flagKey = task.flag as string;
          }
        }
        if (!selectedFlags.includes(flagKey)) return false;
      }
      if (startDateFrom && task.startDate && !isDateOnOrAfter(task.startDate, startDateFrom)) {
        return false;
      }
      if (startDateTo && task.startDate && !isDateOnOrBefore(task.startDate, startDateTo)) {
        return false;
      }
      if (dueDateFrom && !isDateOnOrAfter(task.dueDate, dueDateFrom)) return false;
      if (dueDateTo && !isDateOnOrBefore(task.dueDate, dueDateTo)) return false;
      
      // When showOverdueOnly: filter to overdue tasks and subtasks (including subtasks overdue by due date)
      if (showOverdueOnly) {
        if (!isTaskOverdue(task)) return false;
      }
      
      return true;
    });
  }, [combinedTasks, filterStore]);

  const patchTask = async (taskId: string, patch: Partial<TaskRow>, fieldKey: string) => {
    setSavingMap((prev) => ({ ...prev, [taskId]: fieldKey }));
    setLastSavedField((prev) => ({ ...prev, [taskId]: null }));
    try {
      await api.patch(`/tasks/${taskId}`, patch);
      // Invalidate tasks cache to refetch fresh data
      queryClient.invalidateQueries(['tasks']);
      setLastSavedField((prev) => ({ ...prev, [taskId]: fieldKey }));
      enqueueSnackbar('Task updated', { variant: 'success' });
    } catch (error: any) {
      enqueueSnackbar(error.response?.data?.error || 'Failed to update task', { variant: 'error' });
    } finally {
      setSavingMap((prev) => ({ ...prev, [taskId]: null }));
    }
  };

  const PATCHABLE_STATUSES = new Set(['open', 'in_progress', 'rejected']);

  const updateStatus = async (taskId: string, status: string, currentStatus?: string) => {
    if (currentStatus && ['pending_approval', 'completed', 'changes_requested'].includes(currentStatus)) {
      enqueueSnackbar(
        currentStatus === 'pending_approval'
          ? 'This task is awaiting approval — use Approve on the task page'
          : 'This task status cannot be changed from the list',
        { variant: 'warning' },
      );
      return;
    }
    if (!PATCHABLE_STATUSES.has(status)) {
      enqueueSnackbar(
        `Use the task page to move this task to "${status.replace(/_/g, ' ')}"`,
        { variant: 'warning' },
      );
      return;
    }

    setSavingMap((prev) => ({ ...prev, [taskId]: 'status' }));
    setLastSavedField((prev) => ({ ...prev, [taskId]: null }));
    try {
      await api.patch(`/tasks/${taskId}/status`, { status });
      queryClient.invalidateQueries(['tasks']);
      queryClient.invalidateQueries(['task-summary']);
      setLastSavedField((prev) => ({ ...prev, [taskId]: 'status' }));
      enqueueSnackbar('Status updated', { variant: 'success' });
    } catch (error: any) {
      enqueueSnackbar(error.response?.data?.error || 'Failed to update status', { variant: 'error' });
    } finally {
      setSavingMap((prev) => ({ ...prev, [taskId]: null }));
    }
  };

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const toggleSelected = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const bulkSubmitForApproval = async (selectedTasks: TaskRow[]) => {
    const eligible = selectedTasks.filter(
      (t) => !t.isSubtask && t.canEdit && ['open', 'in_progress', 'overdue', 'at_risk'].includes(t.status),
    );
    if (!eligible.length) {
      enqueueSnackbar('None of the selected tasks can be submitted for approval', { variant: 'warning' });
      return;
    }
    if (!window.confirm(`Submit ${eligible.length} task(s) for approval?`)) return;
    setBulkBusy(true);
    const results = await Promise.allSettled(eligible.map((t) => api.post(`/tasks/${t.id}/complete`)));
    const ok = results.filter((r) => r.status === 'fulfilled').length;
    queryClient.invalidateQueries(['tasks']);
    queryClient.invalidateQueries(['task-summary']);
    enqueueSnackbar(`${ok} submitted for approval${ok < eligible.length ? `, ${eligible.length - ok} failed` : ''}`, {
      variant: ok === eligible.length ? 'success' : 'warning',
    });
    setSelectedIds(new Set());
    setBulkBusy(false);
  };

  const bulkDelete = async (selectedTasks: TaskRow[]) => {
    const deletable = selectedTasks.filter((t) => !t.isSubtask && (t.canDelete ?? user?.role === 'admin'));
    if (!deletable.length) {
      enqueueSnackbar('You cannot delete the selected tasks', { variant: 'warning' });
      return;
    }
    const confirmed = await confirmDelete({
      title: `Delete ${deletable.length} task${deletable.length === 1 ? '' : 's'}`,
      message: 'Their subtasks will also be deleted permanently.',
      itemName: deletable.length === 1 ? deletable[0].title : `${deletable.length} selected tasks`,
      confirmText: deletable.length === 1 ? undefined : `delete ${deletable.length} tasks`,
    });
    if (!confirmed) return;
    setBulkBusy(true);
    const results = await Promise.allSettled(deletable.map((t) => api.delete(`/tasks/${t.id}`)));
    const ok = results.filter((r) => r.status === 'fulfilled').length;
    queryClient.invalidateQueries(['tasks']);
    queryClient.invalidateQueries(['task-summary']);
    enqueueSnackbar(`${ok} deleted${ok < deletable.length ? `, ${deletable.length - ok} failed` : ''}`, {
      variant: ok === deletable.length ? 'success' : 'warning',
    });
    setSelectedIds(new Set());
    setBulkBusy(false);
  };

  const updateAssignee = async (taskId: string, assigneeId: string | null) => {
    setSavingMap((prev) => ({ ...prev, [taskId]: 'assignee' }));
    setLastSavedField((prev) => ({ ...prev, [taskId]: null }));
    try {
      await api.patch(`/tasks/${taskId}`, { assigneeId });
      // Invalidate tasks cache to refetch fresh data
      queryClient.invalidateQueries(['tasks']);
      setLastSavedField((prev) => ({ ...prev, [taskId]: 'assignee' }));
      enqueueSnackbar('Assignee updated', { variant: 'success' });
    } catch (error: any) {
      enqueueSnackbar(error.response?.data?.error || 'Failed to update assignee', { variant: 'error' });
    } finally {
      setSavingMap((prev) => ({ ...prev, [taskId]: null }));
    }
  };

  const updateStartDate = async (taskId: string, startDate: string | null) => {
    setSavingMap((prev) => ({ ...prev, [taskId]: 'startDate' }));
    setLastSavedField((prev) => ({ ...prev, [taskId]: null }));
    try {
      // Convert to date-only string (YYYY-MM-DD) to avoid timezone issues
      const dateOnly = startDate ? (() => {
        try {
          const d = new Date(startDate);
          if (isNaN(d.getTime())) return null;
          // Get date in local timezone as YYYY-MM-DD
          const year = d.getFullYear();
          const month = String(d.getMonth() + 1).padStart(2, '0');
          const day = String(d.getDate()).padStart(2, '0');
          return `${year}-${month}-${day}`;
        } catch {
          return null;
        }
      })() : null;
      
      await api.patch(`/tasks/${taskId}`, { startDate: dateOnly });
      // Invalidate tasks cache to refetch fresh data
      queryClient.invalidateQueries(['tasks']);
      setLastSavedField((prev) => ({ ...prev, [taskId]: 'startDate' }));
      enqueueSnackbar('Start date updated', { variant: 'success' });
    } catch (error: any) {
      enqueueSnackbar(error.response?.data?.error || 'Failed to update start date', { variant: 'error' });
    } finally {
      setSavingMap((prev) => ({ ...prev, [taskId]: null }));
    }
  };

  const updateDueDate = async (taskId: string, dueDate: string | null) => {
    setSavingMap((prev) => ({ ...prev, [taskId]: 'dueDate' }));
    setLastSavedField((prev) => ({ ...prev, [taskId]: null }));
    try {
      // Convert to date-only string (YYYY-MM-DD) to avoid timezone issues
      const dateOnly = dueDate ? (() => {
        try {
          const d = new Date(dueDate);
          if (isNaN(d.getTime())) return null;
          // Get date in local timezone as YYYY-MM-DD
          const year = d.getFullYear();
          const month = String(d.getMonth() + 1).padStart(2, '0');
          const day = String(d.getDate()).padStart(2, '0');
          return `${year}-${month}-${day}`;
        } catch {
          return null;
        }
      })() : null;
      
      await api.patch(`/tasks/${taskId}`, { dueDate: dateOnly });
      // Invalidate tasks cache to refetch fresh data
      queryClient.invalidateQueries(['tasks']);
      setLastSavedField((prev) => ({ ...prev, [taskId]: 'dueDate' }));
      enqueueSnackbar('Due date updated', { variant: 'success' });
    } catch (error: any) {
      enqueueSnackbar(error.response?.data?.error || 'Failed to update due date', { variant: 'error' });
    } finally {
      setSavingMap((prev) => ({ ...prev, [taskId]: null }));
    }
  };

  const updateFlag = async (taskId: string, flag: TaskFlag | null) => {
    setSavingMap((prev) => ({ ...prev, [taskId]: 'flag' }));
    setLastSavedField((prev) => ({ ...prev, [taskId]: null }));
    try {
      // Send flag name to backend - backend will resolve to flagId
      await api.patch(`/tasks/${taskId}`, { flag: flag && flag !== 'NONE' ? flag : null });
      // Invalidate tasks cache to refetch fresh data
      queryClient.invalidateQueries(['tasks']);
      setLastSavedField((prev) => ({ ...prev, [taskId]: 'flag' }));
      enqueueSnackbar('Flag updated', { variant: 'success' });
    } catch (error: any) {
      enqueueSnackbar(error.response?.data?.error || 'Failed to update flag', { variant: 'error' });
    } finally {
      setSavingMap((prev) => ({ ...prev, [taskId]: null }));
    }
  };

  const deleteTask = async (taskId: string, title?: string) => {
    const confirmed = await confirmDelete({
      title: 'Delete task',
      message: 'All of its subtasks will also be deleted permanently.',
      itemName: title,
    });
    if (!confirmed) return;
    try {
      await api.delete(`/tasks/${taskId}`);
      // Invalidate tasks cache to refetch fresh data
      queryClient.invalidateQueries(['tasks']);
      enqueueSnackbar('Task deleted', { variant: 'success' });
    } catch (error: any) {
      enqueueSnackbar(error.response?.data?.error || 'Failed to delete task', { variant: 'error' });
    }
  };

  const canDelete = user?.role === 'admin';

  const columns = useMemo(() => {
    const baseColumns = [
      columnHelper.accessor('title', {
        id: 'title',
        header: () => 'Task',
        size: columnSizing.title ?? 360,
        cell: (info) => {
          const task = info.row.original;
          const busy = savingMap[task.id] === 'title';
          const justSaved = lastSavedField[task.id] === 'title';
          const isExpanded = expandedRows.has(task.id);
          return (
            <TitleCell
              task={task}
              canEdit={!!task.canEdit}
              busy={busy}
              justSaved={!!justSaved}
              onSave={(value) => patchTask(task.id, { title: value }, 'title')}
              selected={selectedIds.has(task.id)}
              onToggleSelect={() => toggleSelected(task.id)}
              isExpanded={isExpanded}
              onToggleExpand={() => toggleRowExpansion(task.id)}
            />
          );
        },
      }),
      columnHelper.accessor('status', {
        id: 'status',
        header: () => 'Status',
        size: columnSizing.status ?? 160,
        cell: (info) => {
          const task = info.row.original;
          const busy = savingMap[task.id] === 'status';
          const justSaved = lastSavedField[task.id] === 'status';
          return (
            <StatusCell
              task={task}
              busy={busy}
              justSaved={!!justSaved}
            />
          );
        },
      }),
      // Approval Status column removed per user request
      columnHelper.accessor('assignee', {
        id: 'assignee',
        header: () => 'Assignee',
        size: columnSizing.assignee ?? 180,
        cell: (info) => {
          const task = info.row.original;
          const busy = savingMap[task.id] === 'assignee';
          const justSaved = lastSavedField[task.id] === 'assignee';
          return (
            <AssigneeCell
              task={task}
              canEdit={!!task.canEdit}
              busy={busy}
              justSaved={!!justSaved}
              users={users}
              onChange={(assigneeId) => updateAssignee(task.id, assigneeId)}
            />
          );
        },
      }),
      columnHelper.accessor((row) => row.assignee?.department?.name || '', {
        id: 'assigneeDepartment',
        header: () => "Assignee's Department",
        size: columnSizing.assigneeDepartment ?? 180,
        cell: (info) => {
          const departmentName = info.getValue() as string;
          
          if (!departmentName || departmentName === '') {
            return <span className="text-sm text-slate-400">—</span>;
          }
          
          return (
            <span className="text-sm text-slate-900 dark:text-slate-200">
              {departmentName}
            </span>
          );
        },
      }),
      columnHelper.accessor('flag', {
        id: 'flag',
        header: () => 'Flag',
        size: columnSizing.flag ?? 160,
        cell: (info) => {
          const task = info.row.original;
          const busy = savingMap[task.id] === 'flag';
          const justSaved = lastSavedField[task.id] === 'flag';
          return (
            <FlagCell
              task={task}
              canEdit={!!task.canEdit}
              busy={busy}
              justSaved={!!justSaved}
              onChange={(flag) => updateFlag(task.id, flag)}
            />
          );
        },
      }),
      columnHelper.accessor('startDate', {
        id: 'startDate',
        header: () => 'Start',
        size: columnSizing.startDate ?? 150,
        cell: (info) => {
          const task = info.row.original;
          const busy = savingMap[task.id] === 'startDate';
          const justSaved = lastSavedField[task.id] === 'startDate';
          return (
            <StartDateCell
              task={task}
              canEdit={!!task.canEdit}
              busy={busy}
              justSaved={!!justSaved}
              onChange={(value) => updateStartDate(task.id, value)}
            />
          );
        },
      }),
      columnHelper.accessor('dueDate', {
        id: 'dueDate',
        header: () => 'Due',
        size: columnSizing.dueDate ?? 160,
        cell: (info) => {
          const task = info.row.original;
          const busy = savingMap[task.id] === 'dueDate';
          const justSaved = lastSavedField[task.id] === 'dueDate';
          return (
            <DueDateCell
              task={task}
              canEdit={!!task.canEdit}
              busy={busy}
              justSaved={!!justSaved}
              onChange={(value) => updateDueDate(task.id, value)}
            />
          );
        },
      }),
      columnHelper.accessor((row) => row.creator?.name || '', {
        id: 'creator',
        header: () => 'Creator',
        size: columnSizing.creator ?? 150,
        cell: (info) => {
          const task = info.row.original;
          if (!task.creator) {
            return <span className="text-sm text-slate-600 dark:text-slate-400">—</span>;
          }
          return (
            <div className="flex items-center gap-2">
              <div className="flex h-6 w-6 items-center justify-center rounded-full bg-purple-100 text-xs font-semibold text-purple-700 dark:bg-purple-900/30 dark:text-purple-400">
                {task.creator.name.charAt(0).toUpperCase()}
              </div>
              <span className="text-sm text-slate-900 dark:text-slate-200 truncate">{task.creator.name}</span>
            </div>
          );
        },
      }),
      columnHelper.accessor('actualStartDate', {
        id: 'actualStartDate',
        header: () => 'Actual Start',
        size: columnSizing.actualStartDate ?? 150,
        cell: (info) => {
          const task = info.row.original;
          const dateValue = task.actualStartDate || task.startDate;
          if (!dateValue) {
            return <span className="text-sm text-slate-600 dark:text-slate-400">—</span>;
          }
          return (
            <span className="text-sm text-slate-600 dark:text-slate-400">
              {(() => {
                try {
                  const date = new Date(dateValue);
                  if (isNaN(date.getTime())) return '—';
                  return new Intl.DateTimeFormat('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  }).format(date);
                } catch {
                  return '—';
                }
              })()}
            </span>
          );
        },
      }),
      columnHelper.accessor('actualSubmissionDate', {
        id: 'actualSubmissionDate',
        header: () => 'Actual Submission',
        size: columnSizing.actualSubmissionDate ?? 180,
        cell: (info) => {
          const task = info.row.original;
          const dateValue = task.actualSubmissionDate || 
            (task.status === 'completed' ? task.updatedAt : null);
          if (!dateValue) {
            return <span className="text-sm text-slate-600 dark:text-slate-400">—</span>;
          }
          return (
            <span className="text-sm text-slate-600 dark:text-slate-400">
              {(() => {
                try {
                  const date = new Date(dateValue);
                  if (isNaN(date.getTime())) return '—';
                  return new Intl.DateTimeFormat('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  }).format(date);
                } catch {
                  return '—';
                }
              })()}
            </span>
          );
        },
      }),
      columnHelper.accessor('latestComment', {
        id: 'latestComment',
        header: () => 'Latest Comment',
        size: columnSizing.latestComment ?? 250,
        cell: (info) => {
          const comment = info.getValue() as { content: string; user: { name: string }; createdAt: string } | null;
          if (!comment) {
            return <span className="text-sm text-slate-400">—</span>;
          }
          return (
            <div className="flex flex-col gap-1">
              <span className="text-sm text-slate-300 line-clamp-2">{comment.content}</span>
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
        },
      }),
      columnHelper.accessor((row) => row.project?.name || '', {
        id: 'project',
        header: () => 'Project',
        size: columnSizing.project ?? 140,
        cell: (info) => {
          const task = info.row.original;
          if (!task.project) {
            return <span className="text-sm text-slate-600 dark:text-slate-400">—</span>;
          }
          return (
            <div className="flex items-center gap-2">
              {task.project.color && (
                <div
                  className="h-3 w-3 rounded-full flex-shrink-0"
                  style={{ backgroundColor: task.project.color }}
                />
              )}
              <span className="text-sm text-slate-900 dark:text-slate-200 truncate">{task.project.name}</span>
            </div>
          );
        },
      }),
      columnHelper.accessor('updatedAt', {
        id: 'updatedAt',
        header: () => 'Updated',
        size: columnSizing.updatedAt ?? 170,
        cell: (info) => (
          <span className="text-sm text-slate-600 dark:text-slate-400">
            {(() => {
              const value = info.getValue();
              if (!value) return '—';
              try {
                const date = new Date(value);
                if (isNaN(date.getTime())) return '—';
                return date.toLocaleString();
              } catch {
                return '—';
              }
            })()}
          </span>
        ),
      }),
      columnHelper.display({
        id: 'actions',
        header: () => 'Actions',
        size: columnSizing.actions ?? 140,
        cell: (info) => {
          const task = info.row.original;
          const detailUrl = task.isSubtask ? `/subtasks/${task.id}` : `/tasks/${task.id}`;
          const busy = savingMap[task.id];
          return (
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => navigate(detailUrl)}
                className="rounded-full border border-border-subtle bg-surface p-2 text-ink-secondary transition-colors duration-fast hover:bg-surface-raised hover:text-ink-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
                title="View details"
              >
                <ViewIcon />
              </button>
              {!task.isSubtask && (
                <button
                  type="button"
                  onClick={() => navigate(`/tasks/${task.id}/edit`)}
                  disabled={!task.canEdit}
                  className={cn(
                    'rounded-full border border-border-subtle bg-surface p-2 text-ink-secondary transition-colors duration-fast hover:bg-surface-raised hover:text-ink-primary focus:outline-none focus:ring-2 focus:ring-primary/30',
                    !task.canEdit && 'cursor-not-allowed opacity-50'
                  )}
                  title={task.canEdit ? 'Edit task' : "You don't have permission to edit this task"}
                >
                  <EditIcon />
                </button>
              )}
              {!task.isSubtask && (task.canDelete ?? canDelete) && (
                <button
                  type="button"
                  onClick={() => deleteTask(task.id, task.title)}
                  disabled={!!busy}
                  className={cn(
                    'rounded-full border border-rose-600/40 bg-rose-500/10 p-2 text-rose-300 transition hover:border-rose-400 hover:bg-rose-500/20 focus:outline-none focus:ring-2 focus:ring-rose-400/70',
                    busy && 'cursor-wait opacity-70'
                  )}
                  title="Delete task"
                >
                  <DeleteIcon />
                </button>
              )}
            </div>
          );
        },
      }),
    ];

    return baseColumns.filter((column) => columnVisibilityState[column.id as string] !== false);
  }, [
    users,
    patchTask,
    updateStatus,
    updateAssignee,
    updateStartDate,
    updateDueDate,
    updateFlag,
    deleteTask,
    navigate,
    savingMap,
    lastSavedField,
    columnSizing,
    columnVisibilityState,
    canDelete,
    selectedIds,
    toggleSelected,
  ]);

  const table = useReactTable({
    data: filteredTasks,
    columns,
    state: {
      sorting,
      columnSizing,
      columnOrder,
    },
    onSortingChange: setSorting,
    onColumnSizingChange: setColumnSizing,
    onColumnOrderChange: setColumnOrder,
    columnResizeMode: 'onChange',
    enableColumnResizing: true,
    defaultColumn: {
      minSize: 90,
      maxSize: 800,
    },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const tableContainerRef = useRef<HTMLDivElement>(null);

  const rowVirtualizer = useVirtualizer({
    count: table.getRowModel().rows.length,
    getScrollElement: () => tableContainerRef.current,
    estimateSize: () => 48,
    overscan: 12,
  });

  const virtualRows = rowVirtualizer.getVirtualItems();
  const paddingTop = virtualRows.length > 0 ? virtualRows[0]?.start ?? 0 : 0;
  const paddingBottom =
    virtualRows.length > 0 && virtualRows[virtualRows.length - 1]
      ? Math.max(0, rowVirtualizer.getTotalSize() - virtualRows[virtualRows.length - 1].end)
      : 0;

  const [dragColumnId, setDragColumnId] = useState<string | null>(null);

  const handleHeaderDragStart = (columnId: string, event: React.DragEvent<HTMLDivElement>) => {
    event.dataTransfer.effectAllowed = 'move';
    setDragColumnId(columnId);
  };

  const handleHeaderDrop = (targetColumnId: string) => {
    if (!dragColumnId || dragColumnId === targetColumnId) return;
    const currentOrder = [...columnOrder];
    const fromIndex = currentOrder.indexOf(dragColumnId);
    const toIndex = currentOrder.indexOf(targetColumnId);
    if (fromIndex === -1 || toIndex === -1) return;

    currentOrder.splice(fromIndex, 1);
    currentOrder.splice(toIndex, 0, dragColumnId);
    setColumnOrder(currentOrder);
    table.setColumnOrder(currentOrder);

    const storedKeys = storedColumns.map((col) => col.key);
    const globalFromIndex = storedKeys.indexOf(dragColumnId);
    const globalToIndex = storedKeys.indexOf(targetColumnId);
    if (globalFromIndex !== -1 && globalToIndex !== -1) {
      reorderColumns(globalFromIndex, globalToIndex);
    }

    setDragColumnId(null);
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center bg-slate-50 dark:bg-slate-900">
        <div className="flex flex-col items-center gap-3">
          <SpinnerMini className="h-6 w-6 border-4 border-primary/60" />
          <p className="text-sm text-slate-400">Loading tasks…</p>
        </div>
      </div>
    );
  }

  if (isMobile) {
    return (
      <div className="flex h-full min-h-0 flex-col bg-surface">
        <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto px-3 pb-20 pt-2">
          {filteredTasks.map((task) => {
            const dueDisplay = formatDueDateDisplay(
              task.dueDate,
              (task as { dueDateLabel?: string }).dueDateLabel,
              (task as { dueDateUrgency?: string }).dueDateUrgency as
                | 'overdue'
                | 'today'
                | 'tomorrow'
                | 'upcoming'
                | 'none'
                | undefined,
            );
            const flagLabel =
              task.flag && task.flag !== 'NONE'
                ? FLAG_LABELS[(task.flag ?? 'NONE') as TaskFlag]
                : null;

            return (
              <button
                key={task.id}
                type="button"
                onClick={() =>
                  navigate(task.isSubtask ? `/subtasks/${task.id}` : `/tasks/${task.id}`)
                }
                className="w-full rounded-xl border border-border-subtle bg-surface-raised p-3.5 text-left shadow-sm transition-colors duration-fast active:bg-surface dark:bg-slate-800"
              >
                <div className="flex items-start gap-2">
                  <h3 className="min-w-0 flex-1 text-sm font-semibold leading-snug text-ink-primary line-clamp-2">
                    {task.title}
                  </h3>
                  <svg
                    className="mt-0.5 h-4 w-4 shrink-0 text-ink-caption"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </div>

                {task.project?.name && (
                  <p className="mt-1 truncate text-[11px] text-ink-caption">{task.project.name}</p>
                )}

                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <StatusBadge status={task.status} />
                  {flagLabel && (
                    <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300">
                      {flagLabel}
                    </span>
                  )}
                  {task.assignee?.name && (
                    <span className="inline-flex max-w-[7.5rem] items-center gap-1 truncate text-[11px] font-medium text-ink-secondary">
                      <svg className="h-3 w-3 shrink-0 text-ink-caption" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                      </svg>
                      <span className="truncate">{task.assignee.name}</span>
                    </span>
                  )}
                  {(dueDisplay.label || task.dueDate) && (
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                        dueDisplay.className ||
                          'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
                      )}
                    >
                      <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                      {dueDisplay.label || formatDate(task.dueDate) || '—'}
                    </span>
                  )}
                </div>
              </button>
            );
          })}

          {filteredTasks.length === 0 && (
            <div className="flex h-full items-center justify-center text-sm text-slate-400">
              No tasks match your filters.
            </div>
          )}
        </div>
      </div>
    );
  }

  const selectedTasks = filteredTasks.filter((t) => selectedIds.has(t.id));
  const allOnPageSelected = filteredTasks.length > 0 && filteredTasks.every((t) => selectedIds.has(t.id));

  return (
    <div className="flex h-full min-h-0 flex-col bg-slate-50 dark:bg-slate-950">
      {selectedIds.size > 0 && (
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-purple-200 bg-purple-50 px-4 py-2 text-xs dark:border-purple-900/50 dark:bg-purple-950/30">
          <span className="font-semibold text-purple-900 dark:text-purple-200">{selectedIds.size} selected</span>
          <button
            type="button"
            onClick={() =>
              setSelectedIds(allOnPageSelected ? new Set() : new Set(filteredTasks.map((t) => t.id)))
            }
            className="rounded-md border border-purple-300 bg-white px-2.5 py-1 font-medium text-purple-800 hover:bg-purple-100 dark:border-purple-800 dark:bg-slate-900 dark:text-purple-200"
          >
            {allOnPageSelected ? 'Unselect all' : `Select all on page (${filteredTasks.length})`}
          </button>
          <span className="mx-1 h-4 w-px bg-purple-200 dark:bg-purple-800" />
          <button
            type="button"
            disabled={bulkBusy}
            onClick={() => void bulkSubmitForApproval(selectedTasks)}
            className="rounded-md bg-purple-600 px-2.5 py-1 font-medium text-white hover:bg-purple-700 disabled:opacity-50"
          >
            Submit for approval
          </button>
          <button
            type="button"
            disabled={bulkBusy}
            onClick={() => void bulkDelete(selectedTasks)}
            className="rounded-md border border-rose-300 bg-white px-2.5 py-1 font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50 dark:border-rose-800 dark:bg-slate-900 dark:text-rose-300"
          >
            Delete
          </button>
          <button
            type="button"
            onClick={() => setSelectedIds(new Set())}
            className="ml-auto rounded-md px-2.5 py-1 font-medium text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-900"
          >
            Clear
          </button>
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-hidden">
        <div
          ref={tableContainerRef}
          className="h-full min-h-0 overflow-x-auto overflow-y-auto hide-horizontal-scrollbar"
          style={{
            contain: 'paint',
            paddingBottom: totalTasks > 0 ? '40px' : '0',
          }}
        >
          <div className="min-w-[1200px] border-t border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
            <table className="w-full border-separate border-spacing-0 text-xs text-slate-900 dark:text-slate-200" style={{ tableLayout: 'auto' }}>
              <thead className="sticky top-0 z-20 border-b border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id}>
                  {headerGroup.headers.map((header) => {
                    const columnId = header.column.id;
                    const isProjectColumn = columnId === 'project';
                    const isActionsColumn = columnId === 'actions';
                    return (
                      <th
                        key={header.id}
                        colSpan={header.colSpan}
                        style={{ 
                          width: `${header.getSize()}px`, 
                          minWidth: `${header.getSize()}px`,
                          ...(isProjectColumn ? { 
                            position: 'sticky', 
                            left: 0, 
                            zIndex: 11
                          } : {}),
                          ...(isActionsColumn ? { position: 'sticky', right: 0, zIndex: 11 } : {}),
                        }}
                        draggable
                        onDragStart={(event) => {
                          // Don't allow drag if clicking on resize handle
                          const target = event.target as HTMLElement;
                          if (target.closest('.column-resize-handle')) {
                            event.preventDefault();
                            return;
                          }
                          handleHeaderDragStart(columnId, event);
                        }}
                        onDragOver={(event) => event.preventDefault()}
                        onDrop={() => handleHeaderDrop(columnId)}
                        className={cn(
                          'group relative select-none px-4 py-3 text-left text-caption font-medium text-ink-secondary transition-colors duration-fast',
                          dragColumnId === columnId && 'bg-surface dark:bg-slate-800/80',
                          isProjectColumn && 'sticky left-0 z-10 bg-surface-raised dark:bg-surface-table',
                          isActionsColumn && 'bg-white shadow-[-6px_0_8px_-6px_rgba(15,23,42,0.15)] dark:bg-slate-900'
                        )}
                      >
                        {header.isPlaceholder ? null : (
                          <div
                            className="flex items-center gap-2"
                            onClick={header.column.getToggleSortingHandler()}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter') header.column.toggleSorting();
                            }}
                          >
                            {flexRender(header.column.columnDef.header, header.getContext())}
                            {{
                              asc: '▲',
                              desc: '▼',
                            }[header.column.getIsSorted() as string] && (
                              <span className="text-caption text-primary">
                                {{
                                  asc: '▲',
                                  desc: '▼',
                                }[header.column.getIsSorted() as string]}
                              </span>
                            )}
                          </div>
                        )}
                        <div
                          className="column-resize-handle absolute right-0 top-0 bottom-0 w-2 cursor-col-resize z-20"
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            e.preventDefault();
                            
                            // Custom resize handler with sensitivity multiplier
                            const startX = e.clientX;
                            const startWidth = header.getSize();
                            const columnId = header.column.id;
                            
                            const handleMouseMove = (moveEvent: MouseEvent) => {
                              const deltaX = (moveEvent.clientX - startX) * COLUMN_RESIZE_SENSITIVITY;
                              const newWidth = Math.max(90, Math.round(startWidth + deltaX));
                              
                              // Update column sizing through table's setColumnSizing
                              table.setColumnSizing((old) => ({
                                ...old,
                                [columnId]: newWidth,
                              }));
                            };
                            
                            const handleMouseUp = () => {
                              document.removeEventListener('mousemove', handleMouseMove);
                              document.removeEventListener('mouseup', handleMouseUp);
                            };
                            
                            document.addEventListener('mousemove', handleMouseMove);
                            document.addEventListener('mouseup', handleMouseUp);
                          }}
                          onTouchStart={(e) => {
                            e.stopPropagation();
                            e.preventDefault();
                            header.getResizeHandler()(e);
                          }}
                          onDragStart={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                          }}
                          draggable={false}
                          aria-hidden
                        >
                          <div className="absolute right-0 top-1/2 h-10 w-0.5 -translate-y-1/2 bg-border-subtle group-hover:bg-primary transition-colors duration-fast" />
                        </div>
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>
            <tbody>
              {paddingTop > 0 && (
                <tr>
                  <td style={{ height: `${paddingTop}px` }} />
                </tr>
              )}
              {virtualRows.map((virtualRow) => {
                const row = table.getRowModel().rows[virtualRow.index];
                const task = row.original;
                const isExpanded = expandedRows.has(task.id);
                const hasSubtasks = task._count?.subtasks && task._count.subtasks > 0;
                const expandedSubtasks =
                  (taskSummaryV2 ? subtasksByTaskId[task.id] : task.subtasks) ?? [];
                const subtasksLoading = subtasksLoadingIds.has(task.id);
                
                return (
                  <React.Fragment key={row.id}>
                    {/* Main Task Row */}
                    <tr
                      ref={(node) => rowVirtualizer.measureElement(node)}
                      data-index={virtualRow.index}
                      onClick={(e) => {
                        const target = e.target as HTMLElement;
                        if (!e.currentTarget.contains(target)) return;
                        if (target.closest('input,select,textarea,button,a,label,[role="button"],[role="combobox"],[role="listbox"],[role="option"],[contenteditable="true"]')) return;
                        if (window.getSelection()?.toString()) return;
                        navigate(task.isSubtask ? `/subtasks/${task.id}` : `/tasks/${task.id}`);
                      }}
                      className={cn(
                        'group cursor-pointer border-b border-border-subtle bg-surface-raised transition-[background-color,box-shadow] duration-fast hover:bg-surface hover:shadow-[0_1px_3px_rgba(15,23,42,0.06)] dark:bg-surface-table dark:hover:bg-slate-900/90 dark:hover:shadow-[0_1px_3px_rgba(0,0,0,0.35)]',
                        selectedIds.has(task.id) && 'bg-purple-50 dark:bg-purple-950/30'
                      )}
                    >
                      {row.getVisibleCells().map((cell) => {
                        const isProjectColumn = cell.column.id === 'project';
                        const isActionsColumn = cell.column.id === 'actions';
                        return (
                          <td 
                            key={cell.id} 
                            className={cn(
                              'px-4 py-3 align-middle text-secondary',
                              isProjectColumn && 'sticky left-0 z-10 bg-surface-raised dark:bg-surface-table',
                              isActionsColumn && 'bg-surface-raised shadow-[-6px_0_8px_-6px_rgba(15,23,42,0.15)] group-hover:bg-surface dark:bg-surface-table'
                            )}
                            style={{ 
                              width: `${cell.column.getSize()}px`, 
                              minWidth: `${cell.column.getSize()}px`,
                              ...(isProjectColumn ? { 
                                position: 'sticky', 
                                left: 0, 
                                zIndex: 10
                              } : {}),
                              ...(isActionsColumn ? { position: 'sticky', right: 0, zIndex: 10 } : {}),
                            }}
                          >
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </td>
                        );
                      })}
                    </tr>
                    
                    {/* Subtask Rows (shown when expanded) */}
                    {isExpanded && hasSubtasks && subtasksLoading && (
                      <tr>
                        <td colSpan={table.getAllColumns().length} className="px-4 py-3 text-sm text-slate-500">
                          Loading subtasks…
                        </td>
                      </tr>
                    )}
                    {isExpanded && hasSubtasks && !subtasksLoading && expandedSubtasks.map((subtask, index) => {
                      const allColumns = table.getAllColumns();
                      return (
                        <tr
                          key={`${task.id}-subtask-${subtask.id}`}
                          className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
                          onClick={() => navigate(`/subtasks/${subtask.id}`)}
                        >
                          {allColumns.map((column, colIndex) => {
                            const isProjectColumn = column.id === 'project';
                            
                            // Render different content based on column type
                            let content = <span className="text-sm text-slate-400 dark:text-slate-600">—</span>;
                            
                            if (column.id === 'title') {
                              content = (
                                <div className="flex items-center gap-2 pl-8">
                                  {/* Tree line indicator */}
                                  <div className="flex items-center">
                                    <div className={cn(
                                      "w-5 h-0.5 bg-slate-300 dark:bg-slate-700",
                                      index === (expandedSubtasks.length ?? 0) - 1 ? "rounded-r" : ""
                                    )} />
                                    <svg className="w-4 h-4 text-indigo-500 dark:text-indigo-400 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                                    </svg>
                                  </div>
                                  
                                  <span
                                    className="truncate text-sm font-medium text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400"
                                    title={subtask.title}
                                  >
                                    {subtask.title}
                                  </span>
                                  
                                  {/* Subtask badge */}
                                  <span className="flex-shrink-0 px-1.5 py-0.5 text-[10px] font-medium rounded bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400">
                                    SUBTASK
                                  </span>
                                </div>
                              );
                            } else if (column.id === 'status') {
                              content = <StatusBadge status={subtask.status} />;
                            } else if (column.id === 'assignee') {
                              content = (
                                <span className="text-sm text-slate-600 dark:text-slate-400">
                                  {subtask.assignee?.name || '—'}
                                </span>
                              );
                            } else if (column.id === 'project') {
                              // Subtasks inherit project from parent task
                              content = task.project ? (
                                <div className="flex items-center gap-2">
                                  <div 
                                    className="w-2 h-2 rounded-full flex-shrink-0" 
                                    style={{ backgroundColor: task.project.color || '#6366f1' }}
                                  />
                                  <span className="text-sm text-slate-600 dark:text-slate-400 truncate">
                                    {task.project.name}
                                  </span>
                                </div>
                              ) : (
                                <span className="text-sm text-slate-400 dark:text-slate-600">—</span>
                              );
                            } else if (column.id === 'dueDate') {
                              content = subtask.dueDate ? (
                                <span className="text-sm text-slate-600 dark:text-slate-400">
                                  {formatDate(subtask.dueDate)}
                                </span>
                              ) : (
                                <span className="text-sm text-slate-400 dark:text-slate-600">—</span>
                              );
                            } else if (column.id === 'startDate') {
                              content = subtask.startDate ? (
                                <span className="text-sm text-slate-600 dark:text-slate-400">
                                  {formatDate(subtask.startDate)}
                                </span>
                              ) : (
                                <span className="text-sm text-slate-400 dark:text-slate-600">—</span>
                              );
                            } else if (column.id === 'creator') {
                              content = (
                                <span className="text-sm text-slate-600 dark:text-slate-400">
                                  {subtask.createdBy?.name || '—'}
                                </span>
                              );
                            } else if (column.id === 'latestComment') {
                              const latestComment = subtask.comments && subtask.comments.length > 0 ? subtask.comments[0] : null;
                              content = latestComment ? (
                                <div className="flex flex-col gap-1">
                                  <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                    {latestComment.user.name}
                                  </span>
                                  <span className="text-sm text-slate-600 dark:text-slate-400 truncate">
                                    {latestComment.content}
                                  </span>
                                </div>
                              ) : (
                                <span className="text-sm text-slate-400 dark:text-slate-600">—</span>
                              );
                            } else if (column.id === 'priority') {
                              content = subtask.priority ? (
                                <span className={cn(
                                  'inline-flex rounded-full px-2 py-0.5 text-xs font-medium',
                                  subtask.priority === 'high' ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400' :
                                  subtask.priority === 'medium' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' :
                                  'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-400'
                                )}>
                                  {subtask.priority}
                                </span>
                              ) : (
                                <span className="text-sm text-slate-400 dark:text-slate-600">—</span>
                              );
                            } else if (column.id === 'department') {
                              content = (
                                <span className="text-sm text-slate-600 dark:text-slate-400">
                                  {subtask.assignee?.department?.name || '—'}
                                </span>
                              );
                            } else if (column.id === 'updatedAt') {
                              content = (
                                <span className="text-sm text-slate-600 dark:text-slate-400">
                                  {formatDate(subtask.updatedAt)}
                                </span>
                              );
                            }
                            
                            return (
                              <td 
                                key={`${subtask.id}-${column.id}`}
                                className={cn(
                                  'px-4 py-3',
                                  isProjectColumn && 'sticky left-0 z-10 bg-slate-50 dark:bg-slate-900/50'
                                )}
                                style={{ 
                                  width: `${column.getSize()}px`,
                                  ...(isProjectColumn ? { 
                                    position: 'sticky', 
                                    left: 0, 
                                    zIndex: 10
                                  } : {})
                                }}
                              >
                                {content}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </React.Fragment>
                );
              })}
              {paddingBottom > 0 && (
                <tr>
                  <td style={{ height: `${paddingBottom}px` }} />
                </tr>
              )}
            </tbody>
          </table>
          </div>
          
          {/* Loading more indicator */}
          {loadingMore && (
            <div className="flex justify-center items-center py-4 border-t border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
              <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                <div className="h-4 w-4 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
                <span>Loading more tasks...</span>
              </div>
            </div>
          )}
          
          {/* End of list indicator */}
          {!hasMore && tasks.length > 0 && (
            <div className="flex justify-center items-center py-4 border-t border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
              <div className="text-sm text-slate-500 dark:text-slate-400">
                Loaded all {tasks.length} of {totalTasks} tasks
                {filteredTasks.length < tasks.length && (
                  <span className="ml-2">
                    ({filteredTasks.length} visible after filters)
                  </span>
                )}
              </div>
            </div>
          )}
          
          {/* Progress indicator when more tasks available */}
          {hasMore && tasks.length > 0 && (
            <div className="flex justify-center items-center py-2 border-t border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Loaded {tasks.length} of {totalTasks} tasks - scroll down to load more
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Sticky Horizontal Scrollbar at bottom */}
      <StickyHorizontalScrollbar containerRef={tableContainerRef} showPagination={totalTasks > 0} />
      
      {/* Sticky Pagination Controls at Bottom - Ultra Compact */}
      {totalTasks > 0 && (
        <div className="fixed bottom-0 left-0 right-0 lg:left-[256px] z-50 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border-t border-slate-200 dark:border-slate-700 shadow-md">
          <div className="flex flex-col sm:flex-row justify-between items-center gap-1.5 sm:gap-2 py-1.5 px-2 sm:px-3 max-w-full overflow-x-auto">
            {/* Compact Page Info */}
            <div className="text-[10px] sm:text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
              <span className="font-medium text-slate-900 dark:text-slate-100">
                {((currentPage - 1) * pageSize) + 1}-{Math.min(currentPage * pageSize, totalTasks)}
              </span>
              <span className="mx-0.5">/</span>
              <span className="font-medium text-slate-900 dark:text-slate-100">{totalTasks}</span>
            </div>

            {/* Ultra Compact Pagination Buttons */}
            <div className="flex items-center gap-0.5">
              {/* First Page Button */}
              <button
                onClick={() => {
                  if (currentPage > 1 && !loading && !loadingMore) {
                    setCurrentPage(1);
                  }
                }}
                disabled={currentPage === 1 || loading || loadingMore}
                className="p-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed"
                title="First"
              >
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
                </svg>
              </button>

              {/* Previous Button */}
              <button
                onClick={() => {
                  if (currentPage > 1 && !loading && !loadingMore) {
                    setCurrentPage(currentPage - 1);
                  }
                }}
                disabled={currentPage === 1 || loading || loadingMore}
                className="p-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed"
                title="Prev"
              >
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </button>

              {/* Compact Page Numbers */}
              <div className="flex items-center gap-0.5">
                {getPageNumbers(currentPage, totalPages).map((page, index) => {
                  if (page === '...') {
                    return (
                      <span key={`ellipsis-${index}`} className="px-1 text-slate-500 dark:text-slate-400 text-[10px]">
                        ...
                      </span>
                    );
                  }
                  
                  const pageNum = page as number;
                  const isActive = pageNum === currentPage;
                  
                  return (
                    <button
                      key={pageNum}
                      onClick={() => {
                        if (pageNum !== currentPage && !loading && !loadingMore) {
                          setCurrentPage(pageNum);
                        }
                      }}
                      disabled={loading || loadingMore}
                      className={`min-w-[24px] h-6 px-1.5 text-[10px] sm:text-xs rounded border font-medium transition-colors ${
                        isActive
                          ? 'bg-primary text-white border-primary shadow-sm'
                          : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed'
                      }`}
                    >
                      {pageNum}
                    </button>
                  );
                })}
              </div>

              {/* Next Button */}
              <button
                onClick={() => {
                  if (currentPage < totalPages && !loading && !loadingMore) {
                    setCurrentPage(currentPage + 1);
                  }
                }}
                disabled={currentPage >= totalPages || loading || loadingMore}
                className="p-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed"
                title="Next"
              >
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>

              {/* Last Page Button */}
              <button
                onClick={() => {
                  if (currentPage < totalPages && !loading && !loadingMore) {
                    setCurrentPage(totalPages);
                  }
                }}
                disabled={currentPage >= totalPages || loading || loadingMore}
                className="p-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed"
                title="Last"
              >
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TasksTableView;

