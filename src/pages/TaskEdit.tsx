import { useState, useEffect, useMemo, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import Layout from '../components/Layout';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { isEagleEyeUIEnabled } from '../lib/featureFlags';
import ModernCalendar from '../components/shared/ModernCalendar';
import PriorityFlagDropdown from '../components/PriorityFlagDropdown';
import { TaskFlag } from '../types/task';
import {
  TaskApprovalWorkflowEdit,
  type ManualApproverRow,
} from '../components/tasks/TaskApprovalWorkflowEdit';

interface User {
  id: string;
  name: string;
  email: string;
}

interface Department {
  id: string;
  name: string;
}

interface Task {
  id: string;
  title: string;
  description?: string;
  assigneeId?: string;
  departmentId?: string;
  amount?: number;
  startDate?: string;
  dueDate?: string;
  approvalType: string;
  approvalTemplateId?: string | null;
  status?: string;
  projectId?: string;
  folderId?: string;
  creatorId?: string;
  priorityFlag?: string;
  priorityNotes?: string;
  recurrenceType?: string;
  recurrenceRule?: string;
  reminderType?: string;
  reminderFrequency?: number;
  reminderRule?: string;
  reminderStartDate?: string;
  reminderEndDate?: string;
  approvers?: Array<{
    id: string;
    levelOrder: number;
    approverUserId: string;
  }>;
}

// SectionCard component moved outside to prevent recreation on every render
const SectionCard = ({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) => (
  <section className="rounded-2xl border border-slate-200 bg-white shadow-sm backdrop-blur-sm transition-shadow hover:shadow-md dark:border-slate-700 dark:bg-slate-800/60">
    <header className="border-b border-slate-100 px-4 py-4 sm:px-6 sm:py-5 dark:border-slate-700">
      <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h2>
      {subtitle && (
        <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>
      )}
    </header>
    <div className="px-4 py-5 sm:px-6 sm:py-6">{children}</div>
  </section>
);

const TaskEdit = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [users, setUsers] = useState<User[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [projects, setProjects] = useState<Array<{ id: string; name: string; color?: string; isArchived?: boolean }>>([]);
  const [folders, setFolders] = useState<Array<{ id: string; name: string; projectId: string; color?: string }>>([]);
  const [task, setTask] = useState<Task | null>(null);
  const eagleEye = isEagleEyeUIEnabled();

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    assigneeId: '',
    departmentId: '',
    amount: '',
    startDate: '',
    dueDate: '',
    projectId: '',
    folderId: '',
    priorityFlag: 'NONE' as TaskFlag,
    priorityNotes: '',
  });

  const [recurrence, setRecurrence] = useState({
    type: 'none' as 'none' | 'daily' | 'weekly' | 'monthly',
    interval: 1,
    weekdays: [] as string[],
    monthlyDay: 1,
    ends: 'never' as 'never' | 'on_date' | 'after',
    endDate: null as Date | null,
    occurrences: 10,
    durationDays: undefined as number | undefined,
  });

  const [reminder, setReminder] = useState({
    type: 'none' as 'none' | 'daily' | 'weekly' | 'monthly',
    frequency: 1,
    weekdays: [] as string[],
    monthlyDay: 1,
    startDate: null as Date | null,
    endDate: null as Date | null,
  });

  const [approvalType, setApprovalType] = useState('360');
  const [approvalTemplateId, setApprovalTemplateId] = useState('');
  const [manualApprovers, setManualApprovers] = useState<ManualApproverRow[]>([]);
  const [approvalTemplates, setApprovalTemplates] = useState<
    Array<{
      id: string;
      name: string;
      isActive?: boolean;
      stages?: Array<{ levelOrder: number; approverType: string; approverValue: string }>;
    }>
  >([]);

  const WEEKDAYS = [
    { value: 'MO', label: 'Mon' },
    { value: 'TU', label: 'Tue' },
    { value: 'WE', label: 'Wed' },
    { value: 'TH', label: 'Thu' },
    { value: 'FR', label: 'Fri' },
    { value: 'SA', label: 'Sat' },
    { value: 'SU', label: 'Sun' },
  ];
  // Parse date value from backend (YYYY-MM-DD string) to Date object at local midnight
  const parseDateValue = (value: string) => {
    if (!value) return null;
    // If it's already YYYY-MM-DD format, create date at local midnight
    if (value.match(/^\d{4}-\d{2}-\d{2}$/)) {
      const [year, month, day] = value.split('-').map(Number);
      return new Date(year, month - 1, day, 0, 0, 0, 0); // Local midnight, no timezone conversion
    }
    // If it's an ISO string from backend, extract date part
    if (value.includes('T')) {
      const datePart = value.split('T')[0];
      const [year, month, day] = datePart.split('-').map(Number);
      return new Date(year, month - 1, day, 0, 0, 0, 0); // Local midnight
    }
    // Fallback: try parsing as-is
    const date = new Date(value);
    if (isNaN(date.getTime())) return null;
    // Extract date components and create at local midnight
    const year = date.getFullYear();
    const month = date.getMonth();
    const day = date.getDate();
    return new Date(year, month, day, 0, 0, 0, 0);
  };
  const handleDateFieldChange = (field: 'startDate' | 'dueDate', date: Date | null) => {
    setFormData((prev) => ({
      ...prev,
      [field]: date ? format(date, 'yyyy-MM-dd') : '',
    }));
  };

  useEffect(() => {
    fetchData();
  }, [id]);

  const fetchData = async () => {
    try {
      const [taskRes, usersRes, deptsRes, projectsRes, templatesRes] = await Promise.all([
        api.get(`/tasks/${id}`),
        api.get('/users'),
        api.get('/departments'),
        api.get('/projects'),
        api.get('/admin/templates').catch(() => ({ data: [] })),
      ]);

      const taskData = taskRes.data;
      setTask(taskData);
      const activeTemplates = (templatesRes.data || []).filter((t: { isActive?: boolean }) => t.isActive);
      setApprovalTemplates(activeTemplates);

      const rowId = () =>
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `row-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      const at = taskData.approvalType || '360';
      setApprovalType(at);
      setApprovalTemplateId(taskData.approvalTemplateId || '');
      if (at === 'specific') {
        const rows: ManualApproverRow[] = (taskData.approvers || []).map(
          (a: { id?: string; approverUserId?: string; levelOrder?: number }) => ({
            id: a.id || rowId(),
            approverUserId: a.approverUserId || '',
            levelOrder: typeof a.levelOrder === 'number' ? a.levelOrder : 1,
          })
        );
        setManualApprovers(
          rows.length ? rows : [{ id: rowId(), approverUserId: '', levelOrder: 1 }]
        );
      } else {
        setManualApprovers([]);
      }
      setUsers(usersRes.data);
      setDepartments(deptsRes.data);
      setProjects(projectsRes.data || []);

      // Populate form data
      setFormData({
        title: taskData.title || '',
        description: taskData.description || '',
        assigneeId: taskData.assigneeId || '',
        departmentId: taskData.departmentId || '',
        amount: taskData.amount ? taskData.amount.toString() : '',
        startDate: taskData.startDate ? (() => {
          // Backend sends dates as ISO strings or Date objects
          // Extract YYYY-MM-DD part without timezone conversion
          const dateStr = typeof taskData.startDate === 'string' 
            ? taskData.startDate 
            : taskData.startDate instanceof Date 
            ? taskData.startDate.toISOString() 
            : String(taskData.startDate);
          
          // If it's already YYYY-MM-DD, use it
          if (dateStr.match(/^\d{4}-\d{2}-\d{2}$/)) {
            return dateStr;
          }
          
          // If it's an ISO string, extract date part
          if (dateStr.includes('T')) {
            return dateStr.split('T')[0];
          }
          
          // Parse and extract date components at local timezone
          const date = new Date(dateStr);
          if (isNaN(date.getTime())) return '';
          const year = date.getFullYear();
          const month = String(date.getMonth() + 1).padStart(2, '0');
          const day = String(date.getDate()).padStart(2, '0');
          return `${year}-${month}-${day}`;
        })() : '',
        dueDate: taskData.dueDate ? (() => {
          // Backend sends dates as ISO strings or Date objects
          // Extract YYYY-MM-DD part without timezone conversion
          const dateStr = typeof taskData.dueDate === 'string' 
            ? taskData.dueDate 
            : taskData.dueDate instanceof Date 
            ? taskData.dueDate.toISOString() 
            : String(taskData.dueDate);
          
          // If it's already YYYY-MM-DD, use it
          if (dateStr.match(/^\d{4}-\d{2}-\d{2}$/)) {
            return dateStr;
          }
          
          // If it's an ISO string, extract date part
          if (dateStr.includes('T')) {
            return dateStr.split('T')[0];
          }
          
          // Parse and extract date components at local timezone
          const date = new Date(dateStr);
          if (isNaN(date.getTime())) return '';
          const year = date.getFullYear();
          const month = String(date.getMonth() + 1).padStart(2, '0');
          const day = String(date.getDate()).padStart(2, '0');
          return `${year}-${month}-${day}`;
        })() : '',
        projectId: taskData.projectId || '',
        folderId: taskData.folderId || '',
        priorityFlag: (taskData.priorityFlag as TaskFlag) || 'NONE',
        priorityNotes: taskData.priorityNotes || '',
      });

      // Parse recurrence data
      if (taskData.recurrenceType && taskData.recurrenceType !== 'none' && taskData.recurrenceRule) {
        try {
          const parsedRule = JSON.parse(taskData.recurrenceRule);
          setRecurrence({
            type: taskData.recurrenceType as 'none' | 'daily' | 'weekly' | 'monthly',
            interval: parsedRule.interval || 1,
            weekdays: parsedRule.weekdays || [],
            monthlyDay: parsedRule.monthlyDay || 1,
            ends: parsedRule.ends || 'never',
            endDate: parsedRule.endDate ? new Date(parsedRule.endDate) : null,
            occurrences: parsedRule.occurrences || 10,
            durationDays: parsedRule.durationDays,
          });
        } catch (e) {
          console.error('Failed to parse recurrence rule:', e);
        }
      }

      // Parse reminder data
      if (taskData.reminderType && taskData.reminderType !== 'none') {
        try {
          const parsedRule = taskData.reminderRule ? JSON.parse(taskData.reminderRule) : {};
          setReminder({
            type: taskData.reminderType as 'none' | 'daily' | 'weekly' | 'monthly',
            frequency: taskData.reminderFrequency || 1,
            weekdays: parsedRule.weekdays || [],
            monthlyDay: parsedRule.monthlyDay || 1,
            startDate: taskData.reminderStartDate ? new Date(taskData.reminderStartDate) : null,
            endDate: taskData.reminderEndDate ? new Date(taskData.reminderEndDate) : null,
          });
        } catch (e) {
          console.error('Failed to parse reminder rule:', e);
        }
      }

      // Fetch folders if project is selected
      if (taskData.projectId) {
        try {
          const foldersRes = await api.get(`/task-folders?projectId=${taskData.projectId}`);
          setFolders(foldersRes.data || []);
        } catch (error) {
          console.error('Failed to load folders', error);
        }
      }
    } catch (error) {
      console.error('Failed to fetch data:', error);
      alert('Failed to load task data');
      navigate('/dashboard');
    } finally {
      setLoadingData(false);
    }
  };

  // Fetch folders when project changes
  useEffect(() => {
    const fetchFolders = async () => {
      if (formData.projectId) {
        try {
          const foldersRes = await api.get(`/task-folders?projectId=${formData.projectId}`);
          setFolders(foldersRes.data || []);
        } catch (error) {
          console.error('Failed to load folders', error);
          setFolders([]);
        }
      } else {
        setFolders([]);
      }
    };
    fetchFolders();
  }, [formData.projectId]);

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
      // Clear folder when project changes
      ...(name === 'projectId' ? { folderId: '' } : {}),
    }));
  }, []); // Empty deps array since we use functional setState

  const canEditTaskOwnership = useMemo(() => {
    if (!task || !user) return false;
    return user.role === 'admin' || task.creatorId === user.id;
  }, [task, user]);

  const approvalWorkflowLockedByStatus = useMemo(() => {
    if (!task?.status) return false;
    return task.status === 'pending_approval' || task.status === 'completed';
  }, [task?.status]);

  const canEditApprovalWorkflow = canEditTaskOwnership && !approvalWorkflowLockedByStatus;

  const approvalLockHint = useMemo(() => {
    if (!canEditTaskOwnership) {
      return 'Only the task owner or an admin can change the approval workflow.';
    }
    if (approvalWorkflowLockedByStatus) {
      return 'Approval workflow is locked after the task is submitted for approval or completed.';
    }
    return undefined;
  }, [canEditTaskOwnership, approvalWorkflowLockedByStatus]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Build recurrence rule
      const buildRecurrenceRule = () => {
        if (recurrence.type === 'none') return null;
        const rule: any = {
          interval: recurrence.interval,
          ends: recurrence.ends,
        };
        if (recurrence.type === 'weekly' && recurrence.weekdays.length > 0) {
          rule.weekdays = recurrence.weekdays;
        }
        if (recurrence.type === 'monthly') {
          rule.monthlyDay = recurrence.monthlyDay;
        }
        if (recurrence.ends === 'on_date' && recurrence.endDate) {
          rule.endDate = format(recurrence.endDate, 'yyyy-MM-dd');
        }
        if (recurrence.ends === 'after') {
          rule.occurrences = recurrence.occurrences;
        }
        if (recurrence.durationDays && recurrence.durationDays > 0) {
          rule.durationDays = recurrence.durationDays;
        }
        return JSON.stringify(rule);
      };

      // Build reminder rule
      const buildReminderRule = () => {
        if (reminder.type === 'none') return null;
        const rule: any = {
          interval: reminder.frequency,
        };
        if (reminder.type === 'weekly' && reminder.weekdays.length > 0) {
          rule.weekdays = reminder.weekdays;
        }
        if (reminder.type === 'monthly') {
          rule.monthlyDay = reminder.monthlyDay;
        }
        return JSON.stringify(rule);
      };

      if (canEditApprovalWorkflow) {
        if (approvalType === 'specific') {
          const valid = manualApprovers.filter((a) => a.approverUserId);
          if (valid.length === 0) {
            alert('Add at least one approver for "Specific approvers", or choose another approval type.');
            setLoading(false);
            return;
          }
        }
        if (approvalType === 'predefined' && !approvalTemplateId) {
          alert('Select an approval template, or choose another approval type.');
          setLoading(false);
          return;
        }
      }

      const payload: any = {
        title: formData.title,
        description: formData.description,
        assigneeId: formData.assigneeId || null,
        departmentId: formData.departmentId || null,
        amount: formData.amount ? parseFloat(formData.amount) : null,
        startDate: formData.startDate && formData.startDate.trim() ? formData.startDate.trim() : null,
        dueDate: formData.dueDate && formData.dueDate.trim() ? formData.dueDate.trim() : null,
        projectId: formData.projectId || null,
        folderId: formData.folderId || null,
        priorityFlag: formData.priorityFlag,
        priorityNotes: formData.priorityNotes || null,
        recurrenceType: recurrence.type,
        recurrenceRule: buildRecurrenceRule(),
        reminderType: reminder.type,
        reminderFrequency: reminder.type !== 'none' ? reminder.frequency : null,
        reminderRule: buildReminderRule(),
        reminderStartDate: reminder.startDate ? format(reminder.startDate, 'yyyy-MM-dd') : null,
        reminderEndDate: reminder.endDate ? format(reminder.endDate, 'yyyy-MM-dd') : null,
      };

      if (canEditApprovalWorkflow) {
        payload.approvalType = approvalType;
        if (approvalType === 'specific') {
          payload.manualApprovers = manualApprovers
            .filter((a) => a.approverUserId)
            .map(({ levelOrder, approverUserId }) => ({ levelOrder, approverUserId }));
        }
        if (approvalType === 'predefined') {
          payload.approvalTemplateId = approvalTemplateId;
        }
      }
      await api.patch(`/tasks/${id}`, payload);

      alert('Task updated successfully!');
      navigate(`/tasks/${id}`);
    } catch (error: any) {
      console.error('Failed to update task:', error);
      alert(error.response?.data?.error || 'Failed to update task');
    } finally {
      setLoading(false);
    }
  };

  const filteredAssignees = useMemo(() => {
    if (!formData.departmentId) return users;
    return users.filter((u) => (u as any).departmentId ? (u as any).departmentId === formData.departmentId : true);
  }, [users, formData.departmentId]);

  if (loadingData) {
    if (!eagleEye) {
      return (
        <Layout>
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
          </div>
        </Layout>
      );
    }
    return (
      <div className="flex h-full items-center justify-center bg-slate-50 dark:bg-slate-900">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-indigo-400 border-t-transparent" />
          <p className="text-sm text-slate-500 dark:text-slate-300">Loading task…</p>
        </div>
      </div>
    );
  }

  if (!task) {
    if (!eagleEye) {
      return (
        <Layout>
          <div className="text-center py-12">
            <p className="text-gray-600">Task not found</p>
          </div>
        </Layout>
      );
    }
    return (
      <div className="flex h-full items-center justify-center bg-slate-50 dark:bg-slate-900">
        <p className="text-sm text-slate-500 dark:text-slate-300">Task not found</p>
      </div>
    );
  }

  // EagleEye UI
  if (eagleEye) {
    const onDepartmentChange = (value: string) => {
      setFormData((prev) => {
        const present = users.find((u) => u.id === prev.assigneeId);
        const departmentMatches = (present as any)?.departmentId === value || value === '';
        return {
          ...prev,
          departmentId: value,
          assigneeId: departmentMatches ? prev.assigneeId : '',
        };
      });
    };

    return (
      <div className="flex h-full flex-col bg-slate-50 dark:bg-slate-900">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
          <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => navigate(-1)}
                className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                disabled={loading}
                aria-label="Go back"
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
                Back
              </button>
              <div className="h-6 w-px bg-slate-200 dark:bg-slate-700" />
              <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Edit Task
              </h1>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate(`/tasks/${id}`)}
                className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition-all duration-150 hover:border-slate-400 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-800"
                disabled={loading}
              >
                Cancel
              </button>
              <button
                form="task-edit-form"
                type="submit"
                className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2 text-sm font-semibold text-white shadow-md transition-all duration-150 hover:shadow-lg hover:from-indigo-700 hover:to-violet-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                disabled={loading}
              >
                {loading ? (
                  <>
                    <svg className="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Saving…
                  </>
                ) : (
                  'Save Changes'
                )}
              </button>
            </div>
          </div>
        </header>

        <form
          id="task-edit-form"
          onSubmit={handleSubmit}
          className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 overflow-y-auto px-4 py-6 sm:px-6 lg:flex-row"
        >
          <div className="flex min-w-0 flex-1 flex-col gap-6 pb-24 lg:pb-0">
            <SectionCard title="Task Details" subtitle="Update the core information for this task.">
              <div className="space-y-5">
                <div>
                  <label htmlFor="title" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Title <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    id="title"
                    name="title"
                    value={formData.title}
                    onChange={handleChange}
                    required
                    maxLength={200}
                    aria-required="true"
                    aria-describedby="title-help"
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm transition-all duration-150 placeholder:text-slate-400 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-cyan-500"
                    placeholder="e.g., Review vendor invoice #453"
                  />
                  <p id="title-help" className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                    Give your task a clear, short identity.
                  </p>
                </div>

                <div>
                  <label htmlFor="description" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Description
                  </label>
                  <textarea
                    id="description"
                    name="description"
                    value={formData.description}
                    onChange={handleChange}
                    rows={5}
                    aria-describedby="description-help"
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm transition-all duration-150 placeholder:text-slate-400 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-cyan-500"
                    placeholder="Share context, goals, and expectations..."
                  />
                  <p id="description-help" className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                    Share context, goals, and expectations. Markdown supported (<strong>bold</strong>, <em>italic</em>, bullet lists).
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="assigneeId" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                      Assign To
                    </label>
                    <select
                      id="assigneeId"
                      name="assigneeId"
                      value={formData.assigneeId}
                      onChange={handleChange}
                      className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm transition-all duration-150 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-cyan-500"
                    >
                      <option value="">Select teammate…</option>
                      {filteredAssignees.map((candidate) => (
                        <option key={candidate.id} value={candidate.id}>
                          {candidate.name} · {candidate.email}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="departmentId" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                      Department
                    </label>
                    <select
                      id="departmentId"
                      name="departmentId"
                      value={formData.departmentId}
                      onChange={(e) => onDepartmentChange(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm transition-all duration-150 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-cyan-500"
                    >
                      <option value="">Select department…</option>
                      {departments.map((department) => (
                        <option key={department.id} value={department.id}>
                          {department.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="projectId" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                      Project
                    </label>
                    <select
                      id="projectId"
                      name="projectId"
                      value={formData.projectId}
                      onChange={handleChange}
                      className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm transition-all duration-150 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-cyan-500"
                    >
                      <option value="">Select project…</option>
                      {projects.filter(p => !p.isArchived).map((project) => (
                        <option key={project.id} value={project.id}>
                          {project.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="folderId" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                      Folder
                    </label>
                    <select
                      id="folderId"
                      name="folderId"
                      value={formData.folderId}
                      onChange={handleChange}
                      disabled={!formData.projectId}
                      className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm transition-all duration-150 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-cyan-500 dark:disabled:bg-slate-800 dark:disabled:text-slate-600"
                    >
                      <option value="">
                        {formData.projectId ? 'Select folder…' : 'Select a project first'}
                      </option>
                      {folders.filter(f => f.projectId === formData.projectId).map((folder) => (
                        <option key={folder.id} value={folder.id}>
                          {folder.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Date Range */}
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Date Range
                  </label>
                  <div className="mt-1.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="startDate" className="sr-only">Start Date</label>
                      <ModernCalendar
                        id="startDate"
                        name="startDate"
                        value={parseDateValue(formData.startDate)}
                        onChange={(date) => handleDateFieldChange('startDate', date)}
                        placeholder="Start date"
                        excludeWeekends={true}
                        excludeHolidays={true}
                      />
                    </div>
                    <div>
                      <label htmlFor="dueDate" className="sr-only">Due Date</label>
                      <ModernCalendar
                        id="dueDate"
                        name="dueDate"
                        value={parseDateValue(formData.dueDate)}
                        onChange={(date) => {
                          // Check if user is creator
                          if (task?.creatorId && task.creatorId !== user?.id) {
                            alert('Only the task creator can change the due date. Please use "Request to change due date" option.');
                            return;
                          }
                          handleDateFieldChange('dueDate', date);
                        }}
                        disabled={task?.creatorId ? task.creatorId !== user?.id : false}
                        minDate={parseDateValue(formData.startDate) || undefined}
                        placeholder="Due date"
                        excludeWeekends={true}
                        excludeHolidays={true}
                      />
                      {task?.creatorId && task.creatorId !== user?.id && (
                        <p className="mt-1 text-xs text-blue-600 dark:text-blue-400">
                          Only creator can change due date. Use "Request to change due date" option.
                        </p>
                      )}
                    </div>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                    Start date → Due date. Due date must be after start date.
                  </p>
                </div>

                {/* Budget */}
                <div>
                  <label htmlFor="amount" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Budget / Amount <span className="text-slate-400">(optional)</span>
                  </label>
                  <input
                    type="number"
                    id="amount"
                    name="amount"
                    value={formData.amount}
                    onChange={handleChange}
                    min={0}
                    step={0.01}
                    placeholder="0.00"
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm transition-all duration-150 placeholder:text-slate-400 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-cyan-500"
                  />
                  <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                    Budget or cost estimate for this task.
                  </p>
                </div>
              </div>
            </SectionCard>

            <SectionCard title="Priority & Flags" subtitle="Set task priority and status flags">
              <div className="space-y-5">
                <div>
                  <label htmlFor="priorityFlag" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Priority Flag
                  </label>
                  <div className="mt-1.5">
                    <PriorityFlagDropdown
                      value={formData.priorityFlag}
                      onChange={(flag) => setFormData(prev => ({ ...prev, priorityFlag: flag }))}
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="priorityNotes" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Priority Notes <span className="text-slate-400">(optional)</span>
                  </label>
                  <textarea
                    id="priorityNotes"
                    name="priorityNotes"
                    value={formData.priorityNotes}
                    onChange={handleChange}
                    rows={3}
                    placeholder="Add notes about priority or urgency..."
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm transition-all duration-150 placeholder:text-slate-400 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-cyan-500"
                  />
                </div>
              </div>
            </SectionCard>

            <SectionCard title="Recurrence" subtitle="Set up task repetition schedule">
              <div className="space-y-5">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                    Recurrence Type
                  </label>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {(['none', 'daily', 'weekly', 'monthly'] as const).map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setRecurrence(prev => ({ ...prev, type }))}
                        className={`rounded-lg border px-3 py-2 text-sm font-medium capitalize transition focus:outline-none focus:ring-2 focus:ring-indigo-200 ${
                          recurrence.type === type
                            ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-900/30 dark:text-indigo-300'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:bg-indigo-50/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                        }`}
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                </div>

                {recurrence.type !== 'none' && (
                  <>
                    <div className={`grid grid-cols-1 gap-4 ${recurrence.type === 'monthly' ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                          Repeat every
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={1}
                            max={30}
                            value={recurrence.interval}
                            onChange={(e) => setRecurrence(prev => ({ ...prev, interval: Number(e.target.value) || 1 }))}
                            className="w-20 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                          />
                          <span className="text-xs text-slate-600 dark:text-slate-400">
                            {recurrence.type === 'daily' ? 'day(s)' : recurrence.type === 'weekly' ? 'week(s)' : 'month(s)'}
                          </span>
                        </div>
                      </div>

                      <div>
                        <label className={`block text-xs font-medium mb-1.5 ${(recurrence.type === 'weekly' || recurrence.type === 'monthly') ? 'text-slate-700 dark:text-slate-300' : 'text-slate-500 dark:text-slate-400'}`}>
                          Task Completion Duration
                          {(recurrence.type === 'weekly' || recurrence.type === 'monthly') && <span className="text-red-500 ml-1">*</span>}
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={1}
                            max={365}
                            value={recurrence.durationDays || ''}
                            onChange={(e) => setRecurrence(prev => ({ ...prev, durationDays: e.target.value ? Number(e.target.value) : undefined }))}
                            placeholder={recurrence.type === 'daily' ? "Auto (default: 1 day)" : "Required"}
                            className={`w-24 rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 ${
                              (recurrence.type === 'weekly' || recurrence.type === 'monthly') && !recurrence.durationDays
                                ? 'border-red-300 bg-red-50 dark:border-red-700 dark:bg-red-900/20'
                                : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-900 focus:border-indigo-500'
                            } text-slate-900 dark:text-slate-100`}
                          />
                          <span className="text-xs text-slate-600 dark:text-slate-400">day(s)</span>
                        </div>
                      </div>

                      {recurrence.type === 'monthly' && (
                        <div>
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                            Day of month
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={31}
                            value={recurrence.monthlyDay}
                            onChange={(e) => setRecurrence(prev => ({ ...prev, monthlyDay: Math.min(Math.max(Number(e.target.value) || 1, 1), 31) }))}
                            className="w-24 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                          />
                        </div>
                      )}
                    </div>

                    {recurrence.type === 'weekly' && (
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                          On weekdays
                        </label>
                        <p className="mb-2 text-xs text-slate-500 dark:text-slate-400">
                          One day = once per week. Multiple days = one instance on each selected day every week.
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {WEEKDAYS.map((day) => {
                            const active = recurrence.weekdays.includes(day.value);
                            return (
                              <button
                                key={day.value}
                                type="button"
                                onClick={() => {
                                  const weekdays = recurrence.weekdays.includes(day.value)
                                    ? recurrence.weekdays.filter(d => d !== day.value)
                                    : [...recurrence.weekdays, day.value];
                                  setRecurrence(prev => ({ ...prev, weekdays }));
                                }}
                                className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                                  active
                                    ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-900/30 dark:text-indigo-300'
                                    : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                                }`}
                              >
                                {day.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                        Recurrence ends
                      </label>
                      <div className="grid grid-cols-3 gap-2">
                        {(['never', 'on_date', 'after'] as const).map((endType) => (
                          <button
                            key={endType}
                            type="button"
                            onClick={() => setRecurrence(prev => ({ ...prev, ends: endType }))}
                            className={`rounded-lg border px-3 py-2 text-xs font-medium capitalize transition ${
                              recurrence.ends === endType
                                ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-900/30 dark:text-indigo-300'
                                : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                            }`}
                          >
                            {endType === 'on_date' ? 'On date' : endType === 'after' ? 'After' : 'Never'}
                          </button>
                        ))}
                      </div>
                      {recurrence.ends === 'on_date' && (
                        <div className="mt-3">
                          <ModernCalendar
                            value={recurrence.endDate}
                            onChange={(date) => setRecurrence(prev => ({ ...prev, endDate: date }))}
                            placeholder="Select end date"
                            minDate={parseDateValue(formData.startDate) || undefined}
                          />
                        </div>
                      )}
                      {recurrence.ends === 'after' && (
                        <div className="mt-3">
                          <input
                            type="number"
                            min={1}
                            max={100}
                            value={recurrence.occurrences}
                            onChange={(e) => setRecurrence(prev => ({ ...prev, occurrences: Math.max(1, Number(e.target.value) || 1) }))}
                            className="w-24 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                          />
                          <span className="ml-2 text-xs text-slate-600 dark:text-slate-400">occurrences</span>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            </SectionCard>

            <SectionCard title="Reminders" subtitle="Set up reminder notifications">
              <div className="space-y-5">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                    Reminder Type
                  </label>
                  <select
                    value={reminder.type}
                    onChange={(e) => {
                      const type = e.target.value as 'none' | 'daily' | 'weekly' | 'monthly';
                      setReminder(prev => ({
                        ...prev,
                        type,
                        weekdays: type === 'weekly' ? prev.weekdays : [],
                        monthlyDay: type === 'monthly' ? prev.monthlyDay : 1,
                      }));
                    }}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm transition-all duration-150 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-cyan-500"
                  >
                    <option value="none">No reminders</option>
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                  </select>
                </div>

                {reminder.type !== 'none' && (
                  <>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                          Every
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={1}
                            max={30}
                            value={reminder.frequency}
                            onChange={(e) => setReminder(prev => ({ ...prev, frequency: Math.max(1, Number(e.target.value) || 1) }))}
                            className="w-20 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                          />
                          <span className="text-xs text-slate-600 dark:text-slate-400">
                            {reminder.type === 'daily' ? 'day(s)' : reminder.type === 'weekly' ? 'week(s)' : 'month(s)'}
                          </span>
                        </div>
                      </div>

                      {reminder.type === 'monthly' && (
                        <div>
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                            Day of month
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={31}
                            value={reminder.monthlyDay}
                            onChange={(e) => setReminder(prev => ({ ...prev, monthlyDay: Math.min(Math.max(Number(e.target.value) || 1, 1), 31) }))}
                            className="w-24 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                          />
                        </div>
                      )}
                    </div>

                    {reminder.type === 'weekly' && (
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                          On weekdays
                        </label>
                        <div className="flex flex-wrap gap-2">
                          {WEEKDAYS.map((day) => {
                            const active = reminder.weekdays.includes(day.value);
                            return (
                              <button
                                key={day.value}
                                type="button"
                                onClick={() => {
                                  const weekdays = reminder.weekdays.includes(day.value)
                                    ? reminder.weekdays.filter(d => d !== day.value)
                                    : [...reminder.weekdays, day.value];
                                  setReminder(prev => ({ ...prev, weekdays }));
                                }}
                                className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                                  active
                                    ? 'border-amber-500 bg-amber-50 text-amber-700 dark:border-amber-400 dark:bg-amber-900/30 dark:text-amber-300'
                                    : 'border-slate-200 bg-white text-slate-600 hover:border-amber-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                                }`}
                              >
                                {day.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                          Start Date
                        </label>
                        <ModernCalendar
                          value={reminder.startDate}
                          onChange={(date) => setReminder(prev => ({ ...prev, startDate: date }))}
                          placeholder="Start date"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                          End Date
                        </label>
                        <ModernCalendar
                          value={reminder.endDate}
                          onChange={(date) => setReminder(prev => ({ ...prev, endDate: date }))}
                          minDate={reminder.startDate || undefined}
                          placeholder="End date"
                        />
                      </div>
                    </div>
                  </>
                )}
              </div>
            </SectionCard>

            <SectionCard
              title="Approval workflow"
              subtitle={
                canEditApprovalWorkflow
                  ? 'Adjust how this task is approved before it is submitted for approval.'
                  : 'Current approval settings for this task.'
              }
            >
              <TaskApprovalWorkflowEdit
                locked={!canEditApprovalWorkflow}
                lockHint={approvalLockHint}
                users={users}
                approvalTemplates={approvalTemplates}
                approvalType={approvalType}
                approvalTemplateId={approvalTemplateId}
                manualApprovers={manualApprovers}
                onApprovalTypeChange={setApprovalType}
                onApprovalTemplateIdChange={setApprovalTemplateId}
                onManualApproversChange={setManualApprovers}
              />
            </SectionCard>
          </div>

          <aside className="flex w-full flex-shrink-0 flex-col gap-6 lg:w-80">
            <SectionCard title="Summary">
              <ul className="space-y-3 text-sm text-slate-600 dark:text-slate-300">
                <li className="flex items-center justify-between">
                  <span>Assignee</span>
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    {users.find((u) => u.id === formData.assigneeId)?.name || '—'}
                  </span>
                </li>
                <li className="flex items-center justify-between">
                  <span>Department</span>
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    {departments.find((d) => d.id === formData.departmentId)?.name || '—'}
                  </span>
                </li>
                <li className="flex items-center justify-between">
                  <span>Project</span>
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    {projects.find((p) => p.id === formData.projectId)?.name || '—'}
                  </span>
                </li>
                <li className="flex items-center justify-between">
                  <span>Folder</span>
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    {folders.find((f) => f.id === formData.folderId)?.name || '—'}
                  </span>
                </li>
                <li className="flex items-center justify-between">
                  <span>Start → Due</span>
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    {formData.startDate || '—'} → {formData.dueDate || '—'}
                  </span>
                </li>
                <li className="flex items-center justify-between">
                  <span>Amount</span>
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    {formData.amount || '—'}
                  </span>
                </li>
              </ul>
            </SectionCard>
          </aside>
        </form>
      </div>
    );
  }

  // Legacy UI (fallback)
  return (
    <Layout>
      <div className="max-w-4xl mx-auto">
        <div className="bg-white shadow rounded-lg">
          <div className="px-6 py-4 border-b border-gray-200">
            <h1 className="text-2xl font-bold text-gray-900">Edit Task</h1>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-6">
            {/* Title */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Task Title *
              </label>
              <input
                type="text"
                name="title"
                required
                value={formData.title}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500"
                placeholder="Enter task title"
              />
            </div>

            {/* Description */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Description
              </label>
              <textarea
                name="description"
                value={formData.description}
                onChange={handleChange}
                rows={4}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500"
                placeholder="Enter task description"
              />
            </div>

            {/* Start Date and Due Date */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Start Date
                </label>
                <ModernCalendar
                  value={parseDateValue(formData.startDate)}
                  onChange={(date) => handleDateFieldChange('startDate', date)}
                  placeholder="Start date"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Due Date
                </label>
                <ModernCalendar
                  value={parseDateValue(formData.dueDate)}
                  onChange={(date) => {
                    // Check if user is creator
                    if (task?.creatorId && task.creatorId !== user?.id) {
                      alert('Only the task creator can change the due date. Please use "Request to change due date" option.');
                      return;
                    }
                    handleDateFieldChange('dueDate', date);
                  }}
                  disabled={task?.creatorId ? task.creatorId !== user?.id : false}
                  placeholder="Due date"
                  minDate={parseDateValue(formData.startDate) || undefined}
                />
                {task?.creatorId && task.creatorId !== user?.id && (
                  <p className="mt-1 text-xs text-blue-600 dark:text-blue-400">
                    Only creator can change due date. Use "Request to change due date" option.
                  </p>
                )}
              </div>
            </div>

            {/* Assignee and Department */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Assign To
                </label>
                <select
                  name="assigneeId"
                  value={formData.assigneeId}
                  onChange={handleChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500"
                >
                  <option value="">Select user...</option>
                  {users.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.name} ({user.email})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Department
                </label>
                <select
                  name="departmentId"
                  value={formData.departmentId}
                  onChange={handleChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500"
                >
                  <option value="">Select department...</option>
                  {departments.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {dept.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Project and Folder */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Project
                </label>
                <select
                  name="projectId"
                  value={formData.projectId}
                  onChange={handleChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500"
                >
                  <option value="">Select project...</option>
                  {projects.filter(p => !p.isArchived).map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Folder
                </label>
                <select
                  name="folderId"
                  value={formData.folderId}
                  onChange={handleChange}
                  disabled={!formData.projectId}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed"
                >
                  <option value="">
                    {formData.projectId ? 'Select folder...' : 'Select a project first'}
                  </option>
                  {folders.filter(f => f.projectId === formData.projectId).map((folder) => (
                    <option key={folder.id} value={folder.id}>
                      {folder.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Amount */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Amount (if applicable)
              </label>
              <input
                type="number"
                name="amount"
                value={formData.amount}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500"
                placeholder="0.00"
                step="0.01"
              />
            </div>

            <div className="border-t border-gray-200 pt-6">
              <h3 className="text-sm font-medium text-gray-900 mb-3">Approval workflow</h3>
              <TaskApprovalWorkflowEdit
                locked={!canEditApprovalWorkflow}
                lockHint={approvalLockHint}
                users={users}
                approvalTemplates={approvalTemplates}
                approvalType={approvalType}
                approvalTemplateId={approvalTemplateId}
                manualApprovers={manualApprovers}
                onApprovalTypeChange={setApprovalType}
                onApprovalTemplateIdChange={setApprovalTemplateId}
                onManualApproversChange={setManualApprovers}
              />
            </div>

            {/* Buttons */}
            <div className="flex justify-end space-x-4 pt-4">
              <button
                type="button"
                onClick={() => navigate(`/tasks/${id}`)}
                className="px-6 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-6 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? 'Updating...' : 'Update Task'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </Layout>
  );
};

export default TaskEdit;

