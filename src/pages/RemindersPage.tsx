import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import ListSortControl from '../components/lists/ListSortControl';
import { useListSort } from '../hooks/useListSort';
import { sortByTime, timeOf } from '../utils/listSort';

interface ReminderInboxItem {
  id: string;
  taskId: string;
  taskTitle: string;
  taskStatus?: string | null;
  departmentName?: string | null;
  projectName?: string | null;
  dueDate?: string | null;
  sentAt: string;
  reminderNumber: number;
  status: 'pending' | 'acknowledged';
  sentToUser?: { id: string; name: string; email: string } | null;
  acknowledgedAt?: string | null;
  acknowledgedBy?: { id: string; name: string; email: string } | null;
  acknowledgmentComment?: string | null;
  commentId?: string | null;
  taskCreator?: { id: string; name: string; email: string } | null;
}

type StatusTab = 'pending' | 'acknowledged' | 'all';

interface InboxResponse {
  items: ReminderInboxItem[];
  summary?: {
    pendingCount: number;
    acknowledgedCount: number;
  };
}

const RemindersPage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [items, setItems] = useState<ReminderInboxItem[]>([]);
  const { order: reminderOrder } = useListSort('reminders');
  const sortedItems = useMemo(
    () => sortByTime(items, reminderOrder, (item) => timeOf(item.sentAt)),
    [items, reminderOrder],
  );
  const [loading, setLoading] = useState(true);
  const [ackBusyInstanceId, setAckBusyInstanceId] = useState<string | null>(null);
  const [showMyRemindersOnly, setShowMyRemindersOnly] = useState(true);
  const [statusTab, setStatusTab] = useState<StatusTab>('pending');
  const [acknowledgeInstanceId, setAcknowledgeInstanceId] = useState<string | null>(null);
  const [acknowledgeComment, setAcknowledgeComment] = useState('');
  const [summary, setSummary] = useState<{ pendingCount: number; acknowledgedCount: number }>({
    pendingCount: 0,
    acknowledgedCount: 0,
  });

  const fetchReminders = async (onlyMine: boolean, status: StatusTab) => {
    try {
      setLoading(true);
      const params: Record<string, string | number> = {
        status,
        assigneeScope: onlyMine ? 'me' : 'all',
        page: 1,
        pageSize: 100,
      };
      const response = await api.get<InboxResponse>('/reminders/instances', {
        params,
      });
      setItems(response.data?.items || []);
      setSummary({
        pendingCount: response.data?.summary?.pendingCount || 0,
        acknowledgedCount: response.data?.summary?.acknowledgedCount || 0,
      });
    } catch (error) {
      console.error('Failed to fetch reminders:', error);
      setItems([]);
      setSummary({ pendingCount: 0, acknowledgedCount: 0 });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReminders(showMyRemindersOnly, statusTab);
  }, [showMyRemindersOnly, statusTab, user?.id]);

  const openAcknowledgeModal = (instanceId: string) => {
    setAcknowledgeInstanceId(instanceId);
    setAcknowledgeComment('');
  };

  const closeAcknowledgeModal = () => {
    setAcknowledgeInstanceId(null);
    setAcknowledgeComment('');
  };

  const onAcknowledge = async () => {
    if (!acknowledgeInstanceId || ackBusyInstanceId) return;
    const comment = acknowledgeComment.trim();
    if (!comment) {
      alert('Please add a comment for acknowledgment.');
      return;
    }
    setAckBusyInstanceId(acknowledgeInstanceId);
    try {
      await api.post(`/reminders/instances/${acknowledgeInstanceId}/acknowledge`, { comment });
      await fetchReminders(showMyRemindersOnly, statusTab);
      closeAcknowledgeModal();
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to acknowledge reminder');
    } finally {
      setAckBusyInstanceId(null);
    }
  };

  const statusTabs = useMemo(
    () => [
      { id: 'pending' as const, label: 'Pending', count: summary.pendingCount },
      { id: 'acknowledged' as const, label: 'Acknowledged', count: summary.acknowledgedCount },
      { id: 'all' as const, label: 'All', count: summary.pendingCount + summary.acknowledgedCount },
    ],
    [summary]
  );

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
            One row per reminder instance. Acknowledge each instance independently.
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-800">
              {statusTabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setStatusTab(tab.id)}
                  className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
                    statusTab === tab.id
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  {tab.label} ({tab.count})
                </button>
              ))}
            </div>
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
            <ListSortControl tabId="reminders" />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 overflow-y-auto px-4 py-6 sm:px-6">
        {sortedItems.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm dark:border-slate-700 dark:bg-slate-800">
            <h3 className="text-sm font-medium text-slate-900 dark:text-slate-100">No reminder instances found</h3>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Try changing filters. New reminder instances will appear here when sent.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {sortedItems.map((item) => {
              const sentAt = item.sentAt ? new Date(item.sentAt) : null;
              const dueDate = item.dueDate ? new Date(item.dueDate) : null;
              const canAcknowledge = !!(user?.id && item.sentToUser?.id === user.id && item.status === 'pending');
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-4 shadow-sm dark:border-slate-700 dark:bg-slate-800"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <button
                        onClick={() => navigate(`/tasks/${item.taskId}`)}
                        className="truncate text-left text-base font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
                      >
                        {item.taskTitle}
                      </button>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="rounded-full bg-indigo-100 px-2 py-0.5 font-medium text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300">
                          Reminder #{item.reminderNumber}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 font-medium ${
                            item.status === 'pending'
                              ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300'
                              : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                          }`}
                        >
                          {item.status}
                        </span>
                        <span>{item.departmentName || 'No Department'}</span>
                        {item.projectName && (
                          <>
                            <span>•</span>
                            <span>{item.projectName}</span>
                          </>
                        )}
                        <span>•</span>
                        <span>Assignee: {item.sentToUser?.name || 'Unassigned'}</span>
                        {dueDate && (
                          <>
                            <span>•</span>
                            <span>Due {formatDistanceToNow(dueDate, { addSuffix: true })}</span>
                          </>
                        )}
                        {sentAt && (
                          <>
                            <span>•</span>
                            <span>Sent {formatDistanceToNow(sentAt, { addSuffix: true })}</span>
                          </>
                        )}
                        {item.acknowledgedAt && (
                          <>
                            <span>•</span>
                            <span>Ack {formatDistanceToNow(new Date(item.acknowledgedAt), { addSuffix: true })}</span>
                          </>
                        )}
                      </div>
                      {item.acknowledgmentComment && (
                        <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                          Comment: {item.acknowledgmentComment}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => navigate(`/tasks/${item.taskId}`)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                      >
                        View
                      </button>
                      {item.status === 'pending' && (
                        <button
                          onClick={() => openAcknowledgeModal(item.id)}
                          disabled={!canAcknowledge || ackBusyInstanceId === item.id}
                          title={!canAcknowledge ? 'Only assignee can acknowledge' : 'Acknowledge reminder instance'}
                          className="rounded-lg bg-amber-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {ackBusyInstanceId === item.id ? 'Acknowledging...' : 'Acknowledge'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Acknowledge Reminder Modal */}
      {acknowledgeInstanceId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-800">
            <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-700">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-900/40">
                  <svg className="h-6 w-6 text-amber-600 dark:text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                  </svg>
                </div>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Acknowledge Reminder</h3>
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
                onClick={closeAcknowledgeModal}
                disabled={!!ackBusyInstanceId}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-500 focus:ring-offset-2 disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                onClick={onAcknowledge}
                disabled={!!ackBusyInstanceId || !acknowledgeComment.trim()}
                className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-amber-700 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-amber-500 dark:hover:bg-amber-600"
              >
                {ackBusyInstanceId ? (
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
    </div>
  );
};

export default RemindersPage;

