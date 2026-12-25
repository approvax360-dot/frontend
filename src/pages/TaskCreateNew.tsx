import { useCallback, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../services/api';
import {
  TaskForm,
  type TaskFormSnapshot,
} from '../components/tasks/TaskForm';
import DetailStickyHeader from '../components/detail/DetailStickyHeader';
import AuthorLayout from '../components/detail/AuthorLayout';
import { detailPage } from '../components/detail/styles';
import TaskFormSidebar from '../components/tasks/TaskFormSidebar';
import { buildTaskProgressItems } from '../components/tasks/taskFormProgress';
import { useAutosave } from '../hooks/useAutosave';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';
import { useProjectStore } from '../stores/projectStore';

const DRAFT_KEY = 'task:create:draft';

const TaskCreateNew = () => {
  const navigate = useNavigate();
  const { getProjectById } = useProjectStore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [snapshot, setSnapshot] = useState<TaskFormSnapshot | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const sectionRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const { safeNavigate } = useUnsavedChangesGuard({ when: dirty && !isSubmitting });

  const scrollToSection = useCallback((key: string) => {
    sectionRefs.current[key]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const progressItems = useMemo(
    () => buildTaskProgressItems(snapshot, scrollToSection),
    [snapshot, scrollToSection],
  );

  const autosavePayload = useMemo(() => {
    if (!snapshot) return null;
    return {
      formData: {
        ...snapshot.formData,
        startDate: snapshot.formData.startDate?.toISOString() ?? null,
        dueDate: snapshot.formData.dueDate?.toISOString() ?? null,
      },
      title: snapshot.formData.title,
    };
  }, [snapshot]);

  useAutosave({
    storageKey: DRAFT_KEY,
    value: autosavePayload,
    enabled: Boolean(autosavePayload?.title?.trim()),
    debounceMs: 1500,
    onStatusChange: (status, at) => {
      setSaveStatus(status);
      setSavedAt(at);
    },
  });

  const handleSubmit = async (
    payload: any,
    files: File[],
    initialComment: string,
    checklistItems: Array<{ title: string; assigneeId: string }>,
  ) => {
    setIsSubmitting(true);
    try {
      const response = await api.post('/tasks', payload);
      const taskId: string = response.data.id;

      if (checklistItems.length > 0) {
        for (const item of checklistItems) {
          try {
            await api.post(`/tasks/${taskId}/checklist`, {
              title: item.title,
              assigneeId: item.assigneeId || null,
            });
          } catch (checklistError) {
            console.error(`Failed to create checklist item "${item.title}":`, checklistError);
          }
        }
      }

      const failedUploads: string[] = [];
      for (const file of files) {
        const upload = () => {
          const attachmentData = new FormData();
          attachmentData.append('file', file, file.name);
          return api.post(`/tasks/${taskId}/attachments`, attachmentData, {
            headers: { 'Content-Type': 'multipart/form-data' },
            timeout: 120_000,
          });
        };
        try {
          await upload().catch((firstError: any) => {
            const status = firstError?.response?.status;
            // Only network errors / server hiccups are retried; 4xx (too large, no access) won't change.
            if (status && status < 500) throw firstError;
            return upload();
          });
        } catch (uploadError: any) {
          console.error(`Failed to upload file ${file.name}:`, uploadError);
          failedUploads.push(
            `${file.name}: ${uploadError?.response?.data?.error || uploadError?.message || 'upload failed'}`,
          );
        }
      }

      if (initialComment.trim()) {
        await api.post(`/tasks/${taskId}/comments`, { content: initialComment.trim() });
      }

      try {
        window.localStorage.removeItem(DRAFT_KEY);
      } catch {
        /* ignore */
      }

      if (failedUploads.length > 0) {
        alert(
          `The task was created, but ${failedUploads.length} attachment(s) did not upload:\n\n${failedUploads.join('\n')}\n\nPlease attach them again on the task page.`,
        );
      }

      navigate(`/tasks/${taskId}`);
    } catch (error: any) {
      console.error('Failed to create task', error);
      alert(error.response?.data?.error || 'Failed to create task. Please try again.');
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
        onClick={() => safeNavigate(-1)}
        className={`${detailPage.btnSecondary} hidden sm:inline-flex`}
        disabled={isSubmitting}
      >
        Cancel
      </button>
      <button
        form="task-create-form"
        type="submit"
        className={detailPage.btnPrimary}
        disabled={isSubmitting}
        onClick={() => setSubmitAttempted(true)}
      >
        {isSubmitting ? 'Creating…' : 'Create Task'}
      </button>
    </>
  );

  const sidebar = (
    <TaskFormSidebar progressItems={progressItems} saveStatus={saveStatus} savedAt={savedAt} />
  );

  return (
    <div className={`min-h-full ${detailPage.bg}`}>
      <DetailStickyHeader
        onBack={() => safeNavigate(-1)}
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
                <span className="truncate" title={breadcrumbProject}>
                  {breadcrumbProject}
                </span>
              </>
            )}
            <span className="shrink-0 text-slate-300 dark:text-slate-600">/</span>
            <span className="truncate font-medium text-slate-800 dark:text-slate-200">Create Task</span>
          </>
        }
        actions={headerActions}
      />

      <AuthorLayout
        mobileSidebar={sidebar}
        main={
          <TaskForm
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

export default TaskCreateNew;
