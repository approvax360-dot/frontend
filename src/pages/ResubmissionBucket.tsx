import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { format } from 'date-fns';
import ListSortControl from '../components/lists/ListSortControl';
import { useListSort } from '../hooks/useListSort';
import { sortByTime, timeOf } from '../utils/listSort';

interface TaskUser {
  id: string;
  name: string;
  email: string;
}

interface Task {
  id: string;
  title: string;
  description?: string;
  status: string;
  rejectionReason?: string | null;
  requiresResubmission: boolean;
  createdAt: string;
  updatedAt: string;
  dueDate?: string | null;
  creator: TaskUser;
  assignee?: TaskUser | null;
  department?: { id: string; name: string } | null;
}

const ResubmissionBucket = () => {
  const navigate = useNavigate();
  const [tasks, setTasks] = useState<Task[]>([]);
  const { order: resubmitOrder } = useListSort('resubmission');
  const sortedTasks = useMemo(
    () => sortByTime(tasks, resubmitOrder, (task) => timeOf(task.updatedAt, task.createdAt)),
    [tasks, resubmitOrder],
  );
  const [loading, setLoading] = useState(true);
  const [showResubmitConfirm, setShowResubmitConfirm] = useState(false);
  const [taskToResubmit, setTaskToResubmit] = useState<string | null>(null);
  const [resubmitBusy, setResubmitBusy] = useState(false);

  useEffect(() => {
    fetchTasks();
  }, []);

  const fetchTasks = async () => {
    try {
      const response = await api.get('/tasks/resubmission');
      setTasks(response.data);
    } catch (error) {
      console.error('Failed to fetch resubmission tasks:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleResubmit = async (taskId: string) => {
    setTaskToResubmit(taskId);
    setShowResubmitConfirm(true);
  };

  const handleConfirmResubmit = async () => {
    if (!taskToResubmit) return;
    
    setResubmitBusy(true);
    try {
      await api.post(`/tasks/${taskToResubmit}/resubmit`);
      alert('Task resubmitted successfully');
      fetchTasks();
      setShowResubmitConfirm(false);
      setTaskToResubmit(null);
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to resubmit task');
    } finally {
      setResubmitBusy(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const badges: Record<string, string> = {
      open: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
      in_progress: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
      pending_approval: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300',
      completed: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
      rejected: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300', // Red for rejected
      changes_requested: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300', // Blue for changes requested
      overdue: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300', // Orange for overdue
    };
    
    const statusLabel = status === 'changes_requested' 
      ? 'CHANGES REQUESTED' 
      : status.replace(/_/g, ' ').toUpperCase();
      
    return (
      <span className={`inline-flex rounded-md px-2 py-1 text-xs font-medium ${badges[status] || 'bg-slate-100 text-slate-700 dark:bg-slate-800/60 dark:text-slate-300'}`}>
        {statusLabel}
      </span>
    );
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center bg-slate-50 dark:bg-slate-900">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-indigo-400 border-t-transparent" />
          <p className="text-sm text-slate-500 dark:text-slate-300">Loading resubmission tasks…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-slate-50 dark:bg-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-4 py-4 sm:px-6">
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-400 dark:text-slate-500">
              Tasks
            </p>
            <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
              Resubmission Bucket
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Tasks that require re-completion and resubmission
            </p>
            <div className="mt-2">
              <ListSortControl tabId="resubmission" />
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 overflow-y-auto px-4 py-6 sm:px-6">
        {sortedTasks.length > 0 ? (
          <div className="space-y-4">
            {sortedTasks.map((task) => (
              <div
                key={task.id}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md dark:border-slate-700 dark:bg-slate-800"
              >
                <div className="px-4 py-4 sm:px-6">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex-1 min-w-0">
                      {/* Task Title */}
                      <button
                        onClick={() => navigate(`/tasks/${task.id}`)}
                        className="text-left text-lg font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
                      >
                        {task.title}
                      </button>

                      {/* Status Badge */}
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        {getStatusBadge(task.status)}
                        <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                          Requires Resubmission
                        </span>
                      </div>

                      {/* Rejection Reason / Changes Requested */}
                      {task.rejectionReason && (
                        <div className={`mt-3 rounded-lg border p-3 ${
                          task.status === 'changes_requested'
                            ? 'border-blue-200 bg-blue-50 dark:border-blue-800 dark:bg-blue-900/20' // Blue for changes requested
                            : 'border-rose-200 bg-rose-50 dark:border-rose-800 dark:bg-rose-900/20' // Red for rejected
                        }`}>
                          <div className="flex items-start gap-2">
                            {task.status === 'changes_requested' ? (
                              // Blue info icon for changes requested
                              <svg
                                className="h-5 w-5 flex-shrink-0 text-blue-600 dark:text-blue-400"
                                fill="none"
                                viewBox="0 0 24 24"
                                stroke="currentColor"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                  d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                                />
                              </svg>
                            ) : (
                              // Red warning icon for rejected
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
                            )}
                            <div className="flex-1">
                              <p className={`text-sm font-medium ${
                                task.status === 'changes_requested'
                                  ? 'text-blue-900 dark:text-blue-300' // Blue text for changes requested
                                  : 'text-rose-900 dark:text-rose-300' // Red text for rejected
                              }`}>
                                {task.status === 'changes_requested' ? 'CHANGES REQUESTED:' : 'Rejection Reason:'}
                              </p>
                              <p className={`mt-1 text-sm ${
                                task.status === 'changes_requested'
                                  ? 'text-blue-700 dark:text-blue-400' // Blue text for changes requested
                                  : 'text-rose-700 dark:text-rose-400' // Red text for rejected
                              }`}>
                                {task.rejectionReason}
                              </p>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Task Details */}
                      <div className="mt-3 space-y-1.5 text-sm">
                        <div className="flex items-center text-slate-600 dark:text-slate-300">
                          <svg
                            className="mr-2 h-4 w-4 flex-shrink-0 text-slate-400"
                            fill="currentColor"
                            viewBox="0 0 20 20"
                          >
                            <path
                              fillRule="evenodd"
                              d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z"
                              clipRule="evenodd"
                            />
                          </svg>
                          Created by <strong className="ml-1">{task.creator.name}</strong>
                          {task.createdAt && (
                            <span className="ml-2 text-slate-400">
                              • {format(new Date(task.createdAt), 'MMM d, yyyy')}
                            </span>
                          )}
                        </div>

                        {task.department && (
                          <div className="flex items-center text-slate-600 dark:text-slate-300">
                            <svg
                              className="mr-2 h-4 w-4 flex-shrink-0 text-slate-400"
                              fill="currentColor"
                              viewBox="0 0 20 20"
                            >
                              <path
                                fillRule="evenodd"
                                d="M4 4a2 2 0 012-2h8a2 2 0 012 2v12a1 1 0 110 2h-3a1 1 0 01-1-1v-2a1 1 0 00-1-1H9a1 1 0 00-1 1v2a1 1 0 01-1 1H4a1 1 0 110-2V4zm3 1h2v2H7V5zm2 4H7v2h2V9zm2-4h2v2h-2V5zm2 4h-2v2h2V9z"
                                clipRule="evenodd"
                              />
                            </svg>
                            {task.department.name}
                          </div>
                        )}

                        {task.description && (
                          <p className="mt-2 line-clamp-2 text-slate-600 dark:text-slate-400">
                            {task.description}
                          </p>
                        )}

                        {task.updatedAt && (
                          <div className="mt-1 text-xs text-slate-400">
                            Last updated: {format(new Date(task.updatedAt), 'MMM d, yyyy HH:mm')}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex flex-row gap-2 sm:flex-col sm:flex-shrink-0">
                      <button
                        onClick={() => handleResubmit(task.id)}
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 sm:flex-initial"
                      >
                        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                          />
                        </svg>
                        Resubmit
                      </button>
                      <button
                        onClick={() => navigate(`/tasks/${task.id}`)}
                        className="flex flex-1 items-center justify-center rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-medium text-indigo-700 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-100 dark:border-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300 sm:flex-initial"
                      >
                        View Details
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm dark:border-slate-700 dark:bg-slate-800">
            <svg
              className="mx-auto h-12 w-12 text-slate-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
              />
            </svg>
            <h3 className="mt-2 text-sm font-medium text-slate-900 dark:text-slate-100">
              No resubmission tasks
            </h3>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              You don't have any tasks requiring resubmission at the moment.
            </p>
          </div>
        )}
      </main>

      {/* Resubmission Confirmation Modal */}
      {showResubmitConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-800">
            <div className="flex items-start gap-4">
              <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-indigo-100 dark:bg-indigo-900/40">
                <svg className="h-5 w-5 text-indigo-600 dark:text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                </svg>
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  Resubmit Task
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                  Are you sure you want to resubmit this task? The task will be set to{' '}
                  <span className="font-medium text-slate-900 dark:text-slate-100">In Progress</span>
                  {taskToResubmit && tasks.find(t => t.id === taskToResubmit)?.dueDate && 
                   new Date(tasks.find(t => t.id === taskToResubmit)!.dueDate!) < new Date() && (
                    <span className="font-medium text-orange-600 dark:text-orange-400"> (or Overdue if due date has passed)</span>
                  )}
                  {' '}and you'll need to complete it again before it goes back for approval.
                </p>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => {
                  setShowResubmitConfirm(false);
                  setTaskToResubmit(null);
                }}
                disabled={resubmitBusy}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-500 focus:ring-offset-2 disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmResubmit}
                disabled={resubmitBusy}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-60"
              >
                {resubmitBusy ? (
                  <>
                    <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Resubmitting...
                  </>
                ) : (
                  'Resubmit'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ResubmissionBucket;

