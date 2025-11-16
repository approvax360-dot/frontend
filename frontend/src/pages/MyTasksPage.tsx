import React, { useState, useEffect, useCallback } from 'react';
import { format, isPast, isToday, isTomorrow, parseISO } from 'date-fns';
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
  const [expandedId, setExpandedId] = useState<string | null>(null);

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
      const response = await api.post('/personal-tasks', {
        title: newTaskTitle.trim(),
        content: null,
        dueDate: newTaskDueDate ? newTaskDueDate.toISOString() : null,
      });
      setTasks(prev => [response.data, ...prev]);
      setNewTaskTitle('');
      setNewTaskDueDate(null);
    } catch (error: any) {
      console.error('Failed to create task:', error);
      const errorMessage = error.response?.data?.error || error.message || 'Failed to create task.';
      alert(errorMessage);
    }
  };

  const toggleComplete = async (task: PersonalTask) => {
    try {
      const updatedTask = { ...task, completed: !task.completed };
      await api.put(`/personal-tasks/${task.id}`, { completed: updatedTask.completed });
      setTasks(prev => prev.map(t => t.id === task.id ? updatedTask : t));
    } catch (error: any) {
      console.error('Failed to update task:', error);
      const errorMessage = error.response?.data?.error || error.message || 'Failed to update task.';
      alert(errorMessage);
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
    try {
      await api.delete(`/personal-tasks/${id}`);
      setTasks(prev => prev.filter(t => t.id !== id));
    } catch (error: any) {
      console.error('Failed to delete task:', error);
      const errorMessage = error.response?.data?.error || error.message || 'Failed to delete task.';
      alert(errorMessage);
    }
  };

  const getDueDateLabel = (dueDate: string | null): string => {
    if (!dueDate) return '';
    try {
      const date = parseISO(dueDate);
      if (isToday(date)) return 'Today';
      if (isTomorrow(date)) return 'Tomorrow';
      if (isPast(date)) return `Overdue: ${format(date, 'MMM d')}`;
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
      if (isTomorrow(date)) return 'text-cyan-400';
      return 'text-slate-300';
    } catch {
      return 'text-slate-400';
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
      // Sort by: incomplete first, then by due date (earliest first), then by created date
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

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {/* Header */}
        <header className="mb-8">
          <h1 className="text-3xl font-bold text-slate-100 mb-2">My Tasks</h1>
          <p className="text-slate-400">Your personal checklist, reminders, and notes</p>
        </header>

        {/* Quick Add Form */}
        <form onSubmit={handleCreateTask} className="mb-8 bg-slate-800/60 rounded-xl border border-slate-700 p-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1">
              <input
                type="text"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="What needs to be done?"
                className="w-full bg-slate-900 border border-slate-600 rounded-lg py-2.5 px-4 text-slate-100 placeholder:text-slate-500 focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 outline-none transition"
              />
            </div>
            <div className="w-full sm:w-auto">
              <ModernCalendar
                value={newTaskDueDate}
                onChange={setNewTaskDueDate}
                placeholder="Due date (optional)"
              />
            </div>
            <button
              type="submit"
              className="w-full sm:w-auto bg-cyan-500 hover:bg-cyan-600 text-white px-6 py-2.5 rounded-lg font-medium text-sm transition shadow-lg shadow-cyan-500/20"
            >
              Add Task
            </button>
          </div>
        </form>

        {/* Filter Tabs */}
        <div className="flex gap-2 mb-6 border-b border-slate-700">
          <button
            onClick={() => setFilter('upcoming')}
            className={`px-4 py-2 text-sm font-medium transition ${
              filter === 'upcoming'
                ? 'text-cyan-400 border-b-2 border-cyan-400'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Upcoming {upcomingCount > 0 && `(${upcomingCount})`}
          </button>
          <button
            onClick={() => setFilter('completed')}
            className={`px-4 py-2 text-sm font-medium transition ${
              filter === 'completed'
                ? 'text-cyan-400 border-b-2 border-cyan-400'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Completed {completedCount > 0 && `(${completedCount})`}
          </button>
          <button
            onClick={() => setFilter('all')}
            className={`px-4 py-2 text-sm font-medium transition ${
              filter === 'all'
                ? 'text-cyan-400 border-b-2 border-cyan-400'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            All {tasks.length > 0 && `(${tasks.length})`}
          </button>
        </div>

        {/* Task List */}
        {loading ? (
          <div className="text-center py-12">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-cyan-400"></div>
            <p className="mt-4 text-slate-400">Loading tasks...</p>
          </div>
        ) : filteredTasks.length === 0 ? (
          <div className="text-center py-12 bg-slate-800/30 rounded-xl border border-slate-700">
            <svg
              className="mx-auto h-12 w-12 text-slate-600"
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
            <p className="mt-4 text-slate-400">
              {filter === 'completed'
                ? 'No completed tasks yet'
                : filter === 'upcoming'
                ? 'All caught up! 🎉'
                : 'No tasks yet. Add one above to get started!'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredTasks.map(task => (
              <div
                key={task.id}
                className={`bg-slate-800/60 rounded-xl border ${
                  task.completed
                    ? 'border-slate-700 opacity-60'
                    : 'border-slate-700 hover:border-slate-600'
                } transition`}
              >
                {editingId === task.id ? (
                  <div className="p-4 space-y-3">
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-600 rounded-lg py-2 px-3 text-slate-100 focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 outline-none"
                      placeholder="Task title"
                      autoFocus
                    />
                    <textarea
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-600 rounded-lg py-2 px-3 text-slate-100 focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 outline-none resize-none"
                      placeholder="Add notes (optional)"
                      rows={3}
                    />
                    <div className="flex items-center gap-3">
                      <ModernCalendar
                        value={editDueDate}
                        onChange={setEditDueDate}
                        placeholder="Due date"
                      />
                      <div className="flex gap-2 ml-auto">
                        <button
                          onClick={cancelEdit}
                          className="px-4 py-2 text-sm text-slate-400 hover:text-slate-200 transition"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={() => saveEdit(task.id)}
                          className="px-4 py-2 text-sm bg-cyan-500 hover:bg-cyan-600 text-white rounded-lg transition"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="p-4">
                    <div className="flex items-start gap-3">
                      <button
                        onClick={() => toggleComplete(task)}
                        className={`mt-1 flex-shrink-0 h-5 w-5 rounded border-2 transition ${
                          task.completed
                            ? 'bg-cyan-500 border-cyan-500'
                            : 'border-slate-500 hover:border-cyan-400'
                        }`}
                      >
                        {task.completed && (
                          <svg className="h-full w-full text-white" fill="currentColor" viewBox="0 0 20 20">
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
                              className={`font-medium ${
                                task.completed
                                  ? 'line-through text-slate-500'
                                  : 'text-slate-100'
                              }`}
                            >
                              {task.title}
                            </h3>
                            {task.content && (
                              <p
                                className={`mt-1 text-sm ${
                                  task.completed ? 'text-slate-600' : 'text-slate-400'
                                }`}
                              >
                                {task.content}
                              </p>
                            )}
                            {task.dueDate && (
                              <div className="mt-2 flex items-center gap-1.5">
                                <svg className="h-4 w-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                </svg>
                                <span className={`text-xs ${getDueDateClass(task.dueDate, task.completed)}`}>
                                  {getDueDateLabel(task.dueDate)}
                                </span>
                              </div>
                            )}
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            {!task.completed && (
                              <button
                                onClick={() => startEdit(task)}
                                className="p-2 text-slate-400 hover:text-cyan-400 transition"
                                title="Edit task"
                              >
                                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                </svg>
                              </button>
                            )}
                            <button
                              onClick={() => handleDelete(task.id)}
                              className="p-2 text-slate-400 hover:text-rose-400 transition"
                              title="Delete task"
                            >
                              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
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
