import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { format } from 'date-fns';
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
import { formatDueDateDisplay } from '../utils/taskSummary';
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
        {/* Status on desktop only */}
        {status && <div className="hidden sm:block">{status}</div>}
        {/* Right content (Edit icon) */}
        {right}
      </div>
    </header>
    <div className="px-3 py-2 sm:px-6 sm:py-6">{children}</div>
  </section>
);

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

const resolveAttachmentUrl = (filepath: string) => {
  if (!filepath) return '#';
  if (filepath.startsWith('http')) return filepath;
  const apiBase = import.meta.env.VITE_API_URL || 
    (import.meta.env.MODE === 'development' 
      ? 'http://localhost:3001/api' 
      : 'https://api.approvax360.cloud/api');
  const base = apiBase.replace(/\/$/, '');
  const baseWithoutApi = base.replace(/\/api$/, '');
  const normalizedPath = filepath.startsWith('/') ? filepath : `/${filepath}`;
  return `${baseWithoutApi}${normalizedPath}`;
};

const TaskDetailNew = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const useWorkspaceV2 = isTaskWorkspaceV2Enabled();
  const workspaceQuery = useTaskWorkspaceQuery(id, { enabled: useWorkspaceV2 });
  const workspaceData = workspaceQuery.data;

  const [task, setTask] = useState<Task | null>(null);
  const [timeline, setTimeline] = useState<TimelineItem[]>([]);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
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

  // Computed values (need to be declared before useEffects that use them)
  const isAdmin = user?.role === 'admin';

  // Scroll to top when navigating between tasks
  useEffect(() => {
    scrollAppToTop();
    if (useWorkspaceV2) {
      setTask(null);
      setIsLoading(true);
    }
  }, [id, useWorkspaceV2]);

  // P0 — hydrate task from workspace DTO
  useEffect(() => {
    if (!useWorkspaceV2 || !workspaceData) return;
    setTask(mapWorkspaceToTask(workspaceData) as Task);
    setHasBeenForwarded(workspaceData.flags.hasBeenForwarded);
    setIsLoading(false);
  }, [useWorkspaceV2, workspaceData]);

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
      await queryClient.invalidateQueries(['task-workspace', id]);
      return;
    }
    // Overview view: task header + bounded relations only. Comments, attachments
    // and checklist are loaded lazily via their own endpoints below, so we skip
    // the unbounded arrays here to keep this first paint fast.
    const response = await api.get(`/tasks/${id}?view=overview`);
    setTask(response.data);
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
  const canEdit = isAdmin || isCreator;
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

    // Use transitive metrics so multi-hop chains (A → B → C) reflect upstream forecasts.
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
      alert('⚠️ Warning: This task is overdue. Overdue tasks cannot be forwarded. Please complete the task or update its status first.');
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
    if (task.status === 'in_progress') {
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
      alert('✅ Subtasks reviewed successfully. You can now submit for approval.');
    } catch (error: any) {
      const errorMessage = error.response?.data?.message || error.response?.data?.error || 'Failed to review subtasks';
      alert(`⚠️ ${errorMessage}`);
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
        alert(`⚠️ Cannot submit for approval: ${incompleteItems.length} checklist item(s) are not completed. Please complete all checklist items before submitting.`);
        return;
      }
    }
    
    // ✅ Check if all subtasks are completed
    try {
      const subtasksResponse = await api.get(`/subtasks/tasks/${id}/subtasks`);
      const subtasks = subtasksResponse.data;
      
      if (subtasks && subtasks.length > 0) {
        const incompleteSubtasks = subtasks.filter((s: any) => s.status !== 'completed');
        
        if (incompleteSubtasks.length > 0) {
          alert(
            `⚠️ Cannot submit for approval: ${incompleteSubtasks.length} subtask(s) must be completed first.\n\n` +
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
    if (!id) return;
    try {
      setStatusBusy(true);
      await api.patch(`/tasks/${id}/status`, { status });
      await Promise.all([fetchTask(), fetchTimeline()]);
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

    const previousStatus = task.status;
    setStatusBusy(true);
    setTask((current) => (current ? { ...current, status: nextStatus } : current));

    try {
      await api.patch(`/tasks/${id}/status`, { status: nextStatus });
      await Promise.all([fetchTask(), fetchTimeline()]);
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

  const handleForwardTask = async () => {
    if (!id || !forwardUserId) {
      alert('Please select a user to forward to');
      return;
    }
    
    // Check if task is overdue before forwarding
    if (isTaskOverdue(task)) {
      alert('⚠️ Warning: This task is overdue. Overdue tasks cannot be forwarded. Please complete the task or update its status first.');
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
      
      // Convert FileList to Array and compress files
      const fileArray = Array.from(files);
      const { compressFiles } = await import('../utils/fileCompression');
      const compressedFiles = await compressFiles(fileArray, {
        maxSizeMB: 1,
        maxWidthOrHeight: 1920,
      });
      
      // Validate file size after compression (2MB limit)
    const MAX_FILE_SIZE = 2 * 1024 * 1024; // 2MB in bytes
    const invalidFiles: string[] = [];
    
      for (const file of compressedFiles) {
      if (file.size > MAX_FILE_SIZE) {
        invalidFiles.push(file.name);
      }
    }
    
    if (invalidFiles.length > 0) {
        alert(`File size limit exceeded (2MB max) after compression:\n${invalidFiles.join('\n')}`);
      return;
    }
    
      // Upload compressed files
      for (let i = 0; i < compressedFiles.length; i++) {
        const compressedFile = compressedFiles[i];
        const originalFile = fileArray[i];
        
        // Ensure filename is preserved (backup check)
        const fileToUpload = (!compressedFile.name || 
                             compressedFile.name === 'blob' || 
                             compressedFile.name.startsWith('blob.') ||
                             compressedFile.name !== originalFile.name)
          ? new File([compressedFile], originalFile.name, { 
              type: compressedFile.type || originalFile.type,
              lastModified: originalFile.lastModified
            })
          : compressedFile;
        
        const data = new FormData();
        // Explicitly set filename as 3rd parameter to ensure multer receives correct originalname
        data.append('file', fileToUpload, originalFile.name);
        await api.post(`/tasks/${id}/attachments`, data, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      }
      await Promise.all([fetchAttachments(), fetchTimeline()]);
    } catch (error: any) {
      const errorMsg = error.response?.data?.error || 'Failed to upload attachment';
      alert(errorMsg);
    } finally {
      setUploadBusy(false);
    }
  };

  const handleAttachmentDelete = async (attachmentId: string) => {
    if (!id) return;
    if (!confirm('Remove this attachment?')) return;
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
      const response = await api.post(`/tasks/${id}/approve`);
      await Promise.all([fetchTask(), fetchTimeline()]);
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
        alert(`✓ ${message}`);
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
    <div className="flex min-h-full flex-col bg-slate-50 dark:bg-slate-900">
      <header className="fixed top-[68px] left-0 lg:left-[256px] right-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 sm:gap-3 px-3 py-2 sm:px-6 sm:py-3">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100 flex-shrink-0"
              aria-label="Go back"
            >
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              Back
            </button>
            <div className="h-6 w-px bg-slate-200 dark:bg-slate-700 flex-shrink-0" />
            <div className="flex-1 min-w-0">
            {/* Breadcrumb */}
            <nav className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
            <button
                onClick={() => navigate('/workspace')}
                className="hover:text-slate-900 dark:hover:text-slate-200 transition font-medium"
            >
                Tasks
            </button>
              {task?.project && (
                <>
                  <span className="text-slate-400 dark:text-slate-500">/</span>
                  <button
                    onClick={() => navigate(`/workspace?project=${task.project?.id}`)}
                    className="hover:text-slate-900 dark:hover:text-slate-200 transition truncate max-w-[150px] font-medium"
                    title={task.project.name}
                  >
                    {task.project.name}
                  </button>
                </>
              )}
              {task?.folder && (
                <>
                  <span className="text-slate-400 dark:text-slate-500">/</span>
                  <button
                    onClick={() => navigate(`/workspace?project=${task.project?.id}&folder=${task.folder?.id}`)}
                    className="hover:text-slate-900 dark:hover:text-slate-200 transition truncate max-w-[150px] font-medium"
                    title={task.folder.name}
                  >
                    {task.folder.name}
                  </button>
                </>
              )}
              <span className="text-slate-400 dark:text-slate-500">/</span>
              <div className="flex items-center gap-2">
                {task?.parentTaskId && (
                  <span
                    className="inline-flex items-center justify-center w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-slate-500 flex-shrink-0"
                    title="Recurring task instance"
                  />
                )}
              <span className="text-lg text-slate-900 dark:text-slate-100 font-semibold break-words" title={task?.title}>
                {task?.title || 'Loading...'}
              </span>
                {task?.parentTaskId && task?.startDate && (
                  <span className="text-sm text-slate-500 dark:text-slate-400 font-normal">
                    • {format(new Date(task.startDate), 'MMM dd, yyyy')}
                  </span>
                )}
              </div>
            </nav>
            {task?.parentTaskId && (
              <div className="mt-1 flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-slate-500" />
                  Recurring instance
                </span>
              </div>
            )}
            </div>
          </div>
          <div className="flex items-center gap-2" />
        </div>
      </header>

      {/* Mobile bottom tab bar */}
      {isMobile && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 p-2 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setMobileTab('comments')}
              className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
                mobileTab === 'comments'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              Comments
            </button>
            <button
              onClick={() => setMobileTab('activity')}
              className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
                mobileTab === 'activity'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              Activity
            </button>
          </div>
        </div>
      )}

      <main className={`mx-auto grid w-full max-w-6xl flex-1 grid-cols-12 gap-3 sm:gap-6 px-3 pt-[124px] sm:pt-[104px] py-4 sm:px-6 sm:py-6 ${isMobile ? 'pb-20' : ''}`}>
        {( !isMobile || mobileTab === 'comments') && (
        <div className="col-span-12 md:col-span-8 flex min-w-0 flex-col gap-3 sm:gap-6 pb-20 lg:pb-0">
          <SectionCard
            title={task?.title || 'Loading task...'}
            status={
              // Status for desktop header - compact version
              <>
                                  <span
                  className={`${STATUS_PILL_COMPACT} ${
                      statusBadgeStyles[task.status] ?? 'bg-slate-200 text-slate-800 dark:bg-slate-700/70 dark:text-slate-200'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                    className={`h-2 w-2 flex-shrink-0 rounded-full ${
                        statusAccentStyles[task.status] ?? 'bg-slate-400'
                      }`}
                    />
                  <span>{getStatusLabel(task.status)}</span>
                  </span>
                {task.approvalStatus && task.approvalStatus !== 'none' && (
                  <Badge variant={task.approvalStatus} />
                )}
              </>
            }
            right={
              canEdit ? (
                  <button
                    onClick={() => {
                      setStatusMenuOpen(false);
                      navigate(`/tasks/${id}/edit`);
                    }}
                  className="inline-flex items-center justify-center rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition focus:outline-none focus:ring-2 focus:ring-cyan-400 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                  aria-label="Edit task"
                  >
                  <EditIcon />
                  </button>
              ) : null
            }
          >
            {/* Status tag below title on mobile only - compact version */}
            {isMobile && (
              <div className="mb-3 flex items-center gap-2">
                <span
                  className={`${STATUS_PILL_COMPACT} ${
                    statusBadgeStyles[task.status] ?? 'bg-slate-200 text-slate-800 dark:bg-slate-700/70 dark:text-slate-200'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 flex-shrink-0 rounded-full ${
                      statusAccentStyles[task.status] ?? 'bg-slate-400'
                    }`}
                  />
                  <span>{getStatusLabel(task.status)}</span>
                </span>
                {task.approvalStatus && task.approvalStatus !== 'none' && (
                  <Badge variant={task.approvalStatus} />
                )}
              </div>
            )}
            {useWorkspaceV2 && workspaceData && workspaceData.workflow.steps.length > 0 && (
              <div className="mb-3 flex flex-wrap items-center gap-1">
                {workspaceData.workflow.steps.map((step, index) => (
                  <div key={step.id} className="flex items-center gap-1">
                    {index > 0 && (
                      <span className="text-slate-300 dark:text-slate-600" aria-hidden>
                        ↓
                      </span>
                    )}
                    <span
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium ${
                        step.state === 'current'
                          ? 'border-indigo-400/60 bg-indigo-50 text-indigo-700 dark:border-indigo-500/50 dark:bg-indigo-950/40 dark:text-indigo-300'
                          : step.state === 'done'
                            ? 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-400'
                            : 'border-slate-200 bg-white text-slate-400 dark:border-slate-700 dark:bg-slate-900/30 dark:text-slate-500'
                      }`}
                      title={step.holder?.name}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          step.state === 'current'
                            ? 'bg-indigo-500'
                            : step.state === 'done'
                              ? 'bg-emerald-500'
                              : 'bg-slate-300 dark:bg-slate-600'
                        }`}
                        aria-hidden
                      />
                      {step.holder?.name ?? step.label}
                    </span>
                  </div>
                ))}
              </div>
            )}
            {useWorkspaceV2 && workspaceData && (
              <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                {workspaceData.counts.attachments > 0 && (
                  <span className="rounded-md border border-slate-200 px-2 py-0.5 dark:border-slate-700">
                    {workspaceData.counts.attachments} attachment{workspaceData.counts.attachments === 1 ? '' : 's'}
                  </span>
                )}
                {workspaceData.checklist.total > 0 && (
                  <span className="rounded-md border border-slate-200 px-2 py-0.5 dark:border-slate-700">
                    Checklist {workspaceData.checklist.completed}/{workspaceData.checklist.total}
                  </span>
                )}
                {workspaceData.latestComment && (
                  <span className="min-w-0 truncate rounded-md border border-slate-200 px-2 py-0.5 dark:border-slate-700">
                    Latest: {workspaceData.latestComment.content}
                  </span>
                )}
              </div>
            )}
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <div>
                <p className="text-xs uppercase tracking-wide text-slate-400">Owner</p>
                <p className="mt-1 text-sm font-medium text-slate-700 dark:text-slate-200">
                  {task.creator.name}
                </p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-slate-400">Assignee</p>
                <p className="mt-1 text-sm font-medium text-slate-700 dark:text-slate-200">
                  {task.assignee?.name || 'Unassigned'}
                </p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-slate-400">Department</p>
                <p className="mt-1 text-sm font-medium text-slate-700 dark:text-slate-200">
                  {task.department?.name || '—'}
                </p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-slate-400">Project</p>
                <p className="mt-1 text-sm font-medium text-slate-700 dark:text-slate-200">
                  {task.project?.name || '—'}
                </p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-slate-400">Folder</p>
                <p className="mt-1 text-sm font-medium text-slate-700 dark:text-slate-200">
                  {task.folder?.name || '—'}
                </p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-slate-400">Budget</p>
                <p className="mt-1 text-sm font-medium text-slate-700 dark:text-slate-200">
                  {formatCurrency(task.amount)}
                </p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-slate-400">Start Date</p>
                <p className="mt-1 text-sm font-medium text-slate-700 dark:text-slate-200">
                  {formatDate(task.startDate)}
                </p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-slate-400">Due Date</p>
                <div className="mt-1 flex items-center gap-2">
                  {useWorkspaceV2 && workspaceData ? (
                    <span
                      className={`text-sm font-medium ${formatDueDateDisplay(workspaceData.dueDate, workspaceData.dueDateLabel, workspaceData.dueDateUrgency).className}`}
                    >
                      {formatDueDateDisplay(workspaceData.dueDate, workspaceData.dueDateLabel, workspaceData.dueDateUrgency).label}
                    </span>
                  ) : (
                    <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                      {formatDate(task.dueDate)}
                    </p>
                  )}
                  {canRequestDueDateChange && !isTaskOverdue(task) && (
                    <button
                      type="button"
                      onClick={() => {
                        setDueDateRequestNewDate(task.dueDate ? new Date(task.dueDate) : new Date());
                        setShowDueDateRequestModal(true);
                      }}
                      className="text-xs text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
                      title="Request to change due date"
                    >
                      Request Change
                    </button>
                  )}
                  {canRequestDueDateChange && isTaskOverdue(task) && (
                    <span className="text-xs text-slate-500 dark:text-slate-400" title="Cannot request due date change for overdue tasks">
                      (Overdue - Contact creator)
                    </span>
                  )}
                  {isCreator && dueDateChangeRequests.filter((r) => r.status === 'pending').length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowDueDateRequests(true)}
                      className="relative inline-flex items-center rounded-full bg-amber-100 px-2 py-1 text-xs font-medium text-amber-800 hover:bg-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:hover:bg-amber-900/50"
                      title="View pending due date change requests"
                    >
                      <svg className="h-4 w-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                      </svg>
                      {dueDateChangeRequests.filter((r) => r.status === 'pending').length} Pending
                    </button>
                  )}
                </div>
              </div>
            </div>
            {task.description && (
              <div className="mt-4 sm:mt-6">
                <p className="text-xs uppercase tracking-wide text-slate-400">Description</p>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {task.description}
                </p>
              </div>
            )}
            {task.requiresResubmission && task.rejectionReason && (
              <div className="mt-4 sm:mt-6 rounded-lg border border-rose-200 bg-rose-50 p-3 sm:p-4 dark:border-rose-800 dark:bg-rose-900/20">
                <div className="flex items-start gap-3">
                  <svg
                    className="h-5 w-5 flex-shrink-0 text-rose-600 dark:text-rose-400"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                    />
                  </svg>
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-rose-900 dark:text-rose-300">
                      Rejection Reason
                    </p>
                    <p className="mt-1 text-sm text-rose-700 dark:text-rose-400">
                      {task.rejectionReason}
                    </p>
                    <p className="mt-2 text-xs text-rose-600 dark:text-rose-500">
                      This task requires resubmission. Please address the feedback above and resubmit.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </SectionCard>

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

          {/* Reminder Acknowledgment Box - appears between Task Details and Priority & Recurrence */}
          {task && 
           task.reminderType && 
           task.reminderType !== 'none' && 
           task.lastReminderSentAt && // Check if reminder was sent (not nextReminderDate)
           task.assignee?.id === user?.id && // Only show for assignee
           (
            <div className="rounded-2xl border-2 border-amber-200 bg-gradient-to-br from-amber-50 to-yellow-50/60 p-4 sm:p-6 shadow-sm dark:border-amber-800/50 dark:from-amber-900/20 dark:to-yellow-900/20">
              <div className="flex items-start gap-4">
                <div className="flex-shrink-0">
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
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                    Reminder Pending Acknowledgment
                  </h3>
                  <p className="mt-1 text-sm text-amber-700 dark:text-amber-300">
                    A reminder was sent for this task. Please acknowledge to confirm you've seen it.
                    {task.lastReminderSentAt && (
                      <span className="block mt-1 text-xs text-amber-600 dark:text-amber-400">
                        Reminder sent: {formatDate(task.lastReminderSentAt, true)}
                      </span>
                    )}
                  </p>
                  <button
                    onClick={() => setShowAcknowledgeModal(true)}
                    className="mt-3 inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:bg-amber-700 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 dark:bg-amber-500 dark:hover:bg-amber-600"
                  >
                    <svg
                      className="h-4 w-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                    Acknowledge Reminder
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Priority & Recurrence remains under overview */}

          <SectionCard 
            title="Priority & Recurrence"
          >
            <div className="grid grid-cols-1 gap-3 sm:gap-4 sm:grid-cols-3">
              <div>
                <p className="text-xs uppercase tracking-wide text-slate-400">Priority</p>
                <p className="mt-1 text-sm font-medium capitalize text-slate-700 dark:text-slate-200">
                  {priorityLabel(task.priorityFlag)}
                </p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-slate-400">Repeats</p>
                <div className="mt-1 flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  {parseRecurrenceSummary(task.recurrenceType, task.recurrenceRule)}
                </p>
                  {/* Only show stop button on parent tasks (not child instances) */}
                  {task.recurrenceType && 
                   task.recurrenceType !== 'none' && 
                   !task.parentTaskId && // Only parent tasks can stop recurrence
                   (user?.id === task.creator.id || user?.role === 'admin') && (
                    <>
                    <button
                      type="button"
                      onClick={handleStopRecurringClick}
                      disabled={stopRecurringBusy}
                        className="ml-2 rounded px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-900/20 disabled:opacity-50 transition"
                      title="Stop recurring task (prevents future instances)"
                    >
                      {stopRecurringBusy ? 'Stopping...' : 'Stop'}
                    </button>
                      {/* Sync Checklist Button - only show if parent has checklist items */}
                      {checklistItems && checklistItems.length > 0 && (
                        <button
                          type="button"
                          onClick={handleSyncChecklistToChildren}
                          disabled={syncChecklistBusy}
                          className="ml-2 rounded px-2 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-900/20 disabled:opacity-50 transition flex items-center gap-1"
                          title="Sync checklist items to all incomplete child task instances"
                        >
                          {syncChecklistBusy ? (
                            <>
                              <svg className="h-3 w-3 animate-spin" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                              </svg>
                              Syncing...
                            </>
                          ) : (
                            <>
                              <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                              </svg>
                              Sync Checklist
                            </>
                          )}
                        </button>
                      )}
                    </>
                  )}
                  {/* Show info for child tasks */}
                  {task.parentTaskId && task.recurrenceType && task.recurrenceType !== 'none' && (
                    <span className="ml-2 text-xs text-slate-500 dark:text-slate-400" title="This is a recurring task instance. Stop recurrence on the parent task.">
                      (Instance)
                    </span>
                  )}
                </div>
              </div>
              
              {/* Reminder Frequency Display */}
              <div>
                <p className="text-xs uppercase tracking-wide text-slate-400">Reminder</p>
                <div className="mt-1">
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                    {parseReminderSummary(task.reminderType, task.reminderFrequency, task.reminderRule)}
                </p>
                  {/* Show additional reminder details if available */}
                  {task.reminderType && task.reminderType !== 'none' && task.reminderRule && (() => {
                    try {
                      const parsedRule = JSON.parse(task.reminderRule);
                      const hasWeekdays = task.reminderType === 'weekly' && parsedRule.weekdays && parsedRule.weekdays.length > 0;
                      const hasMonthlyDay = task.reminderType === 'monthly' && parsedRule.monthlyDay;
                      
                      if (hasWeekdays || hasMonthlyDay) {
                        return (
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            {hasWeekdays && (
                              <span>
                                On: {parsedRule.weekdays.map((day: string) => {
                                  const weekdayMap: { [key: string]: string } = {
                                    'MO': 'Monday', 'TU': 'Tuesday', 'WE': 'Wednesday', 
                                    'TH': 'Thursday', 'FR': 'Friday', 'SA': 'Saturday', 'SU': 'Sunday'
                                  };
                                  return weekdayMap[day] || day;
                                }).join(', ')}
                              </span>
                            )}
                            {hasMonthlyDay && (
                              <span>On day {parsedRule.monthlyDay} of each month</span>
                            )}
                          </p>
                        );
                      }
                    } catch (e) {
                      // Ignore parse errors
                    }
                    return null;
                  })()}
                </div>
              </div>
            </div>

            {task.priorityNotes && (
              <div className="mt-3 sm:mt-4 rounded-lg bg-amber-50 p-2 sm:p-3 text-sm text-amber-800 dark:bg-amber-900/20 dark:text-amber-200">
                {task.priorityNotes}
              </div>
            )}
          </SectionCard>

          <ChecklistCard 
            taskId={task.id} 
            canEdit={canEdit || isAssignee} 
            users={users}
            taskCreatorId={task.creator.id}
            hasBeenForwarded={hasBeenForwarded}
            onItemsChange={fetchChecklistItems}
          />

          <div ref={subtasksSectionRef}>
            {subtasksVisible ? (
              <SubtaskList
                parentTaskId={task.id}
                canManage={canEdit || isAssignee}
                onSubtaskCreated={() => setRefreshSubtasks(prev => prev + 1)}
                taskCreatorId={task.creatorId}
                currentUserId={user?.userId}
                isAdmin={isAdmin}
                subtasks={subtasks}
                loading={subtasksLoading}
                workingDaysSettings={workingDaysSettings}
                onChanged={() => setRefreshSubtasks(prev => prev + 1)}
              />
            ) : (
              <SectionCard
                title="Subtasks"
                subtitle={
                  (task._count?.subtasks ?? 0) > 0
                    ? `${task._count?.subtasks} subtask${task._count?.subtasks === 1 ? '' : 's'}`
                    : 'No subtasks'
                }
              >
                <div className="flex items-center justify-center py-6 text-sm text-slate-400 dark:text-slate-500">
                  {(task._count?.subtasks ?? 0) > 0
                    ? 'Subtasks load when this section is in view'
                    : 'No subtasks yet'}
                </div>
              </SectionCard>
            )}
          </div>

          {/* Subtask Planning Charts - for task owners/admin */}
          {canViewPlanningCharts && subtasks.length > 0 && (
            <SectionCard
              title="Subtask Planning Charts"
              subtitle="Dependencies, critical path, and today-aware delay analysis"
              right={(
                <div className="flex items-center gap-2">
                  {planningChartsExpanded && (
                    <>
                      <button
                        onClick={() => setSubtaskPlanningView('graph')}
                        className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                          subtaskPlanningView === 'graph'
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                        }`}
                      >
                        Graph
                      </button>
                      <button
                        onClick={() => setSubtaskPlanningView('gantt')}
                        className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                          subtaskPlanningView === 'gantt'
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                        }`}
                      >
                        Gantt
                      </button>
                      <button
                        onClick={() => setSubtaskPlanningView('risk')}
                        className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                          subtaskPlanningView === 'risk'
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                        }`}
                      >
                        Risk
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => setPlanningChartsExpanded((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                    aria-expanded={planningChartsExpanded}
                  >
                    <svg
                      className={`h-4 w-4 transition-transform ${planningChartsExpanded ? 'rotate-180' : ''}`}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                    {planningChartsExpanded ? 'Hide' : 'Show'}
                  </button>
                </div>
              )}
            >
              {!planningChartsExpanded ? (
                <button
                  onClick={() => setPlanningChartsExpanded(true)}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 py-6 text-sm font-medium text-slate-500 transition hover:border-indigo-300 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-400 dark:hover:border-indigo-600 dark:hover:text-indigo-300"
                >
                  Show planning charts
                </button>
              ) : (
              <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-x-auto">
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
                  <div className="p-4 sm:p-6">
                    {subtaskRiskRows.length === 0 ? (
                      <p className="text-sm text-slate-500 dark:text-slate-400">No subtasks available for risk analysis.</p>
                    ) : (
                      <>
                        <div className="mb-4 flex flex-wrap items-center gap-2">
                          {([
                            { id: 'all', label: 'All', count: riskFilterCounts.all, tone: 'slate' },
                            { id: 'blocked', label: 'Blocked', count: riskFilterCounts.blocked, tone: 'rose' },
                            { id: 'slipping', label: 'Late > 3d', count: riskFilterCounts.slipping, tone: 'amber' },
                            { id: 'high_impact', label: 'High impact', count: riskFilterCounts.high_impact, tone: 'indigo' },
                          ] as const).map(chip => {
                            const active = riskFilter === chip.id;
                            const activeClass =
                              chip.tone === 'rose' ? 'bg-rose-600 text-white border-rose-600'
                              : chip.tone === 'amber' ? 'bg-amber-500 text-white border-amber-500'
                              : chip.tone === 'indigo' ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100';
                            return (
                              <button
                                key={chip.id}
                                onClick={() => setRiskFilter(chip.id)}
                                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                                  active
                                    ? activeClass
                                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                                }`}
                              >
                                <span>{chip.label}</span>
                                <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                                  active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                                }`}>
                                  {chip.count}
                                </span>
                              </button>
                            );
                          })}
                        </div>

                        {filteredSubtaskRiskRows.length === 0 ? (
                          <p className="text-sm text-slate-500 dark:text-slate-400">
                            No subtasks match this filter. Try a different view.
                          </p>
                        ) : (
                          <div className="space-y-3">
                            {filteredSubtaskRiskRows.map((row, idx) => {
                              const isLate = row.currentDelayDays > 0;
                              const statusLabel = row.status === 'blocked'
                                ? 'Blocked'
                                : isLate
                                  ? `Late ${row.currentDelayDays}d`
                                  : row.forecastVarianceDays > 0
                                    ? 'Slipping'
                                    : 'On Track';
                              const statusClass = row.status === 'blocked'
                                ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300'
                                : isLate
                                  ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300'
                                  : row.forecastVarianceDays > 0
                                    ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300'
                                    : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300';
                              return (
                                <button
                                  key={row.id}
                                  onClick={() => navigate(`/subtasks/${row.id}`)}
                                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 p-3 text-left hover:border-indigo-300 dark:hover:border-indigo-600 transition"
                                >
                                  <div className="flex items-center justify-between gap-3">
                                    <div className="min-w-0">
                                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                                        #{idx + 1} {row.title}
                                      </p>
                                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
                                        Driver: {row.drivingLabel} • Assignee: {row.assigneeName}
                                        {row.downstreamCount > 0 && (
                                          <> • Blocks {row.downstreamCount} subtask{row.downstreamCount === 1 ? '' : 's'}</>
                                        )}
                                      </p>
                                    </div>
                                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass}`} title={row.delayHeadline}>
                                      {statusLabel}
                                    </span>
                                  </div>
                                  <div className="mt-2 grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                                    <p className="text-slate-600 dark:text-slate-300">
                                      Baseline: <span className="font-semibold">{row.baselineDue ? format(row.baselineDue, 'dd MMM') : '—'}</span>
                                    </p>
                                    <p className="text-slate-600 dark:text-slate-300">
                                      Forecast: <span className="font-semibold">{row.forecastDue ? format(row.forecastDue, 'dd MMM') : '—'}</span>
                                    </p>
                                    <p className="text-slate-600 dark:text-slate-300">
                                      Current delay: <span className={`font-semibold ${isLate ? 'text-rose-600 dark:text-rose-300' : 'text-emerald-600 dark:text-emerald-300'}`}>
                                        {isLate ? `${row.currentDelayDays}d` : '0d'}
                                      </span>
                                      {isLate && (
                                        <span className="ml-1 text-slate-400">({delayAttributionLabel(row.delayAttribution)})</span>
                                      )}
                                    </p>
                                    <p className="text-slate-600 dark:text-slate-300">
                                      Forecast variance: <span className={`font-semibold ${row.forecastVarianceDays > 0 ? 'text-rose-600 dark:text-rose-300' : 'text-emerald-600 dark:text-emerald-300'}`}>
                                        {row.forecastVarianceDays > 0 ? '+' : ''}{row.forecastVarianceDays}d
                                      </span>
                                    </p>
                                    <p className="text-slate-600 dark:text-slate-300">
                                      Dep. delay: <span className="font-semibold">{row.dependencyDelayDays}d</span>
                                    </p>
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
              )}
            </SectionCard>
          )}

          {/* Subtask Review Status - Show button to review or confirmation when reviewed */}
          {(() => {
            if (!task || !subtasks || subtasks.length === 0) return null;
            
            // Check if all subtasks are completed
            const allCompleted = subtasks.every((s: any) => s.status === 'completed');
            const hasPendingReview = subtasks.some((s: any) => s.reviewStatus === 'pending_review');
            
            // Show "Review Subtasks" button if subtasks are completed but not reviewed
            if (allCompleted && !task.subtasksReviewed && task.approvalType && task.approvalType !== 'none') {
              return (
                <div className="rounded-2xl border border-orange-200 bg-orange-50/50 p-4 sm:p-6 dark:border-orange-800/50 dark:bg-orange-900/20">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <svg className="h-5 w-5 text-orange-600 dark:text-orange-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                      </svg>
                      <div>
                        <p className="text-sm font-medium text-orange-900 dark:text-orange-100">
                          Review Required
                        </p>
                        <p className="text-xs text-orange-700 dark:text-orange-300">
                          {hasPendingReview 
                            ? `${subtasks.filter((s: any) => s.reviewStatus === 'pending_review').length} subtask(s) pending review`
                            : 'All subtasks completed. Review them before submitting for approval.'}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={handleReviewSubtasks}
                      disabled={reviewSubtasksBusy}
                      className="px-4 py-2 rounded-lg bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
                    >
                      {reviewSubtasksBusy ? 'Reviewing...' : 'Review Subtasks'}
                    </button>
                  </div>
                </div>
              );
            }
            
            // Show green confirmation when all subtasks are reviewed
            if (task.subtasksReviewed && task.subtasksReviewedByUser) {
              return (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 sm:p-6 dark:border-emerald-800/50 dark:bg-emerald-900/20">
                  <div className="flex items-center gap-3">
                    <svg className="h-5 w-5 text-emerald-600 dark:text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <div>
                      <p className="text-sm font-medium text-emerald-900 dark:text-emerald-100">
                        Subtasks Reviewed
                      </p>
                      <p className="text-xs text-emerald-700 dark:text-emerald-300">
                        Reviewed by {task.subtasksReviewedByUser.name} {task.subtasksReviewedAt ? `on ${format(new Date(task.subtasksReviewedAt), 'MMM d, yyyy')}` : ''}
                      </p>
                    </div>
                  </div>
                </div>
              );
            }
            
            return null;
          })()}

          <SectionCard title="Attachments" subtitle="Share invoices, briefs, or other context.">
            <div className="space-y-3 sm:space-y-4">
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-white px-3 py-6 sm:px-4 sm:py-10 text-center text-sm text-slate-500 transition hover:border-indigo-400 hover:text-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:border-indigo-400/70">
                <span className="font-medium text-indigo-600 dark:text-indigo-300">
                  {uploadBusy ? 'Uploading…' : 'Drag & drop or click to upload'}
                </span>
                <span className="mt-1 text-xs">PDF, DOCX, XLSX, PNG up to 1MB</span>
                <input
                  type="file"
                  multiple
                  onChange={(event) => handleAttachmentUpload(event.target.files)}
                  className="hidden"
                  disabled={uploadBusy}
                />
              </label>

              {attachments.length === 0 && (
                <p className="rounded-lg border border-dashed border-slate-200 px-3 py-4 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  No attachments yet
                </p>
              )}

              <ul className="space-y-3">
                {attachments.map((attachment) => (
                  <li
                    key={attachment.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm shadow-sm dark:border-slate-700 dark:bg-slate-900"
                  >
                    <div>
                      <p className="font-medium text-slate-700 dark:text-slate-200">
                        {attachment.filename}
                      </p>
                      <p className="text-xs text-slate-400">
                        Uploaded by {attachment.user.name} on {formatDate(attachment.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <a
                        href={resolveAttachmentUrl(attachment.filepath)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-full border border-slate-200 px-3 py-1 text-xs font-medium text-slate-600 transition hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700 dark:text-slate-300 dark:hover:border-indigo-400 dark:hover:text-indigo-300"
                      >
                        Download
                      </a>
                      {(isAdmin || user?.id === attachment.user.id) && (
                        <button
                          type="button"
                          onClick={() => handleAttachmentDelete(attachment.id)}
                          className="rounded-full border border-slate-200 px-3 py-1 text-xs font-medium text-slate-500 transition hover:border-rose-300 hover:text-rose-600 dark:border-slate-700 dark:text-slate-300 dark:hover:border-rose-400 dark:hover:text-rose-300"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </SectionCard>
        </div>
        )}

        <aside className="col-span-12 md:col-span-4">
          <div className="relative">
            <div className={`${isMobile ? '' : 'sticky top-[128px]'} z-20 space-y-3 sm:space-y-4`}>
              {(!isMobile || mobileTab === 'comments') && (
                <section>
                  <CommentsPanel
                    taskId={task.id}
                    comments={(timeline.filter(t => t.type === 'comment').map((c: any) => ({
                      ...c,
                      createdAt: c.timestamp || c.createdAt, // Map timestamp to createdAt for CommentsPanel
                    })) as any) || []}
                    commentValue={comment}
                    onChangeComment={setComment}
                    onSubmit={handleAddComment}
                    isSubmitting={commentBusy}
                    headerExtras={task.approvalStatus && task.approvalStatus !== 'none' ? <Badge variant={task.approvalStatus} /> : undefined}
                  />
                </section>
              )}
              {/* Warning: specific approval type but no approvers set */}
              {(!isMobile || mobileTab === 'comments') && task.approvalType === 'specific' && approvers.length === 0 && (
                <section>
                  <div className="rounded-2xl border border-red-200 bg-red-50/50 p-4 sm:p-6 dark:border-red-800/50 dark:bg-red-900/20">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <svg className="h-5 w-5 flex-shrink-0 text-red-600 dark:text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
                        </svg>
                        <div>
                          <p className="text-sm font-semibold text-red-900 dark:text-red-100">No Approvers Set</p>
                          <p className="text-xs text-red-700 dark:text-red-300">
                            This task requires specific approvers but none are configured. Add approvers to enable submission for approval.
                          </p>
                        </div>
                      </div>
                      {isAdmin && (
                        <button
                          onClick={() => setShowAddApproversModal(true)}
                          className="flex-shrink-0 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 transition-colors"
                        >
                          Add Approvers
                        </button>
                      )}
                    </div>
                  </div>
                </section>
              )}
              {(!isMobile || mobileTab === 'comments') && approvers.length > 0 && (
                <section>
                  <ApprovalBox
                    approvers={approvers}
                    approvalType={task.approvalType || '360'}
                    taskId={task.id}
                    onApprove={handleApprove}
                    onReject={() => {
                      setRejectionType('reject');
                      setShowRejectionModal(true);
                    }}
                    onSuggestChanges={() => {
                      setRejectionType('suggest_changes');
                      setShowRejectionModal(true);
                    }}
                    canApprove={canApprove}
                    isPending={isPendingApproval}
                  />
                </section>
              )}
              {(!isMobile || mobileTab === 'activity') && (
                <section>
                  <TimelinePanel items={timeline} />
                </section>
              )}
            </div>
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


