import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';

interface ReminderTask {
  id: string;
  title: string;
  status: string;
  assigneeId?: string | null;
  assignee?: { id: string; name: string; email: string } | null;
  creator?: { id: string; name: string; email: string } | null;
  department?: { id: string; name: string } | null;
  reminderType?: string | null;
  reminderCount?: number | null;
  lastReminderSentAt?: string | null;
  reminderAcknowledgedAt?: string | null;
}

const RemindersPage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [tasks, setTasks] = useState<ReminderTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [ackBusyTaskId, setAckBusyTaskId] = useState<string | null>(null);
  const [showMyRemindersOnly, setShowMyRemindersOnly] = useState(true);

  const fetchReminders = async (onlyMine: boolean) => {
    try {
      setLoading(true);
      const params: Record<string, string | number> = {
        showPendingRemindersOnly: 'true',
        page: 1,
        pageSize: 100,
      };
      if (onlyMine && user?.id) {
        params.assigneeId = user.id;
      }
      const response = await api.get('/tasks', {
        params,
      });
      setTasks(response.data?.tasks || []);
    } catch (error) {
      console.error('Failed to fetch reminders:', error);
      setTasks([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReminders(showMyRemindersOnly);
  }, [showMyRemindersOnly, user?.id]);

  const onAcknowledge = async (taskId: string) => {
    if (ackBusyTaskId) return;
    setAckBusyTaskId(taskId);
    try {
      await api.post(`/tasks/${taskId}/acknowledge-reminder`);
      await fetchReminders(showMyRemindersOnly);
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to acknowledge reminder');
    } finally {
      setAckBusyTaskId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center bg-slate-50 dark:bg-slate-900">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" />
          <p className="text-sm text-slate-500 dark:text-slate-300">Loading reminders...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-slate-50 dark:bg-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-2 px-4 py-4 sm:px-6">
          <p className="text-xs uppercase tracking-wide text-slate-400 dark:text-slate-500">Tasks</p>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Reminder Inbox</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Pending reminders that need acknowledgment.
          </p>
          <div className="mt-1 flex items-center gap-2">
            <button
              onClick={() => setShowMyRemindersOnly((prev) => !prev)}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                showMyRemindersOnly ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-600'
              }`}
              aria-label="Toggle my reminders only"
              title="Show only reminders assigned to me"
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  showMyRemindersOnly ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
            <span className="text-sm text-slate-600 dark:text-slate-300">My reminders only</span>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 overflow-y-auto px-4 py-6 sm:px-6">
        {tasks.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm dark:border-slate-700 dark:bg-slate-800">
            <h3 className="text-sm font-medium text-slate-900 dark:text-slate-100">No pending reminders</h3>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              You are all caught up. New reminders will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {tasks.map((task) => {
              const lastSent = task.lastReminderSentAt ? new Date(task.lastReminderSentAt) : null;
              const canAcknowledge = !!(user?.id && task.assignee?.id === user.id);
              return (
                <div
                  key={task.id}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-4 shadow-sm dark:border-slate-700 dark:bg-slate-800"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <button
                        onClick={() => navigate(`/tasks/${task.id}`)}
                        className="truncate text-left text-base font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
                      >
                        {task.title}
                      </button>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
                          Reminder pending
                        </span>
                        <span>{task.department?.name || 'No Department'}</span>
                        <span>•</span>
                        <span>Assignee: {task.assignee?.name || 'Unassigned'}</span>
                        {typeof task.reminderCount === 'number' && (
                          <>
                            <span>•</span>
                            <span>{task.reminderCount} sent</span>
                          </>
                        )}
                        {lastSent && (
                          <>
                            <span>•</span>
                            <span>{formatDistanceToNow(lastSent, { addSuffix: true })}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => navigate(`/tasks/${task.id}`)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                      >
                        View
                      </button>
                      <button
                        onClick={() => onAcknowledge(task.id)}
                        disabled={!canAcknowledge || ackBusyTaskId === task.id}
                        title={!canAcknowledge ? 'Only assignee can acknowledge' : 'Acknowledge reminder'}
                        className="rounded-lg bg-amber-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {ackBusyTaskId === task.id ? 'Acknowledging...' : 'Acknowledge'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
};

export default RemindersPage;

