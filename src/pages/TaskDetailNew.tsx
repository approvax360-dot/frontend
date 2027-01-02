import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { format, formatDistanceToNowStrict } from 'date-fns';
import { useQueryClient } from 'react-query';
import Timeline from '../components/Timeline';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useChatStore } from '../stores/chatStore';
import { useTaskWorkspaceQuery } from '../hooks/useTaskWorkspaceQuery';
import {
  isTaskWorkspaceV2Enabled,
  mapWorkspaceToTask,
  scrollAppToTop,
} from '../utils/taskWorkspace';
import { invalidateTaskListQueries } from '../utils/invalidateTaskListQueries';
import { formatDueDateDisplay } from '../utils/taskSummary';
import { taskFlagFromRecord } from '../utils/taskFlag';
import {
  canPreviewAttachment,
  getAttachmentDownloadUrl,
  getAttachmentViewUrl,
} from '../utils/attachmentUrl';
import Badge from '../components/Badge';
import ActionButtons from '../components/ActionButtons';
import CommentsPanel from '../components/CommentsPanel';
import TimelinePanel from '../components/TimelinePanel';
import ApprovalBox from '../components/ApprovalBox';
import RejectionModal from '../components/RejectionModal';
import StopRecurringModal from '../components/StopRecurringModal';
import SearchableUserSelect from '../components/SearchableUserSelect';
import ChecklistCard from '../components/ChecklistCard';
import ModernCalendar from '../components/shared/ModernCalendar';
import SubtaskList from '../components/subtasks/SubtaskList';
import CreateSubtaskModal from '../components/subtasks/CreateSubtaskModal';
import DuplicateTaskModal from '../components/tasks/DuplicateTaskModal';
import DependencyGraphView from '../components/subtasks/DependencyGraphView';
import DependencyGanttView from '../components/subtasks/DependencyGanttView';
import { DEFAULT_WORKING_DAYS_SETTINGS, OrganizationWorkingDaysSettings } from '../utils/workingDaysCalculator';
import { buildSubtaskPlanningMetrics, buildPlanningMetricsMap, delayAttributionLabel } from '../utils/subtaskPlanningMetrics';
import { confirmDelete } from '../components/Common/confirmDelete';

interface TaskUser {
  id: string;
  name: string;
  email: string;
}

interface TaskDepartment {
  id: string;
  name: string;
}

interface Task {
  id: string;
  title: string;
  description?: string;
  status: string;
  approvalStatus?: string;
  approvalType: string;
  priorityFlag?: string;
  priorityNotes?: string | null;
  startDate?: string | null;
  dueDate?: string | null;
  recurrenceType?: string | null;
  recurrenceRule?: string | null;
  parentTaskId?: string | null; // ID of parent recurring task (null for parent tasks)
  amount?: number | null;
  requiresResubmission?: boolean;
  rejectionReason?: string | null;
  subtasksReviewed?: boolean;
  subtasksReviewedAt?: string | null;
  subtasksReviewedBy?: string | null;
  subtasksReviewedByUser?: TaskUser | null;
  createdAt: string;
  updatedAt: string;
  creatorId: string;
  creator: TaskUser;
  assignee?: TaskUser | null;
  department?: TaskDepartment | null;
  project?: { id: string; name: string; color?: string } | null;
  folder?: { id: string; name: string; color?: string } | null;
  reminderType?: string | null;
  reminderFrequency?: number;
  reminderRule?: string | null;
  reminderStartDate?: string | null;
  reminderEndDate?: string | null;
  nextReminderDate?: string | null;
  reminderAcknowledgedAt?: string | null;
  lastReminderSentAt?: string | null;
  reminderCount?: number;
  _count?: { subtasks?: number };
}

interface TimelineItem {
  id: string;
  type: 'activity' | 'comment';
  action: string;
  description: string;
  user?: TaskUser | null;
  oldValue?: string | null;
  newValue?: string | null;
  createdAt: string;
}

interface Attachment {
  id: string;
  filename: string;
  filepath: string;
  fileSize?: number | null;
  mimeType?: string | null;
  createdAt: string;
  user: TaskUser;
}

interface UserOption {
  id: string;
  name: string;
  email: string;
}

const SectionCard = ({
  title,
  subtitle,
  right,
  status,
  children,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  status?: React.ReactNode;
  children: React.ReactNode;
}) => (
  <section className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
    <header className="flex items-center justify-between border-b border-slate-100 px-3 py-2 sm:px-6 sm:py-4 dark:border-slate-700">
      <div className="flex-1 min-w-0">
        <h2 className="text-lg sm:text-xl font-semibold text-slate-900 dark:text-slate-100 break-words">{title}</h2>
        {subtitle && (
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>
        )}
      </div>
      <div className="ml-4 flex items-center gap-2 flex-shrink-0">
        {status && <div className="hidden sm:block">{status}</div>}
        {right}
      </div>
    </header>
    <div className="px-3 py-2 sm:px-6 sm:py-6">{children}</div>
  </section>
);

const SectionLabel = ({ children }: { children: React.ReactNode }) => (
  <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">{children}</p>
);

// Metadata grid cell — thin uppercase label, bold value. Emphasis controls
// visual weight so Assignee/Due Date (high) read stronger than Folder/Reminder (low).
const MetaCell = ({
  label,
  children,
  emphasis = 'normal',
  className = '',
}: {
  label: string;
  children: React.ReactNode;
  emphasis?: 'high' | 'normal' | 'low';
  className?: string;
}) => (
  <div className={className}>
    <p className="text-[11px] font-normal uppercase tracking-wider text-slate-400">{label}</p>
    <div
      className={`mt-0.5 ${
        emphasis === 'high'
          ? 'text-[15px] font-semibold text-slate-900 dark:text-slate-100'
          : emphasis === 'low'
            ? 'text-[13px] font-medium text-slate-500 dark:text-slate-400'
            : 'text-sm font-semibold text-slate-700 dark:text-slate-200'
      }`}
    >
      {children}
    </div>
  </div>
);

type DueTone = 'overdue' | 'today' | 'tomorrow' | 'upcoming' | 'none';

const DUE_TONE_CLASSES: Record<DueTone, string> = {
  overdue: 'text-red-600 dark:text-red-400',
  today: 'text-amber-700 dark:text-amber-300',
  tomorrow: 'text-orange-600 dark:text-orange-400',
  upcoming: 'text-slate-900 dark:text-slate-100',
  none: 'text-slate-400 dark:text-slate-500',
};

// Human-readable due date — "Overdue by 3 days" communicates urgency far better
// than a raw date. Falls back to a formatted date once far enough in the future.
const humanizeDueDate = (dueDate?: string | null, status?: string): { label: string; tone: DueTone } => {
  if (!dueDate) return { label: 'No due date', tone: 'none' };
  const due = new Date(dueDate);
  if (isNaN(due.getTime())) return { label: 'No due date', tone: 'none' };
  if (status === 'completed') return { label: format(due, 'MMM d, yyyy'), tone: 'none' };

  due.setHours(0, 0, 0, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.round((due.getTime() - today.getTime()) / 86400000);

  if (status === 'overdue' || diffDays < 0) {
    const days = Math.abs(diffDays);
    return { label: `Overdue by ${days} day${days === 1 ? '' : 's'}`, tone: 'overdue' };
  }
  if (diffDays === 0) return { label: 'Due today', tone: 'today' };
  if (diffDays === 1) return { label: 'Due tomorrow', tone: 'tomorrow' };
  if (diffDays <= 7) return { label: `Due in ${diffDays} days`, tone: 'upcoming' };
  return {
    label: `Due ${format(due, 'MMM d, yyyy')}`,
    tone: 'upcoming',
  };
};

// Merge the status pill + approval badge into one clear headline instead of two
// overlapping labels (e.g. "Rejected" + "rejected"). Only surfaces NEW information.
const approvalStatusContext = (approvalStatus?: string | null, status?: string): string | null => {
  if (!approvalStatus || approvalStatus === 'none') return null;
  if (approvalStatus.startsWith('waiting_on_')) {
    const name = approvalStatus
      .replace('waiting_on_', '')
      .split('_')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
    return `Waiting on ${name}`;
  }
  if (approvalStatus === 'rejected' || status === 'rejected') return 'Waiting for your changes';
  if (approvalStatus === 'partial') return 'Partially approved';
  if (approvalStatus === 'approved' && status !== 'completed') return 'Approved';
  return null;
};

type JourneyNodeState = 'done' | 'current' | 'upcoming' | 'return';

interface JourneyNode {
  key: string;
  name: string;
  role: string;
  state: JourneyNodeState;
}

// TaskJourney — the product's identity: workflow movement + backward accountability.
// Shows where a task originated, who holds it now, who approves next, and how it
// returns to the initiator. Built from existing approvers + task creator/assignee.
const TaskJourney = ({
  initiator,
  currentHolder,
  approvers,
  status,
}: {
  initiator: { name: string };
  currentHolder?: { id?: string; name: string } | null;
  approvers: any[];
  status: string;
}) => {
  const sorted = [...approvers].sort((a, b) => (a.levelOrder ?? 0) - (b.levelOrder ?? 0));
  const isComplete = status === 'completed';

  const nodes: JourneyNode[] = [];
  nodes.push({ key: 'initiator', name: initiator.name, role: 'Initiator', state: 'done' });

  // Current holder (assignee) if distinct from initiator and there is active work.
  if (currentHolder?.name && currentHolder.name !== initiator.name && !isComplete) {
    nodes.push({ key: 'holder', name: currentHolder.name, role: 'Working now', state: 'current' });
  }

  const currentApproverIdx = sorted.findIndex((a) => a.status === 'pending');
  sorted.forEach((a, idx) => {
    const name = a.approver?.name || 'Approver';
    let state: JourneyNodeState = 'upcoming';
    if (a.status === 'approved') state = 'done';
    else if (a.status === 'rejected' || a.status === 'changes_requested') state = 'return';
    else if (idx === currentApproverIdx && !isComplete) state = 'current';
    nodes.push({ key: `apr-${a.id ?? idx}`, name, role: `Approval L${a.levelOrder ?? idx + 1}`, state });
  });

  // Backward accountability: the task returns to the initiator on completion.
  nodes.push({
    key: 'return',
    name: initiator.name,
    role: isComplete ? 'Returned · Closed' : 'Returns here',
    state: isComplete ? 'done' : 'return',
  });

  const dotClass = (s: JourneyNodeState) =>
    s === 'done' ? 'bg-emerald-500'
    : s === 'current' ? 'bg-violet-500 ring-2 ring-violet-100 dark:ring-violet-900/40'
    : s === 'return' ? 'bg-slate-300 dark:bg-slate-600'
    : 'bg-slate-200 dark:bg-slate-700';

  const nameClass = (s: JourneyNodeState) =>
    s === 'current' ? 'text-violet-600 dark:text-violet-300 font-medium'
    : s === 'done' ? 'text-slate-500 dark:text-slate-400'
    : 'text-slate-400 dark:text-slate-500';

  // Minimal, git-history style single line — context, not a feature. No box,
  // no background, no header — just dots and names the eye can skim in passing.
  return (
    <div className="flex items-center gap-1 overflow-x-auto text-[12px]" title="Task journey">
      {nodes.map((node, idx) => (
        <div key={node.key} className="flex items-center gap-1 flex-shrink-0">
          {idx > 0 && <span className="text-slate-300 dark:text-slate-600" aria-hidden>&rsaquo;</span>}
          <span className={`h-1.5 w-1.5 rounded-full flex-shrink-0 ${dotClass(node.state)}`} aria-hidden />
          <span className={`leading-none truncate max-w-[100px] ${nameClass(node.state)}`} title={`${node.name} · ${node.role}`}>
            {node.name}
          </span>
        </div>
      ))}
    </div>
  );
};

const priorityLabel = (flag?: string | null) => {
  if (!flag || flag === 'NONE') return 'None';
  return flag.replace(/_/g, ' ').toLowerCase();
};

const approvalBadgeStyles: Record<string, string> = {
  pending: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  completed: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
  rejected: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300',
  partial: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300',
  none: 'bg-slate-100 text-slate-700 dark:bg-slate-800/60 dark:text-slate-300',
};

const statusBadgeStyles: Record<string, string> = {
  open: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
  in_progress: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
  pending_approval: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300',
  completed: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
  overdue: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
  rejected: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
};

const statusAccentStyles: Record<string, string> = {
  open: 'bg-blue-400',
  in_progress: 'bg-amber-400',
  pending_approval: 'bg-purple-400',
  completed: 'bg-emerald-400',
  rejected: 'bg-rose-400',
};

const STATUS_PILL_BASE =
  'inline-flex items-center gap-3 rounded-full px-3.5 py-1.5 text-xs font-semibold shadow-sm ring-1 ring-slate-900/10 transition focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-cyan-400 dark:ring-white/10';

const STATUS_PILL_COMPACT = 'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold';

const STATUS_OPTIONS = [
  { value: 'open', label: 'Open', description: 'Task yet to start' },
  { value: 'in_progress', label: 'In Progress', description: 'Work has started' },
  { value: 'pending_approval', label: 'Pending Approval', description: 'Waiting for reviewer sign-off' },
      { value: 'completed', label: 'Completed', description: 'Task completed and approved' },
  { value: 'rejected', label: 'Rejected', description: 'Changes requested' },
] as const;

const getStatusLabel = (value: string) =>
  STATUS_OPTIONS.find((option) => option.value === value)?.label ?? value;

const ChevronDownIcon = ({ className = '' }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path d="M6 9l6 6 6-6" />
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
    className={`h-5 w-5 ${className}`}
  >
    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
  </svg>
);

const CheckCircleIcon = ({ className = '' }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path d="M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z" />
    <path d="m9 12.5 2.2 2.2 4.3-4.4" />
  </svg>
);

const Spinner = ({ className = '' }: { className?: string }) => (
  <span
    className={`inline-block h-4 w-4 animate-spin rounded-full border-2 border-slate-400/70 border-t-transparent ${className}`}
  />
);

const formatCurrency = (value?: number | null) => {
  if (value === undefined || value === null) return '—';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value);
};

const formatDate = (value?: string | null, withTime = false) => {
  if (!value) return '—';
  try {
    const date = new Date(value);
    if (isNaN(date.getTime())) return '—';
    return format(date, withTime ? 'MMM dd, yyyy • HH:mm' : 'MMM dd, yyyy');
  } catch (error) {
    return '—';
  }
};

const parseRecurrenceSummary = (type?: string | null, rule?: string | null) => {
  if (!type || type === 'none') return 'Does not repeat';

  const base = type.charAt(0).toUpperCase() + type.slice(1);
  if (!rule) return `${base} recurrence`;

  try {
    const parsed = JSON.parse(rule);
    const interval = parsed.interval || 1;
    if (type === 'daily') {
      return `Every ${interval} day${interval > 1 ? 's' : ''}`;
    }
    if (type === 'weekly') {
      const days = (parsed.weekdays || [])
        .map((day: string) => day.slice(0, 2))
        .join(', ');
      const dayCount = (parsed.weekdays || []).length;
      const base = `Every ${interval} week${interval > 1 ? 's' : ''}`;
      if (!days) return base;
      if (dayCount > 1) {
        return `${base} on ${days} (${dayCount}× per week)`;
      }
      return `${base} on ${days}`;
    }
    if (type === 'monthly') {
      const day = parsed.monthlyDay || 1;
      return `Every ${interval} month${interval > 1 ? 's' : ''} on day ${day}`;
    }
    return `${base} recurrence`;
  } catch (error) {
    return `${base} recurrence`;
  }
};

const parseReminderSummary = (type?: string | null, frequency?: number, reminderRule?: string | null) => {
  if (!type || type === 'none') return 'No reminders';
  
  const typeLabel = type.charAt(0).toUpperCase() + type.slice(1);
  const freq = frequency || 1;
  
  // Parse reminderRule if available
  let parsedRule: { weekdays?: string[]; monthlyDay?: number } = {};
  if (reminderRule) {
    try {
      parsedRule = JSON.parse(reminderRule);
    } catch (e) {
      // Ignore parse errors
    }
  }
  
  let baseText = '';
  if (freq === 1) {
    baseText = typeLabel;
  } else {
    baseText = `Every ${freq} ${type === 'daily' ? 'days' : type === 'weekly' ? 'weeks' : 'months'}`;
  }
  
  // Add weekday information for weekly reminders
  if (type === 'weekly' && parsedRule.weekdays && parsedRule.weekdays.length > 0) {
    const weekdayMap: { [key: string]: string } = {
      'MO': 'Mon',
      'TU': 'Tue',
      'WE': 'Wed',
      'TH': 'Thu',
      'FR': 'Fri',
      'SA': 'Sat',
      'SU': 'Sun'
    };
    const weekdayLabels = parsedRule.weekdays
      .map(day => weekdayMap[day] || day)
      .join(', ');
    return `${baseText} (${weekdayLabels})`;
  }
  
  // Add day of month information for monthly reminders
  if (type === 'monthly' && parsedRule.monthlyDay) {
    return `${baseText} (Day ${parsedRule.monthlyDay})`;
  }
  
  return baseText;
};

// Relative time for attachment/comment rows — "2 hours ago", "Yesterday", falling
// back to an absolute date once far enough in the past to stay glanceable.
const formatRelativeTime = (value?: string | null): string => {
  if (!value) return '—';
  try {
    const date = new Date(value);
    if (isNaN(date.getTime())) return '—';
    const now = new Date();
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    const isYesterday =
      date.getDate() === yesterday.getDate() &&
      date.getMonth() === yesterday.getMonth() &&
      date.getFullYear() === yesterday.getFullYear();
    if (isYesterday) return 'Yesterday';
    const diffDays = (now.getTime() - date.getTime()) / 86400000;
    if (diffDays < 7) return formatDistanceToNowStrict(date, { addSuffix: true });
    return format(date, 'MMM d, yyyy');
  } catch {
    return '—';
  }
};

const formatFileSize = (bytes?: number | null): string => {
  if (!bytes || bytes <= 0) return '';
  const units = ['B', 'KB', 'MB', 'GB'];
  let size = bytes;
  let unitIndex = 0;
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex++;
  }
  return `${size.toFixed(size < 10 && unitIndex > 0 ? 1 : 0)} ${units[unitIndex]}`;
};

type AttachmentKind = 'image' | 'pdf' | 'sheet' | 'doc' | 'generic';

const getAttachmentKind = (filename: string, mimeType?: string | null): AttachmentKind => {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  if (mimeType?.startsWith('image/') || ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].includes(ext)) return 'image';
  if (mimeType?.includes('pdf') || ext === 'pdf') return 'pdf';
  if (mimeType?.includes('sheet') || mimeType?.includes('excel') || ['xls', 'xlsx', 'csv'].includes(ext)) return 'sheet';
  if (mimeType?.includes('word') || ['doc', 'docx'].includes(ext)) return 'doc';
  return 'generic';
};

const ATTACHMENT_ICON_STYLES: Record<AttachmentKind, string> = {
  image: 'bg-violet-50 text-violet-600 dark:bg-violet-900/20 dark:text-violet-400',
  pdf: 'bg-red-50 text-red-500 dark:bg-red-900/20 dark:text-red-400',
  sheet: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-400',
  doc: 'bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400',
  generic: 'bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500',
};

// Compact document icon, color-coded by file kind — same silhouette throughout
// so the row reads as a clean list, not a grid of mismatched icons.
const AttachmentIcon = ({ kind, className = '' }: { kind: AttachmentKind; className?: string }) => (
  <span className={`inline-flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-md ${ATTACHMENT_ICON_STYLES[kind]} ${className}`}>
    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M13 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V9z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M13 3v6h6" />
    </svg>
  </span>
);

const EyeIcon = ({ className = '' }: { className?: string }) => (
  <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
  </svg>
);

const DownloadIcon = ({ className = '' }: { className?: string }) => (
  <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M7.5 12l4.5 4.5m0 0l4.5-4.5M12 16.5V3" />
  </svg>
);

const MoreIcon = ({ className = '' }: { className?: string }) => (
  <svg className={className} fill="currentColor" viewBox="0 0 24 24">
    <circle cx="5" cy="12" r="1.8" />
    <circle cx="12" cy="12" r="1.8" />
    <circle cx="19" cy="12" r="1.8" />
  </svg>
);

const TaskDetailNew = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const useWorkspaceV2 = isTaskWorkspaceV2Enabled();
  const workspaceQuery = useTaskWorkspaceQuery(id, { enabled: useWorkspaceV2 });
  const workspaceData = workspaceQuery.data;

  const [task, setTask] = useState<Task | null>(null);
  // V2 workspace P0 DTO is intentionally lightweight and omits description +
  // several detail fields. We hydrate those from the full overview payload and
  // merge them UNDER the DTO-mapped task (DTO wins on workflow-derived fields).
  const [taskExtras, setTaskExtras] = useState<Partial<Task> | null>(null);
  const [timeline, setTimeline] = useState<TimelineItem[]>([]);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [attachmentMenuOpenId, setAttachmentMenuOpenId] = useState<string | null>(null);
  const [approvers, setApprovers] = useState<any[]>([]);
  const [users, setUsers] = useState<UserOption[]>([]);
  const [hasBeenForwarded, setHasBeenForwarded] = useState(false);
  const [checklistItems, setChecklistItems] = useState<Array<{ id: string; title: string; completed: boolean }>>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [comment, setComment] = useState('');
  const [commentBusy, setCommentBusy] = useState(false);
  const [showForward, setShowForward] = useState(false);
  const [forwardUserId, setForwardUserId] = useState('');
  const [forwardInstruction, setForwardInstruction] = useState('');
  const [forwardBusy, setForwardBusy] = useState(false);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);
  const [approveBusy, setApproveBusy] = useState(false);
  const [rejectBusy, setRejectBusy] = useState(false);
  const [showRejectionModal, setShowRejectionModal] = useState(false);
  const [rejectionType, setRejectionType] = useState<'reject' | 'suggest_changes'>('reject');
  const [stopRecurringBusy, setStopRecurringBusy] = useState(false);
  const [showStopRecurringModal, setShowStopRecurringModal] = useState(false);
  const [incompleteChildrenCount, setIncompleteChildrenCount] = useState(0);
  const [showAcknowledgeModal, setShowAcknowledgeModal] = useState(false);
  const [acknowledgeComment, setAcknowledgeComment] = useState('');
  const [acknowledgeBusy, setAcknowledgeBusy] = useState(false);
  const [showDueDateRequestModal, setShowDueDateRequestModal] = useState(false);
  const [dueDateRequestNewDate, setDueDateRequestNewDate] = useState<Date | null>(null);
  const [showCreateSubtaskModal, setShowCreateSubtaskModal] = useState(false);
  const [refreshSubtasks, setRefreshSubtasks] = useState(0);
  const [reviewSubtasksBusy, setReviewSubtasksBusy] = useState(false);
  const [subtasks, setSubtasks] = useState<any[]>([]);
  // Starts true so the lazy-mounted list shows a spinner (not an empty state)
  // during the brief window between becoming visible and the first fetch resolving.
  const [subtasksLoading, setSubtasksLoading] = useState(true);
  // Subtasks are a P1/P2 section (often below the fold): defer loading until the
  // section scrolls into view so opening a task with a large subtask tree stays fast.
  const [subtasksVisible, setSubtasksVisible] = useState(false);
  const subtasksSectionRef = useRef<HTMLDivElement | null>(null);
  const [subtaskPlanningView, setSubtaskPlanningView] = useState<'graph' | 'gantt' | 'risk'>('graph');
  // Planning charts are a heavy, secondary view: collapsed by default and only
  // rendered (charts mounted) once the user expands it.
  const [planningChartsExpanded, setPlanningChartsExpanded] = useState(false);
  const [riskFilter, setRiskFilter] = useState<'all' | 'blocked' | 'slipping' | 'high_impact'>('all');
  const [workingDaysSettings, setWorkingDaysSettings] = useState<OrganizationWorkingDaysSettings>(DEFAULT_WORKING_DAYS_SETTINGS);
  const [dueDateRequestReason, setDueDateRequestReason] = useState('');
  const [dueDateRequestBusy, setDueDateRequestBusy] = useState(false);
  const [dueDateChangeRequests, setDueDateChangeRequests] = useState<any[]>([]);
  const [showDueDateRequests, setShowDueDateRequests] = useState(false);
  const [syncChecklistBusy, setSyncChecklistBusy] = useState(false);
  const [showDuplicateModal, setShowDuplicateModal] = useState(false);
  
  // Add Approvers Modal state
  const [searchParams, setSearchParams] = useSearchParams();
  const [showAddApproversModal, setShowAddApproversModal] = useState(false);
  const [newApprovers, setNewApprovers] = useState<Array<{approverUserId: string, levelOrder: number}>>([]);
  const [addApproversBusy, setAddApproversBusy] = useState(false);

  const handleSuggestChanges = async (reason: string = '') => {
    if (!id || rejectBusy) return;
    
    setRejectBusy(true);
    try {
      const response = await api.post(`/tasks/${id}/reject`, { 
        reason: reason || undefined,
        rejectionType: 'suggest_changes'
      });
      await Promise.all([fetchTask(), fetchTimeline(), fetchApprovers(), fetchApprovalBucket()]);
      invalidateTaskListQueries(queryClient, id);
      setShowRejectionModal(false);
    } catch (error: any) {
      const errorMsg = error.response?.data?.error || 'Failed to suggest changes';
      alert(errorMsg);
      console.error('Suggest changes error:', error);
    } finally {
      setRejectBusy(false);
    }
  };
  const [approvalBucketTaskIds, setApprovalBucketTaskIds] = useState<Set<string>>(new Set());

  const isMobile = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(max-width: 768px)').matches;
  }, []);
  const [mobileTab, setMobileTab] = useState<'comments' | 'activity'>('comments');
  const [activityOpen, setActivityOpen] = useState(false);

  // Computed values (need to be declared before useEffects that use them)
  const isAdmin = user?.role === 'admin';

  // Scroll to top when navigating between tasks
  useEffect(() => {
    scrollAppToTop();
    if (useWorkspaceV2) {
      setTask(null);
      setTaskExtras(null);
      setIsLoading(true);
    }
  }, [id, useWorkspaceV2]);

  // P0 — hydrate task from workspace DTO, enriched with overview extras (description, etc.)
  useEffect(() => {
    if (!useWorkspaceV2 || !workspaceData) return;
    const mapped = mapWorkspaceToTask(workspaceData) as Task;
    // Spread extras first so the DTO-derived fields (status, approvalStatus,
    // priorityFlag, creator/assignee, project/folder) always take precedence.
    setTask({ ...(taskExtras ?? {}), ...mapped } as Task);
    setHasBeenForwarded(workspaceData.flags.hasBeenForwarded);
    setIsLoading(false);
  }, [useWorkspaceV2, workspaceData, taskExtras]);

  useEffect(() => {
    if (!useWorkspaceV2) return;
    if (workspaceQuery.isLoading) {
      setIsLoading(true);
    } else if (workspaceQuery.isError) {
      setIsLoading(false);
    }
  }, [useWorkspaceV2, workspaceQuery.isLoading, workspaceQuery.isError]);

  useEffect(() => {
    const loadInitial = async () => {
      if (useWorkspaceV2) {
        // P1 — background context; page is already interactive from workspace P0
        try {
          await Promise.all([
            fetchTaskExtras(),
            fetchTimeline(),
            fetchAttachments(),
            fetchUsers(),
            fetchApprovers(),
            fetchDueDateChangeRequests(),
            fetchWorkingDaysSettings(),
          ]);
        } catch {
          // Non-blocking — sections show their own empty/loading states
        }
        return;
      }

      try {
        setIsLoading(true);
        await Promise.all([
          fetchTask(),
          fetchTimeline(),
          fetchAttachments(),
          fetchUsers(),
          fetchApprovers(),
          fetchApprovalBucket(),
          fetchChecklistItems(),
          fetchDueDateChangeRequests(),
          fetchWorkingDaysSettings(),
        ]);
      } finally {
        setIsLoading(false);
      }
    };
    loadInitial();
  }, [id, useWorkspaceV2]);

  // Reset subtask section state when navigating to a different task.
  useEffect(() => {
    setSubtasksVisible(false);
    setSubtasks([]);
    setSubtasksLoading(true);
  }, [id]);

  // Mark the subtasks section visible once it scrolls near the viewport.
  // Must wait until the main layout is rendered (isLoading=false); otherwise the
  // ref is not mounted when task arrives and the observer never attaches.
  useLayoutEffect(() => {
    if (subtasksVisible || isLoading || !task) return;
    const el = subtasksSectionRef.current;
    if (!el) return;

    const reveal = () => setSubtasksVisible(true);

    // Synchronous check — handles sections already on screen when the page paints.
    const rect = el.getBoundingClientRect();
    const margin = 300;
    if (rect.top < window.innerHeight + margin && rect.bottom > -margin) {
      reveal();
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          reveal();
          observer.disconnect();
        }
      },
      { rootMargin: `${margin}px` }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [subtasksVisible, task, isLoading]);

  // Load subtasks only after the section becomes visible; also refetch on demand
  // (after create/review/delete) but only once the section is in play.
  useEffect(() => {
    if (id && subtasksVisible) {
      fetchSubtasks();
    }
  }, [refreshSubtasks, id, subtasksVisible]);

  // Check for action parameter to open Add Approvers modal
  useEffect(() => {
    const action = searchParams.get('action');
    
    if (action === 'add-approvers' && task && user && user.role === 'admin') {
      setShowAddApproversModal(true);
      
      // Clean up URL parameter
      const newSearchParams = new URLSearchParams(searchParams);
      newSearchParams.delete('action');
      setSearchParams(newSearchParams, { replace: true });
    }
  }, [task, user, searchParams, setSearchParams]);

  // Listen for custom event to open create subtask modal
  useEffect(() => {
    const handleOpenCreateSubtaskModal = (event: any) => {
      if (event.detail?.parentTaskId === id) {
        setShowCreateSubtaskModal(true);
      }
    };

    window.addEventListener('openCreateSubtaskModal', handleOpenCreateSubtaskModal);
    return () => {
      window.removeEventListener('openCreateSubtaskModal', handleOpenCreateSubtaskModal);
    };
  }, [id]);

  const fetchSubtasks = async () => {
    if (!id) return;
    try {
      setSubtasksLoading(true);
      const response = await api.get(`/subtasks/tasks/${id}/subtasks`);
      setSubtasks(response.data || []);
    } catch (error) {
      console.error('Failed to fetch subtasks:', error);
      setSubtasks([]);
    } finally {
      setSubtasksLoading(false);
    }
  };

  const fetchWorkingDaysSettings = async () => {
    try {
      const [holidaysResponse, saturdayConfigResponse] = await Promise.all([
        api.get('/bank-holidays'),
        api.get('/bank-holidays/saturday-config')
      ]);
      const holidayDates = (holidaysResponse.data || []).map((h: any) => h.date).filter(Boolean);
      const saturdayWorking = (saturdayConfigResponse.data?.saturdayWorking || 'all') as
        'none' | 'all' | 'alternate' | '2nd_4th';
      const workingDays = saturdayWorking === 'none' ? [1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5];
      setWorkingDaysSettings({
        workingDays,
        holidays: holidayDates
      });
    } catch (error) {
      console.error('Failed to fetch working days settings:', error);
      setWorkingDaysSettings(DEFAULT_WORKING_DAYS_SETTINGS);
    }
  };

  const fetchTask = async () => {
    if (!id) return;
    if (useWorkspaceV2) {
      await Promise.all([
        queryClient.invalidateQueries(['task-workspace', id]),
        fetchTaskExtras(),
      ]);
      return;
    }
    // Overview view: task header + bounded relations only. Comments, attachments
    // and checklist are loaded lazily via their own endpoints below, so we skip
    // the unbounded arrays here to keep this first paint fast.
    const response = await api.get(`/tasks/${id}?view=overview`);
    setTask(response.data);
  };

  // V2 only: hydrate the detail fields the workspace P0 DTO omits (description,
  // department, budget, recurrence, reminder, rejection reason, subtask review).
  const fetchTaskExtras = async () => {
    if (!id || !useWorkspaceV2) return;
    try {
      const { data } = await api.get(`/tasks/${id}?view=overview`);
      if (!data) return;
      setTaskExtras({
        description: data.description ?? undefined,
        rejectionReason: data.rejectionReason ?? undefined,
        requiresResubmission: data.requiresResubmission ?? undefined,
        priorityNotes: data.priorityNotes ?? undefined,
        amount: data.amount ?? undefined,
        department: data.department ?? undefined,
        recurrenceType: data.recurrenceType ?? undefined,
        recurrenceRule: data.recurrenceRule ?? undefined,
        reminderType: data.reminderType ?? undefined,
        reminderFrequency: data.reminderFrequency ?? undefined,
        reminderRule: data.reminderRule ?? undefined,
        lastReminderSentAt: data.lastReminderSentAt ?? undefined,
        reminderAcknowledgedAt: data.reminderAcknowledgedAt ?? undefined,
        subtasksReviewed: data.subtasksReviewed ?? undefined,
        subtasksReviewedAt: data.subtasksReviewedAt ?? undefined,
        subtasksReviewedByUser: data.subtasksReviewedByUser ?? undefined,
      });
    } catch (error) {
      console.error('Failed to fetch task detail fields:', error);
    }
  };

  const fetchChecklistItems = async () => {
    if (!id) return;
    try {
      const response = await api.get(`/tasks/${id}/checklist`);
      setChecklistItems(response.data || []);
    } catch (error) {
      console.error('Failed to fetch checklist items:', error);
      setChecklistItems([]);
    }
  };

  const fetchDueDateChangeRequests = async () => {
    if (!id) return;
    try {
      const response = await api.get(`/tasks/${id}/due-date-change-requests`);
      setDueDateChangeRequests(response.data || []);
    } catch (error) {
      console.error('Failed to fetch due date change requests:', error);
      setDueDateChangeRequests([]);
    }
  };

  const handleRequestDueDateChange = async () => {
    if (!id || !dueDateRequestNewDate) {
      alert('Please select a new due date');
      return;
    }

    try {
      setDueDateRequestBusy(true);
      await api.post(`/tasks/${id}/request-due-date-change`, {
        newDueDate: dueDateRequestNewDate.toISOString().split('T')[0],
        reason: dueDateRequestReason.trim() || undefined,
      });
      setShowDueDateRequestModal(false);
      setDueDateRequestNewDate(null);
      setDueDateRequestReason('');
      await Promise.all([fetchTask(), fetchTimeline(), fetchDueDateChangeRequests()]);
      alert('Due date change request submitted successfully');
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to submit due date change request');
    } finally {
      setDueDateRequestBusy(false);
    }
  };

  const handleApproveDueDateRequest = async (requestId: string, comment?: string) => {
    if (!id) return;
    try {
      await api.post(`/tasks/${id}/due-date-change-requests/${requestId}/approve`, {
        reviewComment: comment || undefined,
      });
      await Promise.all([fetchTask(), fetchTimeline(), fetchDueDateChangeRequests()]);
      alert('Due date change request approved');
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to approve request');
    }
  };

  const handleRejectDueDateRequest = async (requestId: string, comment?: string) => {
    if (!id) return;
    try {
      await api.post(`/tasks/${id}/due-date-change-requests/${requestId}/reject`, {
        reviewComment: comment || undefined,
      });
      await Promise.all([fetchTask(), fetchTimeline(), fetchDueDateChangeRequests()]);
      alert('Due date change request rejected');
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to reject request');
    }
  };

  // Add Approvers handler
  const handleAddApprover = () => {
    setNewApprovers([...newApprovers, { approverUserId: '', levelOrder: newApprovers.length + 1 }]);
  };

  const handleRemoveApprover = (index: number) => {
    const updated = newApprovers.filter((_, i) => i !== index);
    // Recalculate level orders
    const reordered = updated.map((a, i) => ({ ...a, levelOrder: i + 1 }));
    setNewApprovers(reordered);
  };

  const handleApproverChange = (index: number, field: 'approverUserId' | 'levelOrder', value: string | number) => {
    const updated = [...newApprovers];
    updated[index] = { ...updated[index], [field]: value };
    setNewApprovers(updated);
  };

  const handleSubmitApprovers = async () => {
    if (!id || newApprovers.length === 0) {
      alert('Please add at least one approver');
      return;
    }

    // Validate all approvers have userId
    const invalidApprovers = newApprovers.filter(a => !a.approverUserId);
    if (invalidApprovers.length > 0) {
      alert('Please select a user for all approvers');
      return;
    }

    try {
      setAddApproversBusy(true);
      await api.post(`/tasks/${id}/approvers`, {
        approvers: newApprovers,
        overrideExisting: false,
      });
      alert('Approvers added successfully!');
      setShowAddApproversModal(false);
      setNewApprovers([]);
      await Promise.all([fetchTask(), fetchApprovers(), fetchTimeline()]);
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to add approvers');
    } finally {
      setAddApproversBusy(false);
    }
  };

  const fetchTimeline = async () => {
    if (!id) return;
    try {
    const response = await api.get(`/tasks/${id}/timeline`);
      const timelineData = response.data || [];
      setTimeline(timelineData);
      
      // Check if task has been forwarded (has any forwarding action in timeline)
      const forwarded = timelineData.some((item: any) => 
        item.action === 'forwarded' || 
        item.action === 'task_forwarded' ||
        item.description?.toLowerCase().includes('forwarded')
      );
      setHasBeenForwarded(forwarded);
    } catch (error: any) {
      console.error('Failed to fetch timeline:', error);
      // Set empty timeline instead of crashing
      setTimeline([]);
      setHasBeenForwarded(false);
      // Only log non-404 errors (404 might mean route doesn't exist yet)
      if (error.response?.status !== 404) {
        console.warn('Timeline fetch failed:', error.response?.data?.error || error.message);
      }
    }
  };

  const fetchApprovers = async () => {
    if (!id) return;
    try {
      const response = await api.get(`/tasks/${id}/approvers`);
      setApprovers(response.data || []);
    } catch (error) {
      // Gracefully handle if endpoint doesn't exist
      setApprovers([]);
    }
  };

  const fetchAttachments = async () => {
    if (!id) return;
    const response = await api.get(`/tasks/${id}/attachments`);
    setAttachments(response.data);
  };

  const fetchUsers = async () => {
    const response = await api.get('/users');
    setUsers(response.data);
  };

  const fetchApprovalBucket = async () => {
    try {
      const response = await api.get('/approvals/pending', {
        params: { limit: 100, types: 'task' },
      });
      const items = response.data?.items ?? [];
      const pendingTaskIds = items
        .filter((item: { status: string; targetId: string }) => item.status === 'pending')
        .map((item: { targetId: string }) => item.targetId);
      setApprovalBucketTaskIds(new Set(pendingTaskIds));
    } catch (error) {
      console.error('Failed to fetch approval bucket:', error);
      setApprovalBucketTaskIds(new Set());
    }
  };

  const isAssignee = task && user?.id === task.assignee?.id;
  const isCreator = task?.creator.id === user?.id;
  const canEdit = workspaceData?.actions?.canEdit ?? (isAdmin || isCreator);
  const canViewPlanningCharts = isAdmin || isCreator;
  const subtaskDependencies = useMemo(() => {
    const deps = subtasks.flatMap((s: any) => s.blockedBy || []);
    const map = new Map<string, any>();
    deps.forEach((d: any) => {
      if (d?.id) {
        map.set(d.id, d);
      }
    });
    return Array.from(map.values());
  }, [subtasks]);
  const subtaskRiskRows = useMemo(() => {
    const downstreamCountById = new Map<string, number>();
    subtaskDependencies.forEach((d: any) => {
      const predecessorId = d?.dependsOnId || d?.dependsOn?.id;
      if (predecessorId) {
        downstreamCountById.set(predecessorId, (downstreamCountById.get(predecessorId) || 0) + 1);
      }
    });

    // Use transitive metrics so multi-hop chains (A &#x2192; B &#x2192; C) reflect upstream forecasts.
    const metricsMap = buildPlanningMetricsMap(subtasks as any, workingDaysSettings);

    const rows = (subtasks || []).map((s: any) => {
      const metrics = metricsMap.get(s.id) ?? buildSubtaskPlanningMetrics(s, workingDaysSettings);
      const downstreamCount = downstreamCountById.get(s.id) || 0;
      const riskScore =
        (s.status === 'blocked' ? 50 : 0)
        + metrics.currentDelayDays * 12
        + Math.max(0, metrics.forecastVarianceDays) * 10
        + metrics.dependencyDelayDays * 5
        + downstreamCount * 8;

      return {
        id: s.id,
        title: s.title,
        status: s.status,
        assigneeName: s.assignee?.name || 'Unassigned',
        baselineDue: metrics.baselineDue,
        forecastDue: metrics.forecastDue,
        dependencyDelayDays: metrics.dependencyDelayDays,
        forecastVarianceDays: metrics.forecastVarianceDays,
        currentDelayDays: metrics.currentDelayDays,
        delayAttribution: metrics.delayAttribution,
        delayHeadline: metrics.delayHeadline,
        downstreamCount,
        riskScore,
        drivingLabel: metrics.drivingDependency
          ? `${metrics.drivingDependency.dependsOnTitle} (${metrics.drivingDependency.type === 'finish_to_start' ? 'FS' : 'SS'})`
          : 'Manual / no dependency'
      };
    });

    return rows.sort((a, b) => b.riskScore - a.riskScore);
  }, [subtasks, subtaskDependencies, workingDaysSettings]);

  const riskFilterCounts = useMemo(() => ({
    all: subtaskRiskRows.length,
    blocked: subtaskRiskRows.filter(r => r.status === 'blocked').length,
    slipping: subtaskRiskRows.filter(r => r.currentDelayDays > 3 || r.forecastVarianceDays > 3).length,
    high_impact: subtaskRiskRows.filter(r => r.downstreamCount >= 2 || r.riskScore >= 50).length,
  }), [subtaskRiskRows]);

  const filteredSubtaskRiskRows = useMemo(() => {
    switch (riskFilter) {
      case 'blocked':
        return subtaskRiskRows.filter(r => r.status === 'blocked');
      case 'slipping':
        return subtaskRiskRows.filter(r => r.currentDelayDays > 3 || r.forecastVarianceDays > 3);
      case 'high_impact':
        return subtaskRiskRows.filter(r => r.downstreamCount >= 2 || r.riskScore >= 50);
      case 'all':
      default:
        return subtaskRiskRows;
    }
  }, [subtaskRiskRows, riskFilter]);
  
  // Check if user is a pending approver
  const isPendingApprover = task && approvers.some(
    (a: any) => (a.approverUserId === user?.id || a.approver?.id === user?.id) && a.status === 'pending'
  );
  
  // Can request due date change if: assignee, admin, or pending approver (but not creator)
  const canRequestDueDateChange = !isCreator && (isAssignee || isAdmin || isPendingApprover);

  // Helper function to check if task is overdue
  const isTaskOverdue = (task: Task | null): boolean => {
    if (!task) return false;
    if (task.status === 'overdue') return true;
    if (!task.dueDate || task.status === 'completed') return false;
    try {
      const dueDate = new Date(task.dueDate);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      dueDate.setHours(0, 0, 0, 0);
      return dueDate < today;
    } catch {
      return false;
    }
  };

  const handleForwardClick = () => {
    if (isTaskOverdue(task)) {
      alert('âš ï¸ Warning: This task is overdue. Overdue tasks cannot be forwarded. Please complete the task or update its status first.');
      return;
    }
    setShowForward(true);
  };

  const availableActions = () => {
    if (!task) return [];
    // Only assignee or admin can perform actions
    if (!isAssignee && !isAdmin) return [];
    
    if (task.status === 'open') {
      return [
        {
          label: 'Start Task',
          onClick: () => updateStatus('in_progress'),
        },
      ];
    }
    if (task.status === 'in_progress' || task.status === 'at_risk' || task.status === 'overdue') {
      return [
        {
          label: 'Submit for Approval',
          onClick: () => submitForApproval(),
        },
        {
          label: 'Forward Task',
          onClick: () => setShowForward(true),
        },
        {
          label: 'Mark Back to Open',
          onClick: () => updateStatus('open'),
        },
      ];
    }
    if (task.status === 'pending_approval' && isAdmin) {
      return [
        {
          label: 'Approve Task',
          onClick: () => handleApprove(),
        },
        {
          label: 'Reject Task',
          onClick: () => handleReject(),
        },
      ];
    }
    return [];
  };

  const handleReviewSubtasks = async () => {
    if (!id || reviewSubtasksBusy) return;
    
    try {
      setReviewSubtasksBusy(true);
      await api.post(`/tasks/${id}/review-subtasks`);
      await Promise.all([fetchTask(), fetchTimeline(), fetchSubtasks()]);
      alert('âœ… Subtasks reviewed successfully. You can now submit for approval.');
    } catch (error: any) {
      const errorMessage = error.response?.data?.message || error.response?.data?.error || 'Failed to review subtasks';
      alert(`âš ï¸ ${errorMessage}`);
    } finally {
      setReviewSubtasksBusy(false);
    }
  };

  const submitForApproval = async () => {
    if (!id) return;
    
    // Check if there are checklist items
    if (checklistItems.length > 0) {
      // Check if all checklist items are completed
      const incompleteItems = checklistItems.filter(item => !item.completed);
      if (incompleteItems.length > 0) {
        alert(`âš ï¸ Cannot submit for approval: ${incompleteItems.length} checklist item(s) are not completed. Please complete all checklist items before submitting.`);
        return;
      }
    }
    
    // âœ… Check if all subtasks are completed
    try {
      const subtasksResponse = await api.get(`/subtasks/tasks/${id}/subtasks`);
      const subtasks = subtasksResponse.data;
      
      if (subtasks && subtasks.length > 0) {
        const incompleteSubtasks = subtasks.filter((s: any) => s.status !== 'completed');
        
        if (incompleteSubtasks.length > 0) {
          alert(
            `âš ï¸ Cannot submit for approval: ${incompleteSubtasks.length} subtask(s) must be completed first.\n\n` +
            `Incomplete subtasks:\n${incompleteSubtasks.map((s: any) => `• ${s.title}`).join('\n')}`
          );
          return;
        }
        
        // Note: Backend will validate that all subtasks are individually approved
        // The backend provides better error messages with specific subtask details
      }
    } catch (error: any) {
      // If we can't fetch subtasks, log error but continue (backward compatibility)
      console.error('Failed to check subtasks:', error);
    }
    
    try {
      await api.post(`/tasks/${id}/complete`);
      await Promise.all([fetchTask(), fetchTimeline(), fetchChecklistItems()]);
    } catch (error: any) {
      // Show detailed error message from backend (includes blocked subtasks details)
      const errorMessage = error.response?.data?.message || error.response?.data?.error || 'Failed to submit for approval';
      alert(errorMessage);
    }
  };

  const updateStatus = async (status: string) => {
    if (!id || !task) return;
    if (['pending_approval', 'completed'].includes(task.status)) {
      alert(
        task.status === 'pending_approval'
          ? 'This task is awaiting approval. Use the Approve button instead of changing status.'
          : 'Completed tasks cannot be changed back from here.',
      );
      return;
    }
    const patchable = ['open', 'in_progress', 'rejected'];
    if (!patchable.includes(status)) {
      alert(`Status "${status}" must be set through the task workflow (e.g. Submit for Approval).`);
      return;
    }
    try {
      setStatusBusy(true);
      await api.patch(`/tasks/${id}/status`, { status });
      await Promise.all([fetchTask(), fetchTimeline()]);
      invalidateTaskListQueries(queryClient, id);
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to update status');
    } finally {
      setStatusBusy(false);
    }
  };

  const handleInlineStatusChange = async (nextStatus: string) => {
    setStatusMenuOpen(false);
    if (!task || !id) return;
    if (task.status === nextStatus) return;
    if (['pending_approval', 'completed'].includes(task.status)) {
      alert('This task is in a workflow state that cannot be changed here.');
      return;
    }

    const previousStatus = task.status;
    setStatusBusy(true);
    setTask((current) => (current ? { ...current, status: nextStatus } : current));

    try {
      await api.patch(`/tasks/${id}/status`, { status: nextStatus });
      await Promise.all([fetchTask(), fetchTimeline()]);
      invalidateTaskListQueries(queryClient, id);
    } catch (error: any) {
      setTask((current) => (current ? { ...current, status: previousStatus } : current));
      alert(error.response?.data?.error || 'Failed to update status');
    } finally {
      setStatusBusy(false);
      setStatusMenuOpen(false);
    }
  };

  const WEEKDAYS = [
    { value: 'MO', label: 'Mon' },
    { value: 'TU', label: 'Tue' },
    { value: 'WE', label: 'Wed' },
    { value: 'TH', label: 'Thu' },
    { value: 'FR', label: 'Fri' },
    { value: 'SA', label: 'Sat' },
    { value: 'SU', label: 'Sun' },
  ];


  const { fetchConversations } = useChatStore();

  const handleAddComment = async (value?: string, mentionedUserIds?: string[]) => {
    const content = (value ?? comment).trim();
    if (!content || !id) return;
    try {
      setCommentBusy(true);
      await api.post(`/tasks/${id}/comments`, { content, mentionedUserIds: mentionedUserIds ?? [] });
      setComment('');
      // Refresh timeline and task
      await Promise.all([fetchTask(), fetchTimeline()]);
      // Refresh chat so @mentioned user sees the new conversation
      if (mentionedUserIds?.length) {
        fetchConversations();
      }
    } catch (error) {
      alert('Failed to add comment');
    } finally {
      setCommentBusy(false);
    }
  };

  const handleEditComment = async (
    commentId: string,
    content: string,
    mentionedUserIds?: string[],
  ) => {
    if (!id) return;
    try {
      await api.put(`/tasks/${id}/comments/${commentId}`, {
        content,
        mentionedUserIds: mentionedUserIds ?? [],
      });
      await Promise.all([fetchTask(), fetchTimeline()]);
    } catch (error: any) {
      alert(error?.response?.data?.error || 'Failed to update comment');
      throw error; // keep the editor open
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!id) return;
    try {
      await api.delete(`/tasks/${id}/comments/${commentId}`);
      await Promise.all([fetchTask(), fetchTimeline()]);
    } catch (error: any) {
      alert(error?.response?.data?.error || 'Failed to delete comment');
      throw error;
    }
  };

  const handleForwardTask = async () => {
    if (!id || !forwardUserId) {
      alert('Please select a user to forward to');
      return;
    }
    
    // Check if task is overdue before forwarding
    if (isTaskOverdue(task)) {
      alert('âš ï¸ Warning: This task is overdue. Overdue tasks cannot be forwarded. Please complete the task or update its status first.');
      return;
    }
    
    try {
      setForwardBusy(true);
      await api.post(`/tasks/${id}/forward`, { 
        toUserId: forwardUserId,
        instruction: forwardInstruction.trim() || undefined // Send instruction if provided
      });
      setShowForward(false);
      setForwardUserId('');
      setForwardInstruction(''); // Reset instruction
      await Promise.all([fetchTask(), fetchTimeline()]);
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to forward task');
    } finally {
      setForwardBusy(false);
    }
  };

  const handleAttachmentUpload = async (files: FileList | null) => {
    if (!files || !id) return;

    try {
      setUploadBusy(true);

      // 2MB is PER FILE (not combined across all attachments on the task).
      const MAX_FILE_SIZE = 2 * 1024 * 1024;
      const fileArray = Array.from(files);
      const { compressFiles } = await import('../utils/fileCompression');
      // Images only are compressed; Excel/PDF/etc. pass through unchanged.
      const compressedFiles = await compressFiles(fileArray, {
        maxSizeMB: 1,
        maxWidthOrHeight: 1920,
      });

      const tooLarge = compressedFiles
        .filter((file) => file.size > MAX_FILE_SIZE)
        .map((file) => `${file.name} (${(file.size / 1024 / 1024).toFixed(2)} MB)`);

      if (tooLarge.length > 0) {
        alert(
          `Each attachment must be 2 MB or less (limit is per file, not total).\n\nToo large:\n${tooLarge.join('\n')}`,
        );
      }

      const uploadable = compressedFiles
        .map((compressedFile, i) => ({ compressedFile, originalFile: fileArray[i] }))
        .filter(({ compressedFile }) => compressedFile.size <= MAX_FILE_SIZE);

      if (uploadable.length === 0) return;

      const failures: string[] = [];
      let uploaded = 0;

      // Upload one-by-one; continue after a failure so one bad Excel doesn't block the rest.
      for (const { compressedFile, originalFile } of uploadable) {
        const fileToUpload =
          !compressedFile.name ||
          compressedFile.name === 'blob' ||
          compressedFile.name.startsWith('blob.') ||
          compressedFile.name !== originalFile.name
            ? new File([compressedFile], originalFile.name, {
                type: compressedFile.type || originalFile.type,
                lastModified: originalFile.lastModified,
              })
            : compressedFile;

        const data = new FormData();
        data.append('file', fileToUpload, originalFile.name);

        try {
          await api.post(`/tasks/${id}/attachments`, data, {
            headers: { 'Content-Type': 'multipart/form-data' },
            timeout: 120_000,
          });
          uploaded += 1;
        } catch (error: any) {
          const msg =
            error.response?.data?.error ||
            error.message ||
            'Failed to upload';
          failures.push(`${originalFile.name}: ${msg}`);
        }
      }

      await Promise.all([fetchAttachments(), fetchTimeline()]);

      if (failures.length > 0) {
        alert(
          uploaded > 0
            ? `Uploaded ${uploaded} file(s). ${failures.length} failed:\n${failures.join('\n')}`
            : `Upload failed:\n${failures.join('\n')}`,
        );
      }
    } catch (error: any) {
      const errorMsg = error.response?.data?.error || 'Failed to upload attachment';
      alert(errorMsg);
    } finally {
      setUploadBusy(false);
    }
  };

  const handleAttachmentDelete = async (attachmentId: string) => {
    if (!id) return;
    if (!(await confirmDelete({ title: 'Remove attachment', mode: 'hold', actionLabel: 'Remove' }))) return;
    try {
      await api.delete(`/tasks/${id}/attachments/${attachmentId}`);
      await Promise.all([fetchAttachments(), fetchTimeline()]);
    } catch (error) {
      alert('Failed to remove attachment');
    }
  };

  const handleApprove = async () => {
    if (!id || approveBusy) return;
    if (!confirm('Approve this task?')) return;
    
    setApproveBusy(true);
    try {
      await api.post(`/tasks/${id}/approve`);
      await Promise.all([fetchTask(), fetchTimeline()]);
      invalidateTaskListQueries(queryClient, id);
    } catch (error: any) {
      const errorMsg = error.response?.data?.error || error.response?.data?.message || 'Failed to approve task';
      alert(errorMsg);
      console.error('Approve error:', error);
    } finally {
      setApproveBusy(false);
    }
  };

  const handleStopRecurringClick = async () => {
    if (!id || !task) return;
    
    // Check for incomplete children
    try {
      // Query with parentTaskId and include all statuses to get accurate count
      // Pass status as array to include all statuses
      const childTasksResponse = await api.get(`/tasks?parentTaskId=${id}&status=open&status=in_progress&status=pending_approval&status=completed&status=rejected&status=overdue`);
      const childTasks = childTasksResponse.data?.tasks || childTasksResponse.data || [];
      const incomplete = childTasks.filter(
        (child: any) => child.status !== 'completed' && child.status !== 'rejected'
      );
      setIncompleteChildrenCount(incomplete.length);
    } catch (error) {
      console.error('Failed to fetch child tasks:', error);
      setIncompleteChildrenCount(0);
    }
    
    setShowStopRecurringModal(true);
  };

  const handleStopRecurring = async (reason: string) => {
    if (!id || stopRecurringBusy) return;
    
    setStopRecurringBusy(true);
    try {
      const requestBody = {
        reason: reason && reason.trim() ? reason.trim() : undefined,
        forceStop: true,
      };
      
      await api.post(`/tasks/${id}/stop-recurring`, requestBody);
      await Promise.all([fetchTask(), fetchTimeline()]);
      setShowStopRecurringModal(false);
      alert('Recurring task stopped successfully');
    } catch (error: any) {
      const errorMsg = error.response?.data?.error || 'Failed to stop recurring task';
      alert(errorMsg);
      console.error('Stop recurring error:', error);
    } finally {
      setStopRecurringBusy(false);
    }
  };

  const handleSyncChecklistToChildren = async () => {
    if (!id || syncChecklistBusy) return;
    
    if (!confirm('This will copy all checklist items from this parent task to all incomplete child task instances (open, in_progress, pending_approval, overdue) that don\'t already have checklist items. Completed and rejected tasks will be skipped. Continue?')) {
      return;
    }

    setSyncChecklistBusy(true);
    try {
      const response = await api.post(`/tasks/${id}/sync-checklist-to-children`);
      await Promise.all([fetchTask(), fetchTimeline(), fetchChecklistItems()]);
      
      const { synced, skipped, message } = response.data;
      if (synced > 0) {
        alert(`âœ“ ${message}`);
      } else if (skipped > 0) {
        alert(`All eligible child tasks already have checklist items. No sync needed.`);
      } else {
        alert('No incomplete child tasks found to sync.');
      }
    } catch (error: any) {
      const errorMsg = error.response?.data?.error || 'Failed to sync checklist items';
      alert(errorMsg);
      console.error('Sync checklist error:', error);
    } finally {
      setSyncChecklistBusy(false);
    }
  };

  const handleAcknowledgeReminder = async () => {
    if (!id || acknowledgeBusy) return;
    
    setAcknowledgeBusy(true);
    try {
      await api.post(`/tasks/${id}/acknowledge-reminder`, {
        comment: acknowledgeComment.trim()
      });
      // Refresh task (includes comments) and timeline to reflect the acknowledgment
      await Promise.all([fetchTask(), fetchTimeline()]);
      setShowAcknowledgeModal(false);
      setAcknowledgeComment('');
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to acknowledge reminder');
    } finally {
      setAcknowledgeBusy(false);
    }
  };


  const handleReject = async (reason: string = '') => {
    if (!id || rejectBusy) return;
    
    setRejectBusy(true);
    try {
      const response = await api.post(`/tasks/${id}/reject`, { 
        reason: reason || undefined,
        rejectionType: 'reject'
      });
      await Promise.all([fetchTask(), fetchTimeline(), fetchApprovers(), fetchApprovalBucket()]);
      invalidateTaskListQueries(queryClient, id);
      setShowRejectionModal(false); // Close modal on success
    } catch (error: any) {
      const errorMsg = error.response?.data?.error || error.response?.data?.message || 'Failed to reject task';
      alert(errorMsg);
      console.error('Reject error:', error);
    } finally {
      setRejectBusy(false);
    }
  };

  // Check if current user can approve
  const canApprove = useMemo(() => {
    if (!user || !task) return false;
    if (useWorkspaceV2 && workspaceData) {
      return workspaceData.actions.canApprove;
    }

    const isInApprovalBucket = approvalBucketTaskIds.has(task.id);

    if (approvers && approvers.length > 0) {
      const pendingApprover = approvers.find(
        (a: any) => a.status === 'pending' && a.approverUserId === user.id,
      );
      return isInApprovalBucket && !!pendingApprover;
    }

    return isInApprovalBucket;
  }, [user, approvers, task, approvalBucketTaskIds, useWorkspaceV2, workspaceData]);

  const isPendingApproval = task?.status === 'pending_approval';

  if (useWorkspaceV2 && workspaceQuery.isError) {
    return (
      <div className="flex h-full items-center justify-center bg-slate-50 dark:bg-slate-900">
        <div className="flex flex-col items-center gap-3 px-4 text-center">
          <p className="text-sm text-red-600 dark:text-red-400">
            {workspaceQuery.error?.message || 'Failed to load task workspace'}
          </p>
          <button
            type="button"
            onClick={() => workspaceQuery.refetch()}
            className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-500"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (isLoading || !task) {
    return (
      <div className="flex h-full items-center justify-center bg-slate-50 dark:bg-slate-900">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-indigo-400 border-t-transparent" />
          <p className="text-sm text-slate-500 dark:text-slate-300">Loading task…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-full flex-col bg-white dark:bg-slate-900">
      {/* â”€â”€ Fixed header â”€â”€ */}
      <header className="fixed top-[68px] left-0 lg:left-[256px] right-0 z-10 border-b border-slate-100 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-2.5 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 flex-shrink-0"
              aria-label="Go back"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              Back
            </button>
            <div className="h-4 w-px bg-slate-200 dark:bg-slate-700 flex-shrink-0" />
            <nav className="flex items-center gap-1.5 text-sm text-slate-500 dark:text-slate-400 min-w-0 overflow-hidden">
              <button onClick={() => navigate('/workspace')} className="hover:text-slate-800 dark:hover:text-slate-200 transition font-medium flex-shrink-0">Tasks</button>
              {task?.project && (
                <>
                  <span className="text-slate-300 dark:text-slate-600 flex-shrink-0">/</span>
                  <button onClick={() => navigate(`/workspace?project=${task.project?.id}`)} className="hover:text-slate-800 dark:hover:text-slate-200 transition truncate max-w-[100px]" title={task.project.name}>{task.project.name}</button>
                </>
              )}
              {task?.folder && (
                <>
                  <span className="text-slate-300 dark:text-slate-600 flex-shrink-0">/</span>
                  <button onClick={() => navigate(`/workspace?project=${task.project?.id}&folder=${task.folder?.id}`)} className="hover:text-slate-800 dark:hover:text-slate-200 transition truncate max-w-[100px]" title={task.folder.name}>{task.folder.name}</button>
                </>
              )}
              <span className="text-slate-300 dark:text-slate-600 flex-shrink-0">/</span>
              <div className="flex items-center gap-1.5 min-w-0">
                {task?.parentTaskId && <span className="inline-block h-1.5 w-1.5 rounded-full bg-slate-400 dark:bg-slate-500 flex-shrink-0" title="Recurring instance" />}
                <span className="font-medium text-slate-800 dark:text-slate-200 truncate" title={task?.title}>{task?.title || 'Loading…'}</span>
                {task?.parentTaskId && task?.startDate && (
                  <span className="text-slate-400 dark:text-slate-500 flex-shrink-0">· {format(new Date(task.startDate), 'MMM dd, yyyy')}</span>
                )}
              </div>
            </nav>
          </div>
          {canEdit && (
            <button
              onClick={() => { setStatusMenuOpen(false); navigate(`/tasks/${id}/edit`); }}
              className="flex-shrink-0 inline-flex items-center justify-center rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition dark:hover:bg-slate-800 dark:hover:text-slate-200 focus:outline-none focus:ring-2 focus:ring-violet-400"
              aria-label="Edit task"
            >
              <EditIcon />
            </button>
          )}
        </div>
      </header>

      {/* Mobile bottom tab bar */}
      {isMobile && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 p-2 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setMobileTab('comments')}
              className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${mobileTab === 'comments' ? 'bg-violet-600 text-white' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'}`}
            >
              Comments
            </button>
            <button
              onClick={() => setMobileTab('activity')}
              className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${mobileTab === 'activity' ? 'bg-violet-600 text-white' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'}`}
            >
              History
            </button>
          </div>
        </div>
      )}

      <main className={`mx-auto grid w-full max-w-6xl flex-1 grid-cols-12 gap-6 px-4 pt-[100px] sm:pt-[88px] pb-8 sm:px-6 ${isMobile ? 'pb-20' : ''}`}>

        {/* â”€â”€ Main Column (8/12) â”€â”€ */}
        {(!isMobile || mobileTab === 'comments') && (
        <div className="col-span-12 md:col-span-8 flex flex-col min-w-0 pb-16 lg:pb-0">
          {/* ── UNDERSTAND: journey → title → status → description → warning → metadata ── */}
          <div className="pt-5 pb-5">
            {/* Task Journey — subtle context, above everything, git-log style */}
            {(approvers.length > 0 || task.assignee) && (
              <div className="mb-2.5">
                <TaskJourney
                  initiator={task.creator}
                  currentHolder={task.assignee}
                  approvers={approvers}
                  status={task.status}
                />
              </div>
            )}

            {/* Title — the hero element */}
            <h1 className="text-[27px] font-semibold tracking-tight text-slate-900 dark:text-slate-100 break-words leading-tight">
              {task.title}
            </h1>

            {/* Status — one merged headline, not two overlapping badges */}
            <div className="mt-2 flex items-center gap-2 flex-wrap">
              <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${statusBadgeStyles[task.status] ?? 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${statusAccentStyles[task.status] ?? 'bg-slate-400'}`} aria-hidden />
                {getStatusLabel(task.status)}
              </span>
              {(() => {
                const context = approvalStatusContext(task.approvalStatus, task.status);
                return context ? (
                  <span className="text-xs text-slate-400 dark:text-slate-500">· {context}</span>
                ) : null;
              })()}
            </div>

            {/* Description — immediately below status, comfortable reading width */}
            {task.description ? (
              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300 whitespace-pre-wrap max-w-[70ch]">
                {task.description}
              </p>
            ) : (
              <div className="mt-3 flex items-baseline gap-2">
                <p className="text-sm text-slate-400 dark:text-slate-500">No description yet.</p>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => navigate(`/tasks/${id}/edit`)}
                    className="text-sm font-medium text-violet-600 hover:text-violet-800 dark:text-violet-400 dark:hover:text-violet-200 transition"
                  >
                    + Add description
                  </button>
                )}
              </div>
            )}

            {/* Warning / Rejection — must be seen before reviewing ownership info */}
            {task.requiresResubmission && task.rejectionReason && (
              <div className="mt-4 flex items-start gap-2.5 rounded-lg bg-rose-50 px-3 py-2.5 dark:bg-rose-900/20">
                <svg className="h-4 w-4 text-rose-500 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                <div>
                  <p className="text-xs font-semibold text-rose-800 dark:text-rose-300">Changes requested</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-rose-700 dark:text-rose-400">{task.rejectionReason}</p>
                </div>
              </div>
            )}

            {/* Priority Notes */}
            {task.priorityNotes && (
              <div className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-900/20 dark:text-amber-200">
                {task.priorityNotes}
              </div>
            )}

            {/* Metadata — balanced 3-column grid, not one long row. Thin labels, bold values. */}
            <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-4">
              <MetaCell label="Owner">{task.creator.name}</MetaCell>
              <MetaCell label="Assignee" emphasis="high">{task.assignee?.name || 'Unassigned'}</MetaCell>
              <MetaCell label="Due Date" emphasis="high">
                {(() => {
                  const due = humanizeDueDate(task.dueDate, task.status);
                  const display = useWorkspaceV2 && workspaceData
                    ? formatDueDateDisplay(workspaceData.dueDate, workspaceData.dueDateLabel, workspaceData.dueDateUrgency)
                    : null;
                  return (
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className={DUE_TONE_CLASSES[due.tone]}>
                        {display && display.label !== '—' ? display.label : due.label}
                      </span>
                      {canRequestDueDateChange && !isTaskOverdue(task) && (
                        <button
                          type="button"
                          onClick={() => { setDueDateRequestNewDate(task.dueDate ? new Date(task.dueDate) : new Date()); setShowDueDateRequestModal(true); }}
                          className="text-[11px] font-normal normal-case text-violet-600 hover:text-violet-800 dark:text-violet-400 dark:hover:text-violet-200 transition"
                        >
                          change
                        </button>
                      )}
                      {isCreator && dueDateChangeRequests.filter((r) => r.status === 'pending').length > 0 && (
                        <button
                          type="button"
                          onClick={() => setShowDueDateRequests(true)}
                          className="inline-flex items-center rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium normal-case text-amber-800 hover:bg-amber-200 dark:bg-amber-900/30 dark:text-amber-300 transition"
                        >
                          {dueDateChangeRequests.filter((r) => r.status === 'pending').length} pending
                        </button>
                      )}
                    </div>
                  );
                })()}
              </MetaCell>

              {task.project && <MetaCell label="Project">{task.project.name}</MetaCell>}
              {task.department && <MetaCell label="Department">{task.department.name}</MetaCell>}
              <MetaCell label="Priority"><span className="capitalize">{priorityLabel(taskFlagFromRecord(task))}</span></MetaCell>

              {task.folder && <MetaCell label="Folder" emphasis="low">{task.folder.name}</MetaCell>}
              {(task.amount !== undefined && task.amount !== null) && (
                <MetaCell label="Budget" emphasis="low">{formatCurrency(task.amount)}</MetaCell>
              )}
              {task.startDate && <MetaCell label="Start" emphasis="low">{formatDate(task.startDate)}</MetaCell>}
              {task.reminderType && task.reminderType !== 'none' && (
                <MetaCell label="Reminder" emphasis="low">
                  {parseReminderSummary(task.reminderType, task.reminderFrequency, task.reminderRule)}
                </MetaCell>
              )}
              <MetaCell label="Repeat" emphasis="low">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span>{parseRecurrenceSummary(task.recurrenceType, task.recurrenceRule)}</span>
                  {task.recurrenceType && task.recurrenceType !== 'none' && !task.parentTaskId && (user?.id === task.creator.id || user?.role === 'admin') && (
                    <>
                      <button type="button" onClick={handleStopRecurringClick} disabled={stopRecurringBusy} className="text-[11px] font-normal text-rose-500 hover:text-rose-700 disabled:opacity-50 transition">
                        {stopRecurringBusy ? 'Stopping…' : 'Stop'}
                      </button>
                      {checklistItems && checklistItems.length > 0 && (
                        <button type="button" onClick={handleSyncChecklistToChildren} disabled={syncChecklistBusy} className="text-[11px] font-normal text-violet-500 hover:text-violet-700 disabled:opacity-50 transition">
                          {syncChecklistBusy ? 'Syncing…' : 'Sync checklist'}
                        </button>
                      )}
                    </>
                  )}
                  {task.parentTaskId && task.recurrenceType && task.recurrenceType !== 'none' && (
                    <span className="text-[11px] font-normal text-slate-400">(Instance)</span>
                  )}
                </div>
              </MetaCell>
            </div>

            {/* DECIDE: inline action bar */}
            <div className="mt-5">
              <ActionButtons
                task={task}
                canApprove={canApprove}
                onApprove={handleApprove}
                onReject={() => setShowRejectionModal(true)}
                onForward={handleForwardClick}
                onComplete={submitForApproval}
                onStart={() => updateStatus('in_progress')}
                onBackToOpen={() => updateStatus('open')}
                onDuplicate={() => setShowDuplicateModal(true)}
                approveBusy={approveBusy}
                rejectBusy={rejectBusy}
              />
            </div>

            {/* Reminder Acknowledgment Banner */}
            {task.reminderType && task.reminderType !== 'none' && task.lastReminderSentAt && task.assignee?.id === user?.id && (
              <div className="mt-3 flex items-center justify-between gap-4 rounded-lg bg-amber-50 px-3 py-2 dark:bg-amber-900/20">
                <div className="flex items-center gap-2">
                  <svg className="h-4 w-4 text-amber-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                  </svg>
                  <p className="text-xs text-amber-800 dark:text-amber-200">
                    <span className="font-semibold">Reminder pending.</span> Sent {formatDate(task.lastReminderSentAt, true)}
                  </p>
                </div>
                <button onClick={() => setShowAcknowledgeModal(true)} className="flex-shrink-0 rounded-md bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 transition-colors">
                  Acknowledge
                </button>
              </div>
            )}
          </div>

          {/* Section divider */}
          <div className="border-t border-slate-100 dark:border-slate-800" />

          {/* ── EXECUTE ── */}
          <div className="pt-5 pb-8 flex flex-col gap-7">
            {/* Checklist */}
            <ChecklistCard
              taskId={task.id}
              canEdit={canEdit || !!isAssignee}
              users={users}
              taskCreatorId={task.creator.id}
              hasBeenForwarded={hasBeenForwarded}
              onItemsChange={fetchChecklistItems}
            />

            {/* Subtasks */}
            <div ref={subtasksSectionRef}>
              {subtasksVisible ? (
                <SubtaskList
                  parentTaskId={task.id}
                  canManage={canEdit || !!isAssignee}
                  onSubtaskCreated={() => setRefreshSubtasks(prev => prev + 1)}
                  taskCreatorId={task.creatorId}
                  currentUserId={user?.id}
                  isAdmin={isAdmin}
                  subtasks={subtasks}
                  loading={subtasksLoading}
                  workingDaysSettings={workingDaysSettings}
                  onChanged={() => setRefreshSubtasks(prev => prev + 1)}
                />
              ) : (
                <div>
                  <SectionLabel>Subtasks</SectionLabel>
                  <p className="mt-2 text-sm text-slate-400 dark:text-slate-500">
                    {(task._count?.subtasks ?? 0) > 0
                      ? `${task._count?.subtasks} subtask${task._count?.subtasks === 1 ? '' : 's'}`
                      : 'No subtasks yet'}
                  </p>
                </div>
              )}
            </div>

            {/* Subtask Review Status */}
            {(() => {
              if (!task || !subtasks || subtasks.length === 0) return null;
              const allCompleted = subtasks.every((s: any) => s.status === 'completed');
              const hasPendingReview = subtasks.some((s: any) => s.reviewStatus === 'pending_review');
              if (allCompleted && !task.subtasksReviewed && task.approvalType && task.approvalType !== 'none') {
                return (
                  <div className="flex items-center justify-between gap-4 rounded-lg border border-orange-100 bg-orange-50/70 p-3 dark:border-orange-800/40 dark:bg-orange-900/20">
                    <div className="flex items-center gap-2.5">
                      <svg className="h-4 w-4 text-orange-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                      </svg>
                      <div>
                        <p className="text-xs font-semibold text-orange-800 dark:text-orange-200">Review required</p>
                        <p className="text-[11px] text-orange-600 dark:text-orange-400">
                          {hasPendingReview
                            ? `${subtasks.filter((s: any) => s.reviewStatus === 'pending_review').length} subtask(s) pending review`
                            : 'All subtasks completed. Review before submitting.'}
                        </p>
                      </div>
                    </div>
                    <button onClick={handleReviewSubtasks} disabled={reviewSubtasksBusy} className="flex-shrink-0 rounded-md bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-700 disabled:opacity-50 transition">
                      {reviewSubtasksBusy ? 'Reviewing…' : 'Review Subtasks'}
                    </button>
                  </div>
                );
              }
              if (task.subtasksReviewed && task.subtasksReviewedByUser) {
                return (
                  <div className="flex items-center gap-2.5 rounded-md bg-emerald-50/60 px-3 py-2 dark:bg-emerald-950/20">
                    <svg className="h-4 w-4 text-emerald-600/80 dark:text-emerald-400/80 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <div>
                      <p className="text-xs font-medium text-emerald-800 dark:text-emerald-300/90">Subtasks reviewed</p>
                      <p className="text-[11px] text-emerald-700/80 dark:text-emerald-400/70">
                        By {task.subtasksReviewedByUser.name}{task.subtasksReviewedAt ? ` · ${format(new Date(task.subtasksReviewedAt), 'MMM d, yyyy')}` : ''}
                      </p>
                    </div>
                  </div>
                );
              }
              return null;
            })()}

            {/* Planning & Dependencies — collapsed by default */}
            {canViewPlanningCharts && subtasks.length > 0 && (
              <div>
                <button
                  onClick={() => setPlanningChartsExpanded(prev => !prev)}
                  className="flex w-full items-center justify-between text-[11px] font-semibold uppercase tracking-widest text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition mb-3"
                  aria-expanded={planningChartsExpanded}
                >
                  <span>Planning &amp; Dependencies</span>
                  <svg className={`h-3.5 w-3.5 transition-transform duration-150 ${planningChartsExpanded ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
                {planningChartsExpanded && (
                  <div>
                    <div className="mb-3 flex items-center gap-2">
                      {(['graph', 'gantt', 'risk'] as const).map(v => (
                        <button key={v} onClick={() => setSubtaskPlanningView(v)} className={`rounded px-2.5 py-1 text-xs font-medium capitalize transition ${subtaskPlanningView === v ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900' : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300'}`}>
                          {v}
                        </button>
                      ))}
                    </div>
                    <div className="rounded-lg border border-slate-100 dark:border-slate-800 overflow-x-auto">
                      {subtaskPlanningView === 'graph' ? (
                        <DependencyGraphView
                          subtasks={subtasks}
                          dependencies={subtaskDependencies}
                          parentTaskId={task.id}
                          width={1000}
                          height={520}
                          onNodeClick={(subtaskId) => navigate(`/subtasks/${subtaskId}`)}
                        />
                      ) : subtaskPlanningView === 'gantt' ? (
                        <DependencyGanttView
                          subtasks={subtasks}
                          dependencies={subtaskDependencies}
                          parentTaskId={task.id}
                          width={1200}
                          height={620}
                          onNodeClick={(subtaskId) => navigate(`/subtasks/${subtaskId}`)}
                        />
                      ) : (
                        <div className="p-4 sm:p-5">
                          {subtaskRiskRows.length === 0 ? (
                            <p className="text-sm text-slate-400">No subtasks available for risk analysis.</p>
                          ) : (
                            <>
                              <div className="mb-3 flex flex-wrap items-center gap-2">
                                {([
                                  { id: 'all', label: 'All', count: riskFilterCounts.all, tone: 'slate' },
                                  { id: 'blocked', label: 'Blocked', count: riskFilterCounts.blocked, tone: 'rose' },
                                  { id: 'slipping', label: 'Late > 3d', count: riskFilterCounts.slipping, tone: 'amber' },
                                  { id: 'high_impact', label: 'High impact', count: riskFilterCounts.high_impact, tone: 'indigo' },
                                ] as const).map(chip => {
                                  const active = riskFilter === chip.id;
                                  const activeClass = chip.tone === 'rose' ? 'bg-rose-600 text-white border-rose-600' : chip.tone === 'amber' ? 'bg-amber-500 text-white border-amber-500' : chip.tone === 'indigo' ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100';
                                  return (
                                    <button key={chip.id} onClick={() => setRiskFilter(chip.id)} className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${active ? activeClass : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'}`}>
                                      <span>{chip.label}</span>
                                      <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300'}`}>{chip.count}</span>
                                    </button>
                                  );
                                })}
                              </div>
                              {filteredSubtaskRiskRows.length === 0 ? (
                                <p className="text-sm text-slate-400">No subtasks match this filter. Try a different view.</p>
                              ) : (
                                <div className="space-y-2">
                                  {filteredSubtaskRiskRows.map((row, idx) => {
                                    const isLate = row.currentDelayDays > 0;
                                    const statusLabel = row.status === 'blocked' ? 'Blocked' : isLate ? `Late ${row.currentDelayDays}d` : row.forecastVarianceDays > 0 ? 'Slipping' : 'On Track';
                                    const statusClass = row.status === 'blocked' ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300' : isLate ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300' : row.forecastVarianceDays > 0 ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300' : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300';
                                    return (
                                      <button key={row.id} onClick={() => navigate(`/subtasks/${row.id}`)} className="w-full rounded-lg border border-slate-100 dark:border-slate-800 p-3 text-left hover:border-violet-200 dark:hover:border-violet-700 transition">
                                        <div className="flex items-center justify-between gap-3">
                                          <div className="min-w-0">
                                            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">#{idx + 1} {row.title}</p>
                                            <p className="mt-0.5 text-xs text-slate-400 truncate">
                                              Driver: {row.drivingLabel} · Assignee: {row.assigneeName}
                                              {row.downstreamCount > 0 && ` · Blocks ${row.downstreamCount} subtask${row.downstreamCount === 1 ? '' : 's'}`}
                                            </p>
                                          </div>
                                          <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${statusClass}`} title={row.delayHeadline}>{statusLabel}</span>
                                        </div>
                                        <div className="mt-2 grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs text-slate-500">
                                          <span>Baseline: <b className="text-slate-700 dark:text-slate-300">{row.baselineDue ? format(row.baselineDue, 'dd MMM yyyy') : '—'}</b></span>
                                          <span>Forecast: <b className="text-slate-700 dark:text-slate-300">{row.forecastDue ? format(row.forecastDue, 'dd MMM yyyy') : '—'}</b></span>
                                          <span>Delay: <b className={isLate ? 'text-rose-600 dark:text-rose-300' : 'text-emerald-600 dark:text-emerald-300'}>{isLate ? `${row.currentDelayDays}d` : '0d'}</b>{isLate && <span className="ml-1 text-slate-400">({delayAttributionLabel(row.delayAttribution)})</span>}</span>
                                          <span>Variance: <b className={row.forecastVarianceDays > 0 ? 'text-rose-600 dark:text-rose-300' : 'text-emerald-600 dark:text-emerald-300'}>{row.forecastVarianceDays > 0 ? '+' : ''}{row.forecastVarianceDays}d</b></span>
                                          <span>Dep. delay: <b className="text-slate-700 dark:text-slate-300">{row.dependencyDelayDays}d</b></span>
                                        </div>
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
        )}

        {/* â”€â”€ Sidebar (4/12) â”€â”€ */}
        <aside className="col-span-12 md:col-span-4">
          <div className={`${isMobile ? '' : 'sticky top-[88px]'} z-20 space-y-4`}>

            {/* â”€â”€ COMMENTS — top priority â”€â”€ */}
            {(!isMobile || mobileTab === 'comments') && (
              <section>
                <CommentsPanel
                  taskId={task.id}
                  comments={(timeline.filter(t => t.type === 'comment').map((c: any) => ({
                    ...c,
                    createdAt: c.timestamp || c.createdAt,
                  })) as any) || []}
                  commentValue={comment}
                  onChangeComment={setComment}
                  onSubmit={handleAddComment}
                  isSubmitting={commentBusy}
                  currentUserId={user?.id}
                  onEditComment={handleEditComment}
                  onDeleteComment={handleDeleteComment}
                  headerExtras={task.approvalStatus && task.approvalStatus !== 'none' ? <Badge variant={task.approvalStatus} /> : undefined}
                />
              </section>
            )}

            {/* â”€â”€ ATTACHMENTS — working context, not a boring upload list â”€â”€ */}
            {(!isMobile || mobileTab === 'comments') && (
              <section className="rounded-xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-800/40 p-2.5">
                <header className="flex items-center justify-between gap-2">
                  <h3 className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">
                    Attachments {attachments.length > 0 && <span className="font-normal normal-case">({attachments.length})</span>}
                  </h3>
                  <label className="flex-shrink-0 cursor-pointer text-xs font-medium text-violet-600 hover:text-violet-800 dark:text-violet-400 dark:hover:text-violet-200 transition">
                    {uploadBusy ? 'Uploading…' : '+ Add'}
                    <input type="file" multiple onChange={(event) => handleAttachmentUpload(event.target.files)} className="hidden" disabled={uploadBusy} />
                  </label>
                </header>

                <div className="mt-2">
                  {attachments.length === 0 ? (
                    <p className="py-1 text-sm text-slate-400 dark:text-slate-500">No attachments yet.</p>
                  ) : (
                    <ul>
                      {attachments.map((attachment) => {
                        const kind = getAttachmentKind(attachment.filename, attachment.mimeType);
                        const canPreview = canPreviewAttachment(attachment.mimeType, attachment.filename);
                        const canRemove = isAdmin || user?.id === attachment.user.id;
                        const size = formatFileSize(attachment.fileSize);
                        const viewUrl = getAttachmentViewUrl(attachment.filepath, attachment.filename);
                        const downloadUrl = getAttachmentDownloadUrl(attachment.filepath, attachment.filename);
                        return (
                          <li key={attachment.id} className="group relative flex items-center gap-2.5 rounded-md px-1 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition">
                            {kind === 'image' ? (
                              <img
                                src={viewUrl}
                                alt=""
                                className="h-8 w-8 flex-shrink-0 rounded-md border border-slate-100 object-cover dark:border-slate-700"
                              />
                            ) : (
                              <AttachmentIcon kind={kind} />
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium text-slate-700 dark:text-slate-200" title={attachment.filename}>
                                {attachment.filename}
                              </p>
                              <p className="truncate text-[11px] text-slate-400">
                                {size && `${size} · `}Uploaded by {attachment.user.name.split(' ')[0]} · {formatRelativeTime(attachment.createdAt)}
                              </p>
                            </div>
                            <div className="flex flex-shrink-0 items-center gap-0.5 opacity-0 transition group-hover:opacity-100">
                              {canPreview && (
                                <a href={viewUrl} target="_blank" rel="noopener noreferrer" title="Preview" className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200 transition">
                                  <EyeIcon className="h-3.5 w-3.5" />
                                </a>
                              )}
                              <a href={downloadUrl} target="_blank" rel="noopener noreferrer" title="Download" className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200 transition">
                                <DownloadIcon className="h-3.5 w-3.5" />
                              </a>
                              {canRemove && (
                                <button
                                  type="button"
                                  onClick={() => setAttachmentMenuOpenId(attachmentMenuOpenId === attachment.id ? null : attachment.id)}
                                  title="More"
                                  className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200 transition"
                                >
                                  <MoreIcon className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>

                            {attachmentMenuOpenId === attachment.id && (
                              <>
                                <div className="fixed inset-0 z-10" onClick={() => setAttachmentMenuOpenId(null)} />
                                <div className="absolute right-1 top-9 z-20 w-32 rounded-lg border border-slate-100 bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-slate-800">
                                  <button
                                    type="button"
                                    onClick={() => { setAttachmentMenuOpenId(null); handleAttachmentDelete(attachment.id); }}
                                    className="w-full px-3 py-1.5 text-left text-xs font-medium text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 transition"
                                  >
                                    Remove
                                  </button>
                                </div>
                              </>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </section>
            )}

            {/* â”€â”€ NO APPROVERS WARNING â”€â”€ */}
            {(!isMobile || mobileTab === 'comments') && task.approvalType === 'specific' && approvers.length === 0 && task.status !== 'rejected' && task.status !== 'changes_requested' && !task.requiresResubmission && (
              <section>
                <div className="flex items-start gap-2.5 rounded-lg border border-red-100 bg-red-50/80 px-3 py-2.5 dark:border-red-800/40 dark:bg-red-900/20">
                  <svg className="h-4 w-4 flex-shrink-0 text-red-500 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
                  </svg>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-red-800 dark:text-red-200">No approvers set</p>
                    <p className="mt-0.5 text-[11px] text-red-600 dark:text-red-400">This task requires specific approvers. Add approvers to enable submission.</p>
                    {isAdmin && (
                      <button onClick={() => setShowAddApproversModal(true)} className="mt-1.5 text-xs font-medium text-red-700 underline hover:text-red-900 dark:text-red-300 dark:hover:text-red-100 transition">
                        Add approvers
                      </button>
                    )}
                  </div>
                </div>
              </section>
            )}

            {/* â”€â”€ APPROVAL WORKFLOW — only surfaced while a decision is pending â”€â”€ */}
            {(!isMobile || mobileTab === 'comments') && approvers.length > 0 && isPendingApproval && (
              <section>
                <ApprovalBox
                  approvers={approvers}
                  approvalType={task.approvalType || '360'}
                  taskId={task.id}
                  onApprove={handleApprove}
                  onReject={() => { setRejectionType('reject'); setShowRejectionModal(true); }}
                  onSuggestChanges={() => { setRejectionType('suggest_changes'); setShowRejectionModal(true); }}
                  canApprove={canApprove}
                  isPending={isPendingApproval}
                />
              </section>
            )}

            {/* â”€â”€ ACTIVITY — collapsible on desktop, tab-switched on mobile â”€â”€ */}
            {!isMobile && (
              <section>
                <button
                  onClick={() => setActivityOpen(v => !v)}
                  className="flex w-full items-center justify-between py-1 text-[11px] font-semibold uppercase tracking-widest text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition"
                >
                  <span>History</span>
                  <svg className={`h-3.5 w-3.5 transition-transform duration-150 ${activityOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
                {activityOpen && (
                  <div className="mt-3">
                    <TimelinePanel items={timeline} />
                  </div>
                )}
              </section>
            )}
            {isMobile && mobileTab === 'activity' && (
              <section>
                <TimelinePanel items={timeline} />
              </section>
            )}
          </div>
        </aside>
      </main>

      {showForward && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-6 shadow-2xl">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Forward Task</h3>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Send this task to another teammate and build the forward path.
            </p>
            <div className="mt-4 space-y-3">
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Select teammate
              </label>
              <SearchableUserSelect
                users={users.filter((option) => option.id !== user?.id)}
                value={forwardUserId || null}
                onChange={(userId) => setForwardUserId(userId || '')}
                placeholder="Select teammate…"
                className="w-full"
              />
              
              {/* Add instruction field */}
              <div className="mt-4">
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Instructions <span className="text-slate-500 dark:text-slate-400">(optional)</span>
                </label>
                <textarea
                  value={forwardInstruction}
                  onChange={(e) => setForwardInstruction(e.target.value)}
                  placeholder="Add instructions or notes for the recipient..."
                  rows={4}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-colors resize-none"
                  disabled={forwardBusy}
                />
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {forwardInstruction.length} characters
                </p>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowForward(false);
                  setForwardUserId('');
                  setForwardInstruction(''); // Reset instruction
                }}
                className="rounded-md border border-slate-300 dark:border-slate-600 px-4 py-2 text-sm text-slate-700 dark:text-slate-200 transition hover:bg-slate-50 dark:hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleForwardTask}
                disabled={forwardBusy || !forwardUserId}
                className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {forwardBusy ? 'Forwarding…' : 'Forward'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rejection Modal */}
      <RejectionModal
        isOpen={showRejectionModal}
        onClose={() => {
          setShowRejectionModal(false);
          setRejectionType('reject');
        }}
        onConfirm={(reason) => {
          if (rejectionType === 'suggest_changes') {
            handleSuggestChanges(reason);
          } else {
            handleReject(reason);
          }
        }}
        isLoading={rejectBusy}
        title={rejectionType === 'suggest_changes' ? 'Suggest Changes' : 'Reject Task'}
        placeholder={rejectionType === 'suggest_changes' ? 'Please provide suggestions for changes (optional)...' : 'Please provide a reason for rejection (optional)...'}
      />

      {/* Stop Recurring Modal */}
      <StopRecurringModal
        isOpen={showStopRecurringModal}
        onClose={() => setShowStopRecurringModal(false)}
        onConfirm={handleStopRecurring}
        isLoading={stopRecurringBusy}
        incompleteChildrenCount={incompleteChildrenCount}
      />

      <DuplicateTaskModal
        isOpen={showDuplicateModal}
        onClose={() => setShowDuplicateModal(false)}
        taskId={id || ''}
        currentProjectId={task?.project?.id}
        currentFolderId={task?.folder?.id}
        onSuccess={(duplicatedTask) => {
          // Show success message with project name
          const projectName = duplicatedTask.project?.name || 'selected project';
          alert(`Task duplicated successfully to ${projectName}!`);
          // Optionally navigate to the new task:
          // navigate(`/tasks/${duplicatedTask.id}`);
        }}
      />

      {/* Request Due Date Change Modal */}
      {showDueDateRequestModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-6 shadow-2xl">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Request to Change Due Date</h3>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Request the task creator to change the due date.
            </p>
            <div className="mt-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                  New Due Date
                </label>
                <ModernCalendar
                  value={dueDateRequestNewDate}
                  onChange={(date) => setDueDateRequestNewDate(date)}
                  placeholder="Select new due date"
                  minDate={task?.startDate ? new Date(task.startDate) : undefined}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Reason (Optional)
                </label>
                <textarea
                  value={dueDateRequestReason}
                  onChange={(e) => setDueDateRequestReason(e.target.value)}
                  placeholder="Explain why you need to change the due date..."
                  rows={3}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
            <div className="mt-6 flex items-center gap-3">
              <button
                type="button"
                onClick={handleRequestDueDateChange}
                disabled={dueDateRequestBusy || !dueDateRequestNewDate}
                className="flex-1 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50 dark:bg-indigo-500 dark:hover:bg-indigo-600"
              >
                {dueDateRequestBusy ? 'Submitting...' : 'Submit Request'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDueDateRequestModal(false);
                  setDueDateRequestNewDate(null);
                  setDueDateRequestReason('');
                }}
                disabled={dueDateRequestBusy}
                className="flex-1 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Due Date Change Requests Section (for creator) */}
      {showDueDateRequests && isCreator && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
          <div className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-6 shadow-2xl max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Due Date Change Requests</h3>
              <button
                type="button"
                onClick={() => setShowDueDateRequests(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            {dueDateChangeRequests.filter((req) => req.status === 'pending').length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-8">No pending requests</p>
            ) : (
              <div className="space-y-3">
                {dueDateChangeRequests
                  .filter((req) => req.status === 'pending')
                  .map((request) => (
                    <div
                      key={request.id}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-900/50"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                            Requested by {request.requestedBy.name}
                          </p>
                          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                            Change due date to: <span className="font-medium">{format(new Date(request.newDueDate), 'MMM dd, yyyy')}</span>
                          </p>
                          {request.reason && (
                            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                              Reason: {request.reason}
                            </p>
                          )}
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-500">
                            Requested on {format(new Date(request.requestedDate), 'MMM dd, yyyy')}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 ml-4">
                          <button
                            type="button"
                            onClick={() => {
                              const comment = prompt('Add a comment (optional):');
                              handleApproveDueDateRequest(request.id, comment || undefined);
                            }}
                            className="rounded-lg bg-green-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-green-700 dark:bg-green-500 dark:hover:bg-green-600"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const comment = prompt('Add a comment (optional):');
                              handleRejectDueDateRequest(request.id, comment || undefined);
                            }}
                            className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-700 dark:bg-rose-500 dark:hover:bg-rose-600"
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Add Approvers Modal (Admin only) */}
      {(showAddApproversModal || searchParams.get('action') === 'add-approvers') && isAdmin && task && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
          <div className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-6 shadow-2xl max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Add Approvers</h3>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  Add approvers for task: {task?.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowAddApproversModal(false);
                  setNewApprovers([]);
                }}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="space-y-4">
              {newApprovers.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-sm text-slate-500 dark:text-slate-400">No approvers added yet</p>
                  <button
                    type="button"
                    onClick={handleAddApprover}
                    className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                  >
                    + Add First Approver
                  </button>
                </div>
              ) : (
                <>
                  {newApprovers.map((approver, index) => (
                    <div
                      key={index}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-900/50"
                    >
                      <div className="flex items-center gap-4">
                        <div className="flex-1">
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                            Level {approver.levelOrder} - Approver
                          </label>
                          <SearchableUserSelect
                            users={users}
                            value={approver.approverUserId || null}
                            onChange={(userId) => handleApproverChange(index, 'approverUserId', userId || '')}
                            placeholder="Select approver..."
                          />
                        </div>
                        <div className="w-24">
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                            Level Order
                          </label>
                          <input
                            type="number"
                            min="1"
                            value={approver.levelOrder}
                            onChange={(e) => handleApproverChange(index, 'levelOrder', parseInt(e.target.value) || 1)}
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveApprover(index)}
                          className="mt-6 rounded-lg bg-red-600 px-3 py-2 text-sm font-medium text-white hover:bg-red-700"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={handleAddApprover}
                    className="w-full rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-900/50 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    + Add Another Approver
                  </button>
                </>
              )}
            </div>

            {newApprovers.length > 0 && (
              <div className="mt-6 flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleSubmitApprovers}
                  disabled={addApproversBusy || newApprovers.some(a => !a.approverUserId)}
                  className="flex-1 rounded-lg bg-indigo-600 px-4 py-3 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50 dark:bg-indigo-500 dark:hover:bg-indigo-600"
                >
                  {addApproversBusy ? 'Adding...' : 'Add Approvers'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAddApproversModal(false);
                    setNewApprovers([]);
                  }}
                  disabled={addApproversBusy}
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Acknowledge Reminder Modal */}
      {showAcknowledgeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-800">
            <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-700">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-900/40">
                  <svg
                    className="h-6 w-6 text-amber-600 dark:text-amber-400"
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
                </div>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  Acknowledge Reminder
                </h3>
              </div>
            </div>
            <div className="px-6 py-4">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Add a comment about this reminder acknowledgment <span className="font-medium text-amber-600 dark:text-amber-400">(required)</span>.
              </p>
              <textarea
                value={acknowledgeComment}
                onChange={(e) => setAcknowledgeComment(e.target.value)}
                placeholder="e.g., Reviewed, will follow up next week..."
                rows={4}
                className="mt-4 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="flex items-center justify-end gap-3 border-t border-slate-200 px-6 py-4 dark:border-slate-700">
              <button
                onClick={() => {
                  setShowAcknowledgeModal(false);
                  setAcknowledgeComment('');
                }}
                disabled={acknowledgeBusy}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-500 focus:ring-offset-2 disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                onClick={handleAcknowledgeReminder}
                disabled={acknowledgeBusy || !acknowledgeComment.trim()}
                className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:bg-amber-700 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 disabled:opacity-50 dark:bg-amber-500 dark:hover:bg-amber-600"
              >
                {acknowledgeBusy ? (
                  <>
                    <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    Acknowledging...
                  </>
                ) : (
                  <>
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    Acknowledge
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Subtask Modal */}
      {showCreateSubtaskModal && task && (
        <CreateSubtaskModal
          parentTaskId={task.id}
          parentTaskDueDate={task.dueDate || undefined}
          onClose={() => setShowCreateSubtaskModal(false)}
          onSuccess={() => {
            setRefreshSubtasks(prev => prev + 1);
            fetchTask();
          }}
        />
      )}
    </div>
  );
};

export default TaskDetailNew;


