import React, { useState, useEffect, useCallback } from 'react';
import { format, isPast, isToday, isTomorrow, parseISO, differenceInDays } from 'date-fns';
import api from '../services/api';
import ModernCalendar from '../components/shared/ModernCalendar';

interface PersonalTask {
  id: string;
  title: string;
  content?: string | null;
  completed: boolean;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
}

type FilterType = 'all' | 'upcoming' | 'completed';

const MyTasksPage: React.FC = () => {
  const [tasks, setTasks] = useState<PersonalTask[]>([]);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDueDate, setNewTaskDueDate] = useState<Date | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterType>('upcoming');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editDueDate, setEditDueDate] = useState<Date | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [completingId, setCompletingId] = useState<string | null>(null);

  const fetchTasks = useCallback(async () => {
    try {
      setLoading(true);
      const response = await api.get('/personal-tasks');
      setTasks(response.data);
    } catch (error: any) {
      console.error('Failed to fetch personal tasks', error);
      const errorMessage = error.response?.data?.error || error.message || 'Could not load your tasks.';
      alert(errorMessage);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;

    try {
      console.log('Creating task:', { title: newTaskTitle.trim(), dueDate: newTaskDueDate });
      const response = await api.post('/personal-tasks', {
        title: newTaskTitle.trim(),
        content: null,
        dueDate: newTaskDueDate ? newTaskDueDate.toISOString() : null,
      });
      console.log('Task created successfully:', response.data);
      setTasks(prev => [response.data, ...prev]);
      setNewTaskTitle('');
      setNewTaskDueDate(null);
    } catch (error: any) {
      console.error('Failed to create task:', error);
      console.error('Error details:', {
        status: error.response?.status,
        statusText: error.response?.statusText,
        data: error.response?.data,
        message: error.message,
        url: error.config?.url,
        baseURL: error.config?.baseURL,
      });
      const errorMessage = error.response?.data?.error || error.message || 'Failed to create task.';
      alert(`Error: ${errorMessage}\n\nStatus: ${error.response?.status || 'Unknown'}\nURL: ${error.config?.url || 'Unknown'}`);
    }
  };

  const toggleComplete = async (task: PersonalTask) => {
    if (completingId) return; // Prevent double clicks
    
    setCompletingId(task.id);
    try {
      const updatedTask = { ...task, completed: !task.completed };
      await api.put(`/personal-tasks/${task.id}`, { completed: updatedTask.completed });
      setTasks(prev => prev.map(t => t.id === task.id ? updatedTask : t));
      
      // Small delay for visual feedback
      setTimeout(() => setCompletingId(null), 300);
    } catch (error: any) {
      console.error('Failed to update task:', error);
      const errorMessage = error.response?.data?.error || error.message || 'Failed to update task.';
      alert(errorMessage);
      setCompletingId(null);
    }
  };

  const startEdit = (task: PersonalTask) => {
    setEditingId(task.id);
    setEditTitle(task.title);
    setEditContent(task.content || '');
    setEditDueDate(task.dueDate ? parseISO(task.dueDate) : null);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditTitle('');
    setEditContent('');
    setEditDueDate(null);
  };

  const saveEdit = async (id: string) => {
    if (!editTitle.trim()) {
      alert('Title cannot be empty');
      return;
    }

    try {
      const response = await api.put(`/personal-tasks/${id}`, {
        title: editTitle.trim(),
        content: editContent.trim() || null,
        dueDate: editDueDate ? editDueDate.toISOString() : null,
      });
      setTasks(prev => prev.map(t => t.id === id ? response.data : t));
      cancelEdit();
    } catch (error: any) {
      console.error('Failed to update task:', error);
      const errorMessage = error.response?.data?.error || error.message || 'Failed to update task.';
      alert(errorMessage);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this task?')) return;
    
    setDeletingId(id);
    try {
      await api.delete(`/personal-tasks/${id}`);
      setTasks(prev => prev.filter(t => t.id !== id));
    } catch (error: any) {
      console.error('Failed to delete task:', error);
      const errorMessage = error.response?.data?.error || error.message || 'Failed to delete task.';
      alert(errorMessage);
    } finally {
      setDeletingId(null);
    }
  };

  const getDueDateLabel = (dueDate: string | null): string => {
    if (!dueDate) return '';
    try {
      const date = parseISO(dueDate);
      if (isToday(date)) return 'Today';
      if (isTomorrow(date)) return 'Tomorrow';
      if (isPast(date)) {
        const daysOverdue = differenceInDays(new Date(), date);
        return daysOverdue === 1 ? 'Yesterday' : `${daysOverdue} days overdue`;
      }
      const daysUntil = differenceInDays(date, new Date());
      if (daysUntil <= 7) return `In ${daysUntil} days`;
      return format(date, 'MMM d, yyyy');
    } catch {
      return '';
    }
  };

  const getDueDateClass = (dueDate: string | null, completed: boolean): string => {
    if (completed) return 'text-slate-500';
    if (!dueDate) return 'text-slate-400';
    try {
      const date = parseISO(dueDate);
      if (isPast(date)) return 'text-rose-400 font-semibold';
      if (isToday(date)) return 'text-amber-400 font-semibold';
      if (isTomorrow(date)) return 'text-cyan-400 font-semibold';
      return 'text-slate-300';
    } catch {
      return 'text-slate-400';
    }
  };

  const getDueDateBadgeClass = (dueDate: string | null, completed: boolean): string => {
    if (completed) return 'bg-slate-700/50 text-slate-500';
    if (!dueDate) return 'bg-slate-700/50 text-slate-400';
    try {
      const date = parseISO(dueDate);
      if (isPast(date)) return 'bg-rose-500/20 text-rose-400 border-rose-500/30';
      if (isToday(date)) return 'bg-amber-500/20 text-amber-400 border-amber-500/30';
      if (isTomorrow(date)) return 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30';
      return 'bg-slate-700/50 text-slate-300 border-slate-600';
    } catch {
      return 'bg-slate-700/50 text-slate-400';
    }
  };

  // Filter and sort tasks
  const filteredTasks = tasks
    .filter(task => {
      if (filter === 'completed') return task.completed;
      if (filter === 'upcoming') return !task.completed;
      return true;
    })
    .sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      if (a.dueDate && b.dueDate) {
        return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
      }
      if (a.dueDate && !b.dueDate) return -1;
      if (!a.dueDate && b.dueDate) return 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  const upcomingCount = tasks.filter(t => !t.completed).length;
  const completedCount = tasks.filter(t => t.completed).length;
  const totalCount = tasks.length;
  const completionRate = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  const overdueCount = tasks.filter(t => !t.completed && t.dueDate && isPast(parseISO(t.dueDate))).length;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-900 to-slate-800 text-slate-100">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {/* Header with Stats */}
        <header className="mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
            <div>
              <h1 className="text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-blue-400 to-indigo-400 mb-2">
                My Tasks
              </h1>
              <p className="text-slate-400">Your personal productivity hub</p>
            </div>
            
            {/* Stats Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-slate-800/60 backdrop-blur-sm rounded-xl border border-slate-700/50 p-3">
                <div className="text-2xl font-bold text-cyan-400">{upcomingCount}</div>
                <div className="text-xs text-slate-400 mt-1">Upcoming</div>
              </div>
              <div className="bg-slate-800/60 backdrop-blur-sm rounded-xl border border-slate-700/50 p-3">
                <div className="text-2xl font-bold text-emerald-400">{completedCount}</div>
                <div className="text-xs text-slate-400 mt-1">Done</div>
              </div>
              <div className="bg-slate-800/60 backdrop-blur-sm rounded-xl border border-slate-700/50 p-3">
                <div className="text-2xl font-bold text-amber-400">{overdueCount}</div>
                <div className="text-xs text-slate-400 mt-1">Overdue</div>
              </div>
              <div className="bg-slate-800/60 backdrop-blur-sm rounded-xl border border-slate-700/50 p-3">
                <div className="text-2xl font-bold text-indigo-400">{completionRate}%</div>
                <div className="text-xs text-slate-400 mt-1">Complete</div>
              </div>
            </div>
          </div>

          {/* Progress Bar */}
          {totalCount > 0 && (
            <div className="mb-6">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                <span>Progress</span>
                <span>{completedCount} of {totalCount} tasks completed</span>
              </div>
              <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-500 transition-all duration-500 ease-out"
                  style={{ width: `${completionRate}%` }}
                />
              </div>
            </div>
          )}
        </header>

        {/* Quick Add Form */}
        <form onSubmit={handleCreateTask} className="mb-8 bg-gradient-to-r from-slate-800/80 to-slate-800/60 backdrop-blur-sm rounded-2xl border border-slate-700/50 p-5 shadow-xl shadow-cyan-500/5">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1">
              <input
                type="text"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="What needs to be done?"
                className="w-full bg-slate-900/50 border border-slate-600/50 rounded-xl py-3 px-4 text-slate-100 placeholder:text-slate-500 focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500 outline-none transition-all"
              />
            </div>
            <div className="w-full sm:w-auto sm:min-w-[180px]">
              <ModernCalendar
                value={newTaskDueDate}
                onChange={setNewTaskDueDate}
                placeholder="Due date (optional)"
              />
            </div>
            <button
              type="submit"
              className="w-full sm:w-auto bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 text-white px-6 py-3 rounded-xl font-medium text-sm transition-all shadow-lg shadow-cyan-500/25 hover:shadow-xl hover:shadow-cyan-500/30 transform hover:scale-[1.02] active:scale-[0.98]"
            >
              <span className="flex items-center justify-center gap-2">
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Add Task
              </span>
            </button>
          </div>
        </form>

        {/* Filter Tabs */}
        <div className="flex gap-2 mb-6 bg-slate-800/40 backdrop-blur-sm rounded-xl p-1 border border-slate-700/50">
          <button
            onClick={() => setFilter('upcoming')}
            className={`flex-1 px-4 py-2.5 text-sm font-medium rounded-lg transition-all ${
              filter === 'upcoming'
                ? 'bg-gradient-to-r from-cyan-500/20 to-blue-500/20 text-cyan-400 shadow-lg shadow-cyan-500/10 border border-cyan-500/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700/30'
            }`}
          >
            Upcoming {upcomingCount > 0 && <span className="ml-1.5 text-xs">({upcomingCount})</span>}
          </button>
          <button
            onClick={() => setFilter('completed')}
            className={`flex-1 px-4 py-2.5 text-sm font-medium rounded-lg transition-all ${
              filter === 'completed'
                ? 'bg-gradient-to-r from-emerald-500/20 to-green-500/20 text-emerald-400 shadow-lg shadow-emerald-500/10 border border-emerald-500/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700/30'
            }`}
          >
            Completed {completedCount > 0 && <span className="ml-1.5 text-xs">({completedCount})</span>}
          </button>
          <button
            onClick={() => setFilter('all')}
            className={`flex-1 px-4 py-2.5 text-sm font-medium rounded-lg transition-all ${
              filter === 'all'
                ? 'bg-gradient-to-r from-indigo-500/20 to-purple-500/20 text-indigo-400 shadow-lg shadow-indigo-500/10 border border-indigo-500/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700/30'
            }`}
          >
            All {totalCount > 0 && <span className="ml-1.5 text-xs">({totalCount})</span>}
          </button>
        </div>

        {/* Task List */}
        {loading ? (
          <div className="text-center py-16">
            <div className="inline-block animate-spin rounded-full h-10 w-10 border-4 border-slate-700 border-t-cyan-400"></div>
            <p className="mt-4 text-slate-400">Loading your tasks...</p>
          </div>
        ) : filteredTasks.length === 0 ? (
          <div className="text-center py-16 bg-gradient-to-br from-slate-800/40 to-slate-800/20 rounded-2xl border border-slate-700/50 backdrop-blur-sm">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-br from-cyan-500/20 to-blue-500/20 mb-4">
              <svg
                className="h-10 w-10 text-cyan-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </div>
            <h3 className="text-xl font-semibold text-slate-200 mb-2">
              {filter === 'completed'
                ? 'No completed tasks yet'
                : filter === 'upcoming'
                ? 'All caught up! 🎉'
                : 'Start your journey'}
            </h3>
            <p className="text-slate-400 max-w-sm mx-auto">
              {filter === 'completed'
                ? 'Complete some tasks to see them here'
                : filter === 'upcoming'
                ? 'You have no pending tasks. Great job!'
                : 'Add your first task above to get started with productivity'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredTasks.map((task, index) => (
              <div
                key={task.id}
                className={`bg-gradient-to-br from-slate-800/80 to-slate-800/60 backdrop-blur-sm rounded-xl border ${
                  task.completed
                    ? 'border-slate-700/50 opacity-75'
                    : 'border-slate-700/50 hover:border-cyan-500/30 hover:shadow-lg hover:shadow-cyan-500/5'
                } transition-all duration-300 animate-in fade-in slide-in-from-bottom-2`}
                style={{ animationDelay: `${index * 50}ms` }}
              >
                {editingId === task.id ? (
                  <div className="p-5 space-y-4">
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full bg-slate-900/70 border border-slate-600 rounded-xl py-2.5 px-4 text-slate-100 focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500 outline-none transition-all"
                      placeholder="Task title"
                      autoFocus
                    />
                    <textarea
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      className="w-full bg-slate-900/70 border border-slate-600 rounded-xl py-2.5 px-4 text-slate-100 focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500 outline-none resize-none transition-all"
                      placeholder="Add notes (optional)"
                      rows={3}
                    />
                    <div className="flex items-center gap-3">
                      <div className="flex-1">
                        <ModernCalendar
                          value={editDueDate}
                          onChange={setEditDueDate}
                          placeholder="Due date"
                        />
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={cancelEdit}
                          className="px-4 py-2 text-sm text-slate-400 hover:text-slate-200 transition"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={() => saveEdit(task.id)}
                          className="px-4 py-2 text-sm bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 text-white rounded-lg transition-all shadow-lg shadow-cyan-500/25"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="p-5">
                    <div className="flex items-start gap-4">
                      <button
                        onClick={() => toggleComplete(task)}
                        disabled={completingId === task.id}
                        className={`mt-0.5 flex-shrink-0 h-6 w-6 rounded-lg border-2 transition-all duration-300 ${
                          task.completed
                            ? 'bg-gradient-to-br from-emerald-500 to-green-500 border-emerald-500 shadow-lg shadow-emerald-500/30'
                            : 'border-slate-500 hover:border-cyan-400 hover:bg-cyan-500/10'
                        } ${completingId === task.id ? 'animate-pulse' : ''}`}
                      >
                        {task.completed && (
                          <svg className="h-full w-full text-white p-0.5" fill="currentColor" viewBox="0 0 20 20">
                            <path
                              fillRule="evenodd"
                              d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                              clipRule="evenodd"
                            />
                          </svg>
                        )}
                      </button>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1">
                            <h3
                              className={`font-semibold text-lg ${
                                task.completed
                                  ? 'line-through text-slate-500'
                                  : 'text-slate-100'
                              }`}
                            >
                              {task.title}
                            </h3>
                            {task.content && (
                              <p
                                className={`mt-2 text-sm leading-relaxed ${
                                  task.completed ? 'text-slate-600' : 'text-slate-400'
                                }`}
                              >
                                {task.content}
                              </p>
                            )}
                            {task.dueDate && (
                              <div className={`mt-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all ${getDueDateBadgeClass(task.dueDate, task.completed)}`}>
                                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                </svg>
                                <span className={getDueDateClass(task.dueDate, task.completed)}>
                                  {getDueDateLabel(task.dueDate)}
                                </span>
                              </div>
                            )}
                          </div>
                          <div className="flex items-center gap-1 flex-shrink-0">
                            {!task.completed && (
                              <button
                                onClick={() => startEdit(task)}
                                className="p-2 text-slate-400 hover:text-cyan-400 hover:bg-cyan-500/10 rounded-lg transition-all"
                                title="Edit task"
                              >
                                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                </svg>
                              </button>
                            )}
                            <button
                              onClick={() => handleDelete(task.id)}
                              disabled={deletingId === task.id}
                              className={`p-2 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-all ${
                                deletingId === task.id ? 'animate-pulse' : ''
                              }`}
                              title="Delete task"
                            >
                              {deletingId === task.id ? (
                                <div className="h-4 w-4 border-2 border-rose-400 border-t-transparent rounded-full animate-spin"></div>
                              ) : (
                                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default MyTasksPage;
