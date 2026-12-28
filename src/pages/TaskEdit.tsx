import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import {
  TaskForm,
  type TaskFormDraft,
  type TaskFormSnapshot,
} from '../components/tasks/TaskForm';
import DetailStickyHeader from '../components/detail/DetailStickyHeader';
import AuthorLayout from '../components/detail/AuthorLayout';
import { detailPage } from '../components/detail/styles';
import TaskFormSidebar from '../components/tasks/TaskFormSidebar';
import { buildTaskProgressItems } from '../components/tasks/taskFormProgress';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';
import { useProjectStore } from '../stores/projectStore';

type RecurrenceType = 'none' | 'daily' | 'weekly' | 'monthly';
type RecurrenceEnds = 'never' | 'on_date' | 'after';

interface LoadedTask {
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
  priority?: string | null;
  flag?: string | { name?: string } | null;
  priorityNotes?: string;
  recurrenceType?: string;
  recurrenceRule?: string;
  reminderType?: string;
  reminderFrequency?: number;
  reminderRule?: string;
  reminderStartDate?: string;
  reminderEndDate?: string;
  approvers?: Array<{ id?: string; levelOrder: number; approverUserId: string }>;
}

const rowId = () =>
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `row-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

const parseTaskDate = (value?: string | null): Date | null => {
  if (!value) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-').map(Number);
    return new Date(y, m - 1, d, 0, 0, 0, 0);
  }
  if (value.includes('T')) {
    const datePart = value.split('T')[0];
    const [y, m, d] = datePart.split('-').map(Number);
    return new Date(y, m - 1, d, 0, 0, 0, 0);
  }
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

function taskToDraft(task: LoadedTask): TaskFormDraft {
  let recurrence = {
    type: 'none' as RecurrenceType,
    interval: 1,
    weekdays: [] as string[],
    monthlyDay: 1,
    ends: 'never' as RecurrenceEnds,
    endDate: null as string | null,
    occurrences: 10,
    durationDays: undefined as number | undefined,
  };

  if (task.recurrenceType && task.recurrenceType !== 'none' && task.recurrenceRule) {
    try {
      const rule = JSON.parse(task.recurrenceRule);
      recurrence = {
        type: task.recurrenceType as RecurrenceType,
        interval: rule.interval || 1,
        weekdays: rule.weekdays || [],
        monthlyDay: rule.monthlyDay || 1,
        ends: rule.ends || 'never',
        endDate: rule.endDate ?? null,
        occurrences: rule.occurrences || 10,
        durationDays: rule.durationDays,
      };
    } catch {
      /* keep defaults */
    }
  }

  let reminder = {
    type: 'none' as 'none' | 'daily' | 'weekly' | 'monthly',
    frequency: 1,
    weekdays: [] as string[],
    monthlyDay: 1,
    startDate: null as string | null,
    endDate: null as string | null,
  };

  if (task.reminderType && task.reminderType !== 'none') {
    try {
      const rule = task.reminderRule ? JSON.parse(task.reminderRule) : {};
      reminder = {
        type: task.reminderType as 'none' | 'daily' | 'weekly' | 'monthly',
        frequency: task.reminderFrequency || 1,
        weekdays: rule.weekdays || [],
        monthlyDay: rule.monthlyDay || 1,
        startDate: task.reminderStartDate ?? null,
        endDate: task.reminderEndDate ?? null,
      };
    } catch {
      /* keep defaults */
    }
  }

  const approvalType = task.approvalType || '360';
  const manualApprovers =
    approvalType === 'specific'
      ? (task.approvers || []).map((a) => ({
          id: a.id || rowId(),
          approverUserId: a.approverUserId || '',
          levelOrder: typeof a.levelOrder === 'number' ? a.levelOrder : 1,
        }))
      : [];

  return {
    formData: {
      title: task.title || '',
      description: task.description || '',
      assigneeId: task.assigneeId || '',
      departmentId: task.departmentId || '',
      amount: task.amount != null ? String(task.amount) : '',
      startDate: parseTaskDate(task.startDate),
      dueDate: parseTaskDate(task.dueDate),
      approvalType,
      approvalTemplateId: task.approvalTemplateId || '',
      priorityFlag:
        task.priorityFlag ||
        (typeof task.flag === 'string' ? task.flag : task.flag?.name) ||
        task.priority ||
        'NONE',
      priorityNotes: task.priorityNotes || '',
      projectId: task.projectId || '',
      folderId: task.folderId || '',
    },
    recurrence,
    reminder,
    initialComment: '',
    checklistItems: [],
    manualApprovers,
  };
}

const TaskEdit = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { getProjectById } = useProjectStore();

  const [loadingTask, setLoadingTask] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [restoredDraft, setRestoredDraft] = useState<TaskFormDraft | null>(null);
  const [taskMeta, setTaskMeta] = useState<LoadedTask | null>(null);
  const [checklistCount, setChecklistCount] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [snapshot, setSnapshot] = useState<TaskFormSnapshot | null>(null);
  const [dirty, setDirty] = useState(false);
  const sectionRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const { safeNavigate } = useUnsavedChangesGuard({ when: dirty && !isSubmitting });

  useEffect(() => {
    if (!id) return;
    let cancelled = false;

    const load = async () => {
      setLoadingTask(true);
      setLoadError(null);
      try {
        const [taskRes, checklistRes] = await Promise.all([
          api.get(`/tasks/${id}`),
          api.get(`/tasks/${id}/checklist`).catch(() => ({ data: [] })),
        ]);
        if (cancelled) return;
        const task: LoadedTask = taskRes.data;
        setTaskMeta(task);
        setRestoredDraft(taskToDraft(task));
        setChecklistCount((checklistRes.data || []).length);
      } catch {
        if (!cancelled) setLoadError('Failed to load task');
      } finally {
        if (!cancelled) setLoadingTask(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const canEditApprovalWorkflow = useMemo(() => {
    if (!taskMeta || !user) return false;
    const ownerOrAdmin = user.role === 'admin' || taskMeta.creatorId === user.id;
    const locked =
      taskMeta.status === 'pending_approval' || taskMeta.status === 'completed';
    return ownerOrAdmin && !locked;
  }, [taskMeta, user]);

  const approvalLockHint = useMemo(() => {
    if (!taskMeta || !user) return undefined;
    if (user.role !== 'admin' && taskMeta.creatorId !== user.id) {
      return 'Only the task owner or an admin can change the approval workflow.';
    }
    if (taskMeta.status === 'pending_approval' || taskMeta.status === 'completed') {
      return 'Approval workflow is locked after the task is submitted for approval or completed.';
    }
    return undefined;
  }, [taskMeta, user]);

  const scrollToSection = useCallback((key: string) => {
    sectionRefs.current[key]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const progressItems = useMemo(
    () => buildTaskProgressItems(snapshot, scrollToSection),
    [snapshot, scrollToSection],
  );

  const handleSubmit = async (
    payload: Record<string, unknown>,
    _files: File[],
    _initialComment: string,
    _checklistItems: Array<{ title: string; assigneeId: string }>,
  ) => {
    if (!id) return;
    setIsSubmitting(true);
    try {
      await api.patch(`/tasks/${id}`, payload);
      navigate(`/tasks/${id}`);
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: string } } };
      alert(err.response?.data?.error || 'Failed to update task');
    } finally {
      setIsSubmitting(false);
    }
  };

  const breadcrumbProject =
    snapshot?.formData.projectId && getProjectById(snapshot.formData.projectId)?.name;

  const headerActions = (
    <>
      <button
        type="button"
        onClick={() => safeNavigate(`/tasks/${id}`)}
        className={`${detailPage.btnSecondary} hidden sm:inline-flex`}
        disabled={isSubmitting}
      >
        Cancel
      </button>
      <button
        form="task-edit-form"
        type="submit"
        className={detailPage.btnPrimary}
        disabled={isSubmitting || loadingTask}
        onClick={() => setSubmitAttempted(true)}
      >
        {isSubmitting ? 'Saving…' : 'Save Changes'}
      </button>
    </>
  );

  const sidebar = <TaskFormSidebar progressItems={progressItems} />;

  if (loadingTask) {
    return (
      <div className={`min-h-full ${detailPage.bg}`}>
        <DetailStickyHeader
          onBack={() => safeNavigate(-1)}
          breadcrumb={
            <span className="truncate font-medium text-slate-800 dark:text-slate-200">Edit Task</span>
          }
        />
        <AuthorLayout
          main={
            <div className="flex flex-col gap-6 pt-5">
              <div className="h-9 w-2/3 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
              <div className="h-20 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
            </div>
          }
          sidebar={sidebar}
        />
      </div>
    );
  }

  if (loadError || !restoredDraft) {
    return (
      <div className={`flex min-h-full items-center justify-center ${detailPage.bg}`}>
        <p className="text-sm text-slate-500">{loadError || 'Task not found'}</p>
      </div>
    );
  }

  return (
    <div className={`min-h-full ${detailPage.bg}`}>
      <DetailStickyHeader
        onBack={() => safeNavigate(`/tasks/${id}`)}
        breadcrumb={
          <>
            <Link
              to="/workspace"
              className="shrink-0 font-medium transition hover:text-slate-800 dark:hover:text-slate-200"
            >
              Tasks
            </Link>
            {breadcrumbProject && (
              <>
                <span className="shrink-0 text-slate-300 dark:text-slate-600">/</span>
                <Link
                  to={`/tasks/${id}`}
                  className="truncate transition hover:text-slate-800 dark:hover:text-slate-200"
                  title={taskMeta?.title}
                >
                  {taskMeta?.title || 'Task'}
                </Link>
              </>
            )}
            <span className="shrink-0 text-slate-300 dark:text-slate-600">/</span>
            <span className="truncate font-medium text-slate-800 dark:text-slate-200">Edit</span>
          </>
        }
        actions={headerActions}
      />

      <AuthorLayout
        mobileSidebar={sidebar}
        main={
          <TaskForm
            mode="edit"
            formId="task-edit-form"
            taskId={id}
            restoredDraft={restoredDraft}
            approvalWorkflowLocked={!canEditApprovalWorkflow}
            approvalLockHint={approvalLockHint}
            checklistCountOverride={checklistCount}
            onSubmit={handleSubmit}
            isSubmitting={isSubmitting}
            submitAttempted={submitAttempted}
            sectionRefs={sectionRefs}
            onSnapshotChange={setSnapshot}
            onDirtyChange={setDirty}
          />
        }
        sidebar={sidebar}
      />
    </div>
  );
};

export default TaskEdit;
