import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { format, isPast, isToday, isTomorrow, parseISO, differenceInDays, format as formatDate } from 'date-fns';
import api from '../services/api';
import ModernCalendar from '../components/shared/ModernCalendar';
import { confirmDelete } from '../components/Common/confirmDelete';

interface PersonalTask {
  id: string;
  title: string;
  content?: string | null;
  completed: boolean;
  dueDate: string | null;
  reminderAt?: string | null;
  category?: string;
  priority?: string;
  createdAt: string;
  updatedAt: string;
}

type FilterType = 'all' | 'upcoming' | 'completed';
type CategoryType = 'all' | 'task' | 'reminder' | 'meeting' | 'note';
type PriorityType = 'all' | 'low' | 'medium' | 'high';

const CATEGORY_ICONS = {
  task: '✓',
  reminder: '🔔',
  meeting: '📅',
  note: '📝',
};

const CATEGORY_COLORS = {
  task: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  reminder: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
  meeting: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
  note: 'bg-slate-500/20 text-slate-400 border-slate-500/30',
};

const PRIORITY_COLORS = {
  low: 'bg-slate-500/20 text-slate-400',
  medium: 'bg-cyan-500/20 text-cyan-400',
  high: 'bg-rose-500/20 text-rose-400',
};

const MyTasksPage: React.FC = () => {
  const [tasks, setTasks] = useState<PersonalTask[]>([]);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDueDate, setNewTaskDueDate] = useState<Date | null>(null);
  const [newTaskReminderAt, setNewTaskReminderAt] = useState<Date | null>(null);
  const [newTaskCategory, setNewTaskCategory] = useState<CategoryType>('task');
  const [newTaskPriority, setNewTaskPriority] = useState<PriorityType>('medium');
  const [newTaskContent, setNewTaskContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterType>('upcoming');
  const [categoryFilter, setCategoryFilter] = useState<CategoryType>('all');
  const [priorityFilter, setPriorityFilter] = useState<PriorityType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editDueDate, setEditDueDate] = useState<Date | null>(null);
  const [editReminderAt, setEditReminderAt] = useState<Date | null>(null);
  const [editCategory, setEditCategory] = useState<CategoryType>('task');
  const [editPriority, setEditPriority] = useState<PriorityType>('medium');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [showQuickAdd, setShowQuickAdd] = useState(true);
  const [justCompletedId, setJustCompletedId] = useState<string | null>(null);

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
      console.log('Creating task:', {
        title: newTaskTitle.trim(),
        category: newTaskCategory,
        priority: newTaskPriority,
        dueDate: newTaskDueDate,
        reminderAt: newTaskReminderAt,
      });
      // Convert dates to date-only strings (YYYY-MM-DD) to avoid timezone issues
      // For dueDate, we only care about the date, not the time
      const formatDateOnly = (date: Date | null): string | null => {
        if (!date) return null;
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
      };

      const response = await api.post('/personal-tasks', {
        title: newTaskTitle.trim(),
        content: newTaskContent.trim() || null,
        category: newTaskCategory,
        priority: newTaskPriority,
        dueDate: formatDateOnly(newTaskDueDate), // Send date-only string
        reminderAt: newTaskReminderAt ? newTaskReminderAt.toISOString() : null, // Keep ISO for reminder (needs time)
      });
      console.log('Task created successfully:', response.data);
      setTasks(prev => [response.data, ...prev]);
      setNewTaskTitle('');
      setNewTaskContent('');
      setNewTaskDueDate(null);
      setNewTaskReminderAt(null);
      setNewTaskCategory('task');
      setNewTaskPriority('medium');
      setShowQuickAdd(true);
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
    if (completingId) return;
    
    const wasCompleted = task.completed;
    setCompletingId(task.id);
    try {
      const updatedTask = { ...task, completed: !task.completed };
      await api.put(`/personal-tasks/${task.id}`, { completed: updatedTask.completed });
      
      // Show completion animation if task was just completed (not uncompleted)
      if (!wasCompleted && updatedTask.completed) {
        // Set animation state FIRST - this keeps task visible
        setJustCompletedId(task.id);
        
        // Delay the task state update so animation shows first
        // Keep task as "not completed" during animation so it stays visible
        setTimeout(() => {
          // Now update the task to completed state
          setTasks(prev => prev.map(t => t.id === task.id ? updatedTask : t));
          // Remove animation immediately after task state is updated
          setJustCompletedId(null);
        }, 2500); // Wait 2500ms before marking as completed (full animation duration)
      } else {
        // For uncompleting, just update the state immediately
        setTasks(prev => prev.map(t => t.id === task.id ? updatedTask : t));
      }
      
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
    setEditReminderAt(task.reminderAt ? parseISO(task.reminderAt) : null);
    setEditCategory((task.category as CategoryType) || 'task');
    setEditPriority((task.priority as PriorityType) || 'medium');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditTitle('');
    setEditContent('');
    setEditDueDate(null);
    setEditReminderAt(null);
    setEditCategory('task');
    setEditPriority('medium');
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
        category: editCategory,
        priority: editPriority,
        // Convert dates to date-only strings (YYYY-MM-DD) to avoid timezone issues
        dueDate: editDueDate ? (() => {
          const year = editDueDate.getFullYear();
          const month = String(editDueDate.getMonth() + 1).padStart(2, '0');
          const day = String(editDueDate.getDate()).padStart(2, '0');
          return `${year}-${month}-${day}`;
        })() : null,
        reminderAt: editReminderAt ? editReminderAt.toISOString() : null, // Keep ISO for reminder (needs time)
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
    if (!(await confirmDelete({ title: 'Delete task', message: 'All of its subtasks will also be deleted permanently.' }))) return;
    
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
  const filteredTasks = useMemo(() => {
    return tasks
      .filter(task => {
        // Status filter - keep tasks with animation visible even if they don't match filter
        const isAnimating = justCompletedId === task.id;
        if (!isAnimating) {
          if (filter === 'completed' && !task.completed) return false;
          if (filter === 'upcoming' && task.completed) return false;
        }
        
        // Category filter
        if (categoryFilter !== 'all' && task.category !== categoryFilter) return false;
        
        // Priority filter
        if (priorityFilter !== 'all' && task.priority !== priorityFilter) return false;
        
        // Search filter
        if (searchQuery.trim()) {
          const query = searchQuery.toLowerCase();
          const matchesTitle = task.title.toLowerCase().includes(query);
          const matchesContent = task.content?.toLowerCase().includes(query);
          if (!matchesTitle && !matchesContent) return false;
        }
        
        return true;
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        
        // Sort by priority (high > medium > low)
        const priorityOrder = { high: 3, medium: 2, low: 1 };
        const aPriority = priorityOrder[a.priority as keyof typeof priorityOrder] || 2;
        const bPriority = priorityOrder[b.priority as keyof typeof priorityOrder] || 2;
        if (aPriority !== bPriority) return bPriority - aPriority;
        
        // Sort by due date
        if (a.dueDate && b.dueDate) {
          return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
        }
        if (a.dueDate && !b.dueDate) return -1;
        if (!a.dueDate && b.dueDate) return 1;
        
        // Sort by created date (newest first)
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }, [tasks, filter, categoryFilter, priorityFilter, searchQuery, justCompletedId]);

  const upcomingCount = tasks.filter(t => !t.completed).length;
  const completedCount = tasks.filter(t => t.completed).length;
  const totalCount = tasks.length;
  const completionRate = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  const overdueCount = tasks.filter(t => !t.completed && t.dueDate && isPast(parseISO(t.dueDate))).length;

  const categoryCounts = useMemo(() => {
    return {
      task: tasks.filter(t => t.category === 'task').length,
      reminder: tasks.filter(t => t.category === 'reminder').length,
      meeting: tasks.filter(t => t.category === 'meeting').length,
      note: tasks.filter(t => t.category === 'note').length,
    };
  }, [tasks]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100 dark:from-slate-900 dark:via-slate-900 dark:to-slate-800 text-slate-900 dark:text-slate-100">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {/* Header with Stats */}
        <header className="mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
            <div>
              <h1 className="text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-blue-400 to-indigo-400 mb-2">
                My Tasks
              </h1>
              <p className="text-slate-600 dark:text-slate-400">Your personal productivity hub</p>
            </div>
            
            {/* Stats Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-white/80 dark:bg-slate-800/60 backdrop-blur-sm rounded-xl border border-slate-200 dark:border-slate-700/50 p-3 shadow-sm dark:shadow-none">
                <div className="text-2xl font-bold text-cyan-600 dark:text-cyan-400">{upcomingCount}</div>
                <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">Upcoming</div>
              </div>
              <div className="bg-white/80 dark:bg-slate-800/60 backdrop-blur-sm rounded-xl border border-slate-200 dark:border-slate-700/50 p-3 shadow-sm dark:shadow-none">
                <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{completedCount}</div>
                <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">Done</div>
              </div>
              <div className="bg-white/80 dark:bg-slate-800/60 backdrop-blur-sm rounded-xl border border-slate-200 dark:border-slate-700/50 p-3 shadow-sm dark:shadow-none">
                <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">{overdueCount}</div>
                <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">Overdue</div>
              </div>
              <div className="bg-white/80 dark:bg-slate-800/60 backdrop-blur-sm rounded-xl border border-slate-200 dark:border-slate-700/50 p-3 shadow-sm dark:shadow-none">
                <div className="text-2xl font-bold text-indigo-600 dark:text-indigo-400">{completionRate}%</div>
                <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">Complete</div>
              </div>
            </div>
          </div>

          {/* Progress Bar */}
          {totalCount > 0 && (
            <div className="mb-6">
              <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 mb-2">
                <span>Progress</span>
                <span>{completedCount} of {totalCount} tasks completed</span>
              </div>
              <div className="h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-500 transition-all duration-500 ease-out"
                  style={{ width: `${completionRate}%` }}
                />
              </div>
            </div>
          )}
        </header>

        {/* Quick Add Form */}
        <form onSubmit={handleCreateTask} className="mb-8 bg-gradient-to-r from-white/90 to-slate-50/90 dark:from-slate-800/80 dark:to-slate-800/60 backdrop-blur-sm rounded-2xl border border-slate-200 dark:border-slate-700/50 p-5 shadow-lg dark:shadow-xl shadow-cyan-500/10 dark:shadow-cyan-500/5">
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1">
                <input
                  type="text"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder="What needs to be done?"
                  className="w-full bg-white dark:bg-slate-900/50 border border-slate-300 dark:border-slate-600/50 rounded-xl py-3 px-4 text-slate-900 dark:text-slate-100 placeholder:text-slate-500 focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500 outline-none transition-all"
                />
              </div>
              <div className="flex gap-2">
                <select
                  value={newTaskCategory}
                  onChange={(e) => setNewTaskCategory(e.target.value as CategoryType)}
                  className="bg-white dark:bg-slate-900/50 border border-slate-300 dark:border-slate-600/50 rounded-xl px-4 py-3 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500 outline-none"
                >
                  <option value="task">✓ Task</option>
                  <option value="reminder">🔔 Reminder</option>
                  <option value="meeting">📅 Meeting</option>
                  <option value="note">📝 Note</option>
                </select>
                <select
                  value={newTaskPriority}
                  onChange={(e) => setNewTaskPriority(e.target.value as PriorityType)}
                  className="bg-white dark:bg-slate-900/50 border border-slate-300 dark:border-slate-600/50 rounded-xl px-4 py-3 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500 outline-none"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </div>
            </div>
            
            {!showQuickAdd && (
              <div className="space-y-3 animate-in fade-in slide-in-from-top-2">
                <textarea
                  value={newTaskContent}
                  onChange={(e) => setNewTaskContent(e.target.value)}
                  placeholder="Add notes or details (optional)"
                  rows={3}
                  className="w-full bg-white dark:bg-slate-900/50 border border-slate-300 dark:border-slate-600/50 rounded-xl py-2.5 px-4 text-slate-900 dark:text-slate-100 placeholder:text-slate-500 focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500 outline-none resize-none transition-all"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1.5">Due Date</label>
                    <ModernCalendar
                      value={newTaskDueDate}
                      onChange={setNewTaskDueDate}
                      placeholder="Due date (optional)"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1.5">Reminder</label>
                    <input
                      type="datetime-local"
                      value={newTaskReminderAt ? formatDate(newTaskReminderAt, "yyyy-MM-dd'T'HH:mm") : ''}
                      onChange={(e) => setNewTaskReminderAt(e.target.value ? parseISO(e.target.value) : null)}
                      className="w-full bg-white dark:bg-slate-900/50 border border-slate-300 dark:border-slate-600/50 rounded-xl py-2.5 px-4 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500 outline-none"
                    />
                  </div>
                </div>
              </div>
            )}
            
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setShowQuickAdd(!showQuickAdd)}
                className="text-sm text-slate-600 dark:text-slate-400 hover:text-cyan-600 dark:hover:text-cyan-400 transition"
              >
                {showQuickAdd ? '➕ More options' : '➖ Less options'}
              </button>
              <button
                type="submit"
                className="bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 text-white px-6 py-3 rounded-xl font-medium text-sm transition-all shadow-lg shadow-cyan-500/25 hover:shadow-xl hover:shadow-cyan-500/30 transform hover:scale-[1.02] active:scale-[0.98]"
              >
                <span className="flex items-center justify-center gap-2">
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  Add Task
                </span>
              </button>
            </div>
          </div>
        </form>

        {/* Search and Filters */}
        <div className="mb-6 space-y-4">
          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tasks..."
              className="w-full bg-white dark:bg-slate-800/60 border border-slate-300 dark:border-slate-700/50 rounded-xl py-2.5 pl-10 pr-4 text-slate-900 dark:text-slate-100 placeholder:text-slate-500 focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500 outline-none"
            />
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 dark:text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
          
          <div className="flex flex-wrap gap-2">
            {/* Status Filter */}
            <div className="flex gap-2 bg-slate-100/80 dark:bg-slate-800/40 backdrop-blur-sm rounded-xl p-1 border border-slate-300 dark:border-slate-700/50">
              <button
                onClick={() => setFilter('upcoming')}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all ${
                  filter === 'upcoming'
                    ? 'bg-gradient-to-r from-cyan-500/20 to-blue-500/20 text-cyan-400 border border-cyan-500/30'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Upcoming
              </button>
              <button
                onClick={() => setFilter('completed')}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all ${
                  filter === 'completed'
                    ? 'bg-gradient-to-r from-emerald-500/20 to-green-500/20 text-emerald-400 border border-emerald-500/30'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Completed
              </button>
              <button
                onClick={() => setFilter('all')}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all ${
                  filter === 'all'
                    ? 'bg-gradient-to-r from-indigo-500/20 to-purple-500/20 text-indigo-400 border border-indigo-500/30'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                All
              </button>
            </div>
            
            {/* Category Filter */}
            <div className="flex gap-2 bg-slate-100/80 dark:bg-slate-800/40 backdrop-blur-sm rounded-xl p-1 border border-slate-300 dark:border-slate-700/50">
              {(['all', 'task', 'reminder', 'meeting', 'note'] as CategoryType[]).map(cat => (
                <button
                  key={cat}
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all ${
                    categoryFilter === cat
                      ? 'bg-slate-700/50 text-cyan-400 border border-cyan-500/30'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {cat === 'all' ? 'All' : `${CATEGORY_ICONS[cat]} ${cat}`}
                </button>
              ))}
            </div>
            
            {/* Priority Filter */}
            <div className="flex gap-2 bg-slate-100/80 dark:bg-slate-800/40 backdrop-blur-sm rounded-xl p-1 border border-slate-300 dark:border-slate-700/50">
              {(['all', 'low', 'medium', 'high'] as PriorityType[]).map(pri => (
                <button
                  key={pri}
                  onClick={() => setPriorityFilter(pri)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all ${
                    priorityFilter === pri
                      ? 'bg-slate-700/50 text-cyan-400 border border-cyan-500/30'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {pri === 'all' ? 'All' : pri.charAt(0).toUpperCase() + pri.slice(1)}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Task List */}
        {loading ? (
          <div className="text-center py-16">
            <div className="inline-block animate-spin rounded-full h-10 w-10 border-4 border-slate-300 dark:border-slate-700 border-t-cyan-500 dark:border-t-cyan-400"></div>
            <p className="mt-4 text-slate-600 dark:text-slate-400">Loading your tasks...</p>
          </div>
        ) : filteredTasks.length === 0 ? (
          <div className="text-center py-16 bg-gradient-to-br from-slate-100/80 to-white/80 dark:from-slate-800/40 dark:to-slate-800/20 rounded-2xl border border-slate-200 dark:border-slate-700/50 backdrop-blur-sm">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-br from-cyan-500/20 to-blue-500/20 mb-4">
              <svg className="h-10 w-10 text-cyan-600 dark:text-cyan-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h3 className="text-xl font-semibold text-slate-800 dark:text-slate-200 mb-2">
              {filter === 'completed' ? 'No completed tasks yet' : filter === 'upcoming' ? 'All caught up! 🎉' : 'No tasks found'}
            </h3>
            <p className="text-slate-600 dark:text-slate-400 max-w-sm mx-auto">
              {searchQuery ? 'Try adjusting your search or filters' : 'Add your first task above to get started'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredTasks.map((task, index) => (
              <div
                key={task.id}
                className={`bg-gradient-to-br from-white/90 to-slate-50/90 dark:from-slate-800/80 dark:to-slate-800/60 backdrop-blur-sm rounded-xl border ${
                  task.completed
                    ? 'border-slate-200 dark:border-slate-700/50 opacity-75'
                    : 'border-slate-200 dark:border-slate-700/50 hover:border-cyan-500/30 hover:shadow-lg hover:shadow-cyan-500/10 dark:hover:shadow-cyan-500/5'
                } transition-all duration-300 ${
                  justCompletedId === task.id ? 'ring-2 ring-emerald-400 ring-offset-2 scale-[1.02] shadow-lg shadow-emerald-500/20 animate-pulse' : ''
                }`}
                style={{ animationDelay: `${index * 50}ms` }}
              >
                {editingId === task.id ? (
                  <div className="p-5 space-y-4">
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full bg-white dark:bg-slate-900/70 border border-slate-300 dark:border-slate-600 rounded-xl py-2.5 px-4 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500 outline-none transition-all"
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
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <select
                        value={editCategory}
                        onChange={(e) => setEditCategory(e.target.value as CategoryType)}
                        className="bg-white dark:bg-slate-900/70 border border-slate-300 dark:border-slate-600 rounded-xl px-3 py-2 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500 outline-none"
                      >
                        <option value="task">✓ Task</option>
                        <option value="reminder">🔔 Reminder</option>
                        <option value="meeting">📅 Meeting</option>
                        <option value="note">📝 Note</option>
                      </select>
                      <select
                        value={editPriority}
                        onChange={(e) => setEditPriority(e.target.value as PriorityType)}
                        className="bg-white dark:bg-slate-900/70 border border-slate-300 dark:border-slate-600 rounded-xl px-3 py-2 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500 outline-none"
                      >
                        <option value="low">Low</option>
                        <option value="medium">Medium</option>
                        <option value="high">High</option>
                      </select>
                      <ModernCalendar
                        value={editDueDate}
                        onChange={setEditDueDate}
                        placeholder="Due date"
                      />
                      <input
                        type="datetime-local"
                        value={editReminderAt ? formatDate(editReminderAt, "yyyy-MM-dd'T'HH:mm") : ''}
                        onChange={(e) => setEditReminderAt(e.target.value ? parseISO(e.target.value) : null)}
                        className="bg-slate-900/70 border border-slate-600 rounded-xl px-3 py-2 text-slate-100 focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500 outline-none text-sm"
                      />
                    </div>
                    <div className="flex gap-2 justify-end">
                      <button
                        onClick={cancelEdit}
                        className="px-4 py-2 text-sm text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 transition"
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
                ) : (
                  <div className="p-5">
                    <div className="flex items-start gap-4">
                      <div className="relative">
                        <button
                          onClick={() => toggleComplete(task)}
                          disabled={completingId === task.id}
                          className={`mt-0.5 flex-shrink-0 h-6 w-6 rounded-lg border-2 transition-all duration-300 ${
                            (task.completed || justCompletedId === task.id)
                              ? 'bg-gradient-to-br from-emerald-500 to-green-500 border-emerald-500 shadow-lg shadow-emerald-500/30'
                              : 'border-slate-400 dark:border-slate-500 hover:border-cyan-500 dark:hover:border-cyan-400 hover:bg-cyan-50 dark:hover:bg-cyan-500/10'
                          } ${completingId === task.id ? 'animate-pulse' : ''} ${
                            justCompletedId === task.id ? 'animate-bounce scale-110 ring-2 ring-emerald-400 ring-offset-2' : ''
                          }`}
                        >
                          {(task.completed || justCompletedId === task.id) && (
                            <svg className="h-full w-full text-white p-0.5" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                            </svg>
                          )}
                        </button>
                        {justCompletedId === task.id && (
                          <div className="absolute -top-10 left-1/2 transform -translate-x-1/2 pointer-events-none z-50">
                            <div className="bg-emerald-500 text-white text-xs font-semibold px-3 py-1.5 rounded-full shadow-xl whitespace-nowrap animate-bounce">
                              ✓ Completed!
                            </div>
                            {/* Confetti effect */}
                            <div className="absolute inset-0 pointer-events-none">
                              {[...Array(6)].map((_, i) => (
                                <div
                                  key={i}
                                  className="absolute w-1.5 h-1.5 bg-emerald-400 rounded-full animate-ping"
                                  style={{
                                    left: `${50 + (i - 3) * 15}%`,
                                    animationDelay: `${i * 0.1}s`,
                                    animationDuration: '1s',
                                  }}
                                />
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <span className={`text-sm px-2 py-0.5 rounded-lg border ${CATEGORY_COLORS[task.category as keyof typeof CATEGORY_COLORS] || CATEGORY_COLORS.task}`}>
                                {CATEGORY_ICONS[task.category as keyof typeof CATEGORY_ICONS] || '✓'} {task.category || 'task'}
                              </span>
                              <span className={`text-xs px-2 py-0.5 rounded-lg ${PRIORITY_COLORS[task.priority as keyof typeof PRIORITY_COLORS] || PRIORITY_COLORS.medium}`}>
                                {task.priority || 'medium'}
                              </span>
                            </div>
                            <h3 className={`font-semibold text-lg ${task.completed ? 'line-through text-slate-500 dark:text-slate-500' : 'text-slate-900 dark:text-slate-100'}`}>
                              {task.title}
                            </h3>
                            {task.content && (
                              <p className={`mt-2 text-sm leading-relaxed ${task.completed ? 'text-slate-500 dark:text-slate-600' : 'text-slate-600 dark:text-slate-400'}`}>
                                {task.content}
                              </p>
                            )}
                            <div className="flex flex-wrap items-center gap-2 mt-3">
                              {task.dueDate && (
                                <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all ${getDueDateBadgeClass(task.dueDate, task.completed)}`}>
                                  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                  </svg>
                                  <span className={getDueDateClass(task.dueDate, task.completed)}>
                                    {getDueDateLabel(task.dueDate)}
                                  </span>
                                </div>
                              )}
                              {task.reminderAt && (
                                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border bg-amber-500/20 text-amber-400 border-amber-500/30 text-xs font-medium">
                                  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                                  </svg>
                                  <span>{formatDate(parseISO(task.reminderAt), 'MMM d, h:mm a')}</span>
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 flex-shrink-0">
                            {!task.completed && (
                              <button
                                onClick={() => startEdit(task)}
                                className="p-2 text-slate-600 dark:text-slate-400 hover:text-cyan-600 dark:hover:text-cyan-400 hover:bg-cyan-50 dark:hover:bg-cyan-500/10 rounded-lg transition-all"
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
                              className={`p-2 text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-lg transition-all ${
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
