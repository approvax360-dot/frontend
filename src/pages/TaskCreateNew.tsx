import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { TaskForm } from '../components/tasks/TaskForm';

const TaskCreateNew = () => {
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (
    payload: any, 
    files: File[], 
    initialComment: string,
    checklistItems: Array<{ title: string; assigneeId: string }>
  ) => {
    setIsSubmitting(true);
    try {
      const response = await api.post('/tasks', payload);
      const taskId: string = response.data.id;

      // Create checklist items if any
      if (checklistItems.length > 0) {
        for (const item of checklistItems) {
          try {
            await api.post(`/tasks/${taskId}/checklist`, {
              title: item.title,
              assigneeId: item.assigneeId || null,
            });
          } catch (checklistError) {
            console.error(`Failed to create checklist item "${item.title}":`, checklistError);
            // Continue with other checklist items even if one fails
          }
        }
      }

      if (files.length > 0) {
        for (const file of files) {
          const attachmentData = new FormData();
          attachmentData.append('file', file);
          try {
            await api.post(`/tasks/${taskId}/attachments`, attachmentData, {
              headers: { 'Content-Type': 'multipart/form-data' },
            });
          } catch (uploadError) {
            console.error(`Failed to upload file ${file.name}:`, uploadError);
          }
        }
      }

      if (initialComment.trim()) {
        await api.post(`/tasks/${taskId}/comments`, { content: initialComment.trim() });
      }

      navigate(`/tasks/${taskId}`);
    } catch (error: any) {
      console.error('Failed to create task', error);
        alert(error.response?.data?.error || 'Failed to create task. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-full flex-col bg-slate-50 dark:bg-slate-900">
      <header className="fixed top-[64px] left-0 lg:left-[256px] right-0 z-10 border-b border-slate-200/80 bg-white/95 backdrop-blur-md shadow-sm dark:border-slate-800/80 dark:bg-slate-900/95">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              disabled={isSubmitting}
              aria-label="Go back"
            >
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              Back
            </button>
            <div className="h-6 w-px bg-slate-200 dark:bg-slate-700" />
            <div>
              <p className="text-xs uppercase tracking-wide text-slate-400 dark:text-slate-500">
                Create Task
              </p>
              <h1 className="mt-0.5 text-xl font-semibold text-slate-900 dark:text-slate-100">
                New Work Item
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="inline-flex items-center rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition-all duration-150 hover:bg-slate-50 hover:border-slate-400 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-slate-400 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:border-slate-600"
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button
              form="task-create-form"
              type="submit"
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:bg-indigo-700 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={isSubmitting}
            >
              {isSubmitting && (
                <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
              )}
              {isSubmitting ? 'Creating…' : 'Create Task'}
            </button>
          </div>
        </div>
      </header>
      <TaskForm onSubmit={handleSubmit} isSubmitting={isSubmitting} />
    </div>
  );
};

export default TaskCreateNew;
