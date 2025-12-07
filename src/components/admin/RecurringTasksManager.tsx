import { useState, useEffect } from 'react';
import api from '../../services/api';

interface RecurringTask {
  id: string;
  title: string;
  recurrenceType: string;
  recurrenceActive: boolean;
  nextRecurrenceDate?: string | null;
  startDate?: string | null;
  dueDate?: string | null;
  createdAt: string;
  creator: {
    id: string;
    name: string;
    email: string;
  };
}

const RecurringTasksManager = () => {
  const [tasks, setTasks] = useState<RecurringTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);
  const [actionBusy, setActionBusy] = useState<string | null>(null);

  useEffect(() => {
    fetchRecurringTasks();
  }, []);

  const fetchRecurringTasks = async () => {
    try {
      setLoading(true);
      setError(null);
      // Fetch all parent recurring tasks
      const response = await api.get('/tasks?showParentRecurringOnly=true&pageSize=1000');
      console.log('[RecurringTasksManager] Full API response:', response.data);
      const allTasks = response.data?.tasks || response.data || [];
      console.log('[RecurringTasksManager] All tasks from API:', allTasks.length);
      
      if (allTasks.length > 0) {
        console.log('[RecurringTasksManager] First task sample:', allTasks[0]);
        console.log('[RecurringTasksManager] Task fields:', Object.keys(allTasks[0]));
        console.log('[RecurringTasksManager] First task recurrenceType:', allTasks[0].recurrenceType);
        console.log('[RecurringTasksManager] First task parentTaskId:', allTasks[0].parentTaskId);
        console.log('[RecurringTasksManager] First task recurrenceActive:', allTasks[0].recurrenceActive);
      }
      
      // Filter to only get parent recurring tasks
      // A parent recurring task must:
      // 1. Have a recurrenceType that is not null, undefined, or 'none'
      // 2. NOT have a parentTaskId (meaning it's a parent, not a child instance)
      // OR be a stopped recurring task (no recurrenceType but has child tasks)
      const parentRecurringTasks = allTasks.filter((task: any) => {
        // Check if it has a valid recurrenceType (active recurring)
        const hasRecurrenceType = task.recurrenceType && 
          task.recurrenceType !== 'none' && 
          task.recurrenceType !== null &&
          task.recurrenceType !== undefined &&
          ['daily', 'weekly', 'monthly', 'yearly'].includes(task.recurrenceType);
        
        // Check if it's a parent (no parentTaskId)
        const isParent = !task.parentTaskId || task.parentTaskId === null || task.parentTaskId === undefined;
        
        // Check if it's a stopped recurring task (no recurrenceType but has child tasks)
        // This handles cases where recurrence was stopped but task still exists as parent
        const hasChildTasks = (task._count && task._count.childTasks > 0) || 
                              (task.childTasks && task.childTasks.length > 0) ||
                              (typeof task.childTasksCount === 'number' && task.childTasksCount > 0);
        const isStoppedRecurring = !task.recurrenceType && isParent && hasChildTasks;
        
        const matches = (hasRecurrenceType && isParent) || isStoppedRecurring;
        
        // Enhanced logging for debugging
        if (!matches && allTasks.length > 0) {
          console.log('[RecurringTasksManager] Filtered out task:', {
            id: task.id,
            title: task.title?.substring(0, 50),
            recurrenceType: task.recurrenceType,
            parentTaskId: task.parentTaskId,
            hasRecurrenceType,
            isParent,
            isStoppedRecurring,
            childTasksCount: task._count?.childTasks || task.childTasks?.length || task.childTasksCount || 0
          });
        }
        
        return matches;
      });
      
      console.log('[RecurringTasksManager] Filtered parent recurring tasks:', parentRecurringTasks.length);
      if (parentRecurringTasks.length > 0) {
        console.log('[RecurringTasksManager] Sample filtered task:', parentRecurringTasks[0]);
      } else if (allTasks.length > 0) {
        console.warn('[RecurringTasksManager] No parent recurring tasks found, but API returned', allTasks.length, 'tasks');
        console.warn('[RecurringTasksManager] Sample of returned tasks:', allTasks.slice(0, 3).map((t: any) => ({
          id: t.id,
          title: t.title?.substring(0, 50),
          recurrenceType: t.recurrenceType,
          parentTaskId: t.parentTaskId,
          hasRecurrenceType: t.recurrenceType && t.recurrenceType !== 'none' && ['daily', 'weekly', 'monthly', 'yearly'].includes(t.recurrenceType),
          isParent: !t.parentTaskId,
          childTasksCount: t._count?.childTasks || t.childTasks?.length || t.childTasksCount || 0
        })));
      }
      setTasks(parentRecurringTasks);
    } catch (err: any) {
      console.error('[RecurringTasksManager] Failed to fetch recurring tasks:', err);
      setError(err.response?.data?.error || 'Failed to load recurring tasks');
    } finally {
      setLoading(false);
    }
  };

  const handleSoftDelete = async (taskId: string) => {
    if (!confirm('Are you sure you want to deactivate this recurring task? It will stop creating new instances.')) {
      return;
    }

    try {
      setActionBusy(taskId);
      await api.post(`/tasks/${taskId}/recurring/soft-delete`);
      await fetchRecurringTasks();
      alert('Recurring task deactivated successfully');
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to deactivate recurring task');
    } finally {
      setActionBusy(null);
    }
  };

  const handleRestore = async (taskId: string) => {
    try {
      setActionBusy(taskId);
      await api.post(`/tasks/${taskId}/recurring/restore`);
      await fetchRecurringTasks();
      alert('Recurring task restored successfully');
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to restore recurring task');
    } finally {
      setActionBusy(null);
    }
  };

  const handleBulkReset = async () => {
    if (!confirm('Are you sure you want to deactivate ALL recurring tasks? This will stop all recurring tasks from creating new instances. This action cannot be undone easily.')) {
      return;
    }

    if (!confirm('This will deactivate ALL recurring tasks. Are you absolutely sure?')) {
      return;
    }

    try {
      setResetting(true);
      const response = await api.post('/tasks/recurring/reset-all');
      await fetchRecurringTasks();
      alert(`Successfully deactivated ${response.data.summary.tasksDeactivated} recurring task(s)`);
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to reset recurring tasks');
    } finally {
      setResetting(false);
    }
  };

  const formatDate = (dateString: string | null | undefined) => {
    if (!dateString) return '—';
    try {
      return new Date(dateString).toLocaleDateString();
    } catch {
      return '—';
    }
  };

  const activeTasks = tasks.filter(t => t.recurrenceActive);
  const inactiveTasks = tasks.filter(t => !t.recurrenceActive);

  return (
    <div className="space-y-4">
      {/* Bulk Actions */}
      <div className="flex items-center justify-between rounded-lg border border-amber-500/30 bg-amber-500/10 p-4">
        <div>
          <h3 className="text-sm font-semibold text-amber-200">Bulk Reset</h3>
          <p className="mt-1 text-xs text-amber-300/80">
            Deactivate all recurring tasks at once. This will stop all recurring tasks from creating new instances.
          </p>
        </div>
        <button
          onClick={handleBulkReset}
          disabled={resetting || tasks.length === 0}
          className="rounded-lg border border-amber-500/50 bg-amber-600/20 px-4 py-2 text-sm font-medium text-amber-200 transition hover:bg-amber-600/30 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {resetting ? 'Resetting...' : 'Reset All Recurring Tasks'}
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <div className="rounded-lg border border-slate-700 bg-slate-800/50 p-3">
          <p className="text-xs text-slate-400">Total</p>
          <p className="mt-1 text-lg font-semibold text-slate-100">{tasks.length}</p>
        </div>
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3">
          <p className="text-xs text-emerald-400">Active</p>
          <p className="mt-1 text-lg font-semibold text-emerald-300">{activeTasks.length}</p>
        </div>
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3">
          <p className="text-xs text-rose-400">Inactive</p>
          <p className="mt-1 text-lg font-semibold text-rose-300">{inactiveTasks.length}</p>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-cyan-400 mx-auto"></div>
          <p className="mt-2 text-sm text-slate-400">Loading recurring tasks...</p>
        </div>
      ) : error ? (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-4 text-center">
          <p className="text-rose-400">{error}</p>
          <button
            onClick={fetchRecurringTasks}
            className="mt-2 rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700"
          >
            Retry
          </button>
        </div>
      ) : tasks.length === 0 ? (
        <div className="rounded-lg border border-slate-700 bg-slate-800/50 p-8 text-center">
          <p className="text-slate-400 mb-4">No recurring tasks found</p>
          <p className="text-xs text-slate-500 mb-4">
            This could mean:
            <br />• There are no parent recurring tasks in your organization
            <br />• All recurring tasks are child tasks (instances)
            <br />• Check the browser console for debugging information
          </p>
          <button
            onClick={fetchRecurringTasks}
            className="rounded-lg border border-slate-600 bg-slate-700 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-600"
          >
            Refresh
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Active Tasks */}
          {activeTasks.length > 0 && (
            <div>
              <h3 className="mb-3 text-sm font-semibold text-emerald-400">Active Recurring Tasks</h3>
              <div className="space-y-2">
                {activeTasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center justify-between rounded-lg border border-slate-700 bg-slate-800/50 p-4"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-slate-100 truncate">{task.title}</p>
                        <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-xs font-medium text-emerald-300">
                          {task.recurrenceType}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-4 text-xs text-slate-400">
                        <span>Created by: {task.creator.name}</span>
                        {task.nextRecurrenceDate && (
                          <span>Next: {formatDate(task.nextRecurrenceDate)}</span>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() => handleSoftDelete(task.id)}
                      disabled={actionBusy === task.id}
                      className="ml-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {actionBusy === task.id ? 'Deactivating...' : 'Deactivate'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Inactive Tasks */}
          {inactiveTasks.length > 0 && (
            <div>
              <h3 className="mb-3 text-sm font-semibold text-rose-400">Inactive Recurring Tasks</h3>
              <div className="space-y-2">
                {inactiveTasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center justify-between rounded-lg border border-slate-700 bg-slate-800/30 p-4 opacity-75"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-slate-300 truncate line-through">{task.title}</p>
                        <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-xs font-medium text-rose-300">
                          {task.recurrenceType}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-4 text-xs text-slate-500">
                        <span>Created by: {task.creator.name}</span>
                      </div>
                    </div>
                    <button
                      onClick={() => handleRestore(task.id)}
                      disabled={actionBusy === task.id}
                      className="ml-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {actionBusy === task.id ? 'Restoring...' : 'Restore'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default RecurringTasksManager;

