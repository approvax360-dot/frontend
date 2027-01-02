import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { format, isPast, isToday, startOfWeek, endOfWeek, startOfMonth, endOfMonth } from 'date-fns';
import { useProjectStore } from '../stores/projectStore';
import ListSortControl from '../components/lists/ListSortControl';
import { useListSort } from '../hooks/useListSort';
import { sortByTime, timeOf } from '../utils/listSort';

interface Task {
  id: string;
  title: string;
  status: string;
  creator: { name: string };
  assignee?: { id: string; name: string; email: string };
  department?: { name: string };
  project?: { id: string; name: string; color?: string } | null;
  folder?: { id: string; name: string; color?: string } | null;
  dueDate?: string | null;
  createdAt: string;
}

interface WaitingOnItem {
  id: string;
  forwardedAt: string;
  task: Task;
  toUser: { id: string; name: string; email: string };
}

const WaitingOn = () => {
  const navigate = useNavigate();
  const { projects, fetchProjects } = useProjectStore();
  const [waitingOnTasks, setWaitingOnTasks] = useState<WaitingOnItem[]>([]);
  const { order: waitingOrder } = useListSort('waiting-on');
  const [loading, setLoading] = useState(true);
  
  // Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProject, setSelectedProject] = useState<string>('all');
  const [selectedAssignee, setSelectedAssignee] = useState<string>('all');
  const [datePreset, setDatePreset] = useState<'all' | 'today' | 'week' | 'month' | 'overdue' | 'custom'>('all');
  const [customDateFrom, setCustomDateFrom] = useState<string>('');
  const [customDateTo, setCustomDateTo] = useState<string>('');
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    fetchProjects();
    fetchWaitingOnTasks();
  }, []);

  const fetchWaitingOnTasks = async () => {
    try {
      const response = await api.get('/tasks/waiting-on');
      setWaitingOnTasks(response.data);
    } catch (error) {
      console.error('Error fetching waiting on tasks:', error);
      alert('Failed to load waiting on tasks');
    } finally {
      setLoading(false);
    }
  };

  // Get unique assignees from tasks
  const uniqueAssignees = useMemo(() => {
    const assignees = new Map<string, { id: string; name: string; email: string }>();
    waitingOnTasks.forEach((item) => {
      if (item.task.assignee) {
        assignees.set(item.task.assignee.id, item.task.assignee);
      }
      if (item.toUser) {
        assignees.set(item.toUser.id, item.toUser);
      }
    });
    return Array.from(assignees.values());
  }, [waitingOnTasks]);

  // Calculate date range based on preset
  const getDateRange = useMemo(() => {
    const now = new Date();
    switch (datePreset) {
      case 'today':
        const todayStr = format(now, 'yyyy-MM-dd');
        return { from: todayStr, to: todayStr };
      case 'week':
        return {
          from: format(startOfWeek(now, { weekStartsOn: 1 }), 'yyyy-MM-dd'),
          to: format(endOfWeek(now, { weekStartsOn: 1 }), 'yyyy-MM-dd'),
        };
      case 'month':
        return {
          from: format(startOfMonth(now), 'yyyy-MM-dd'),
          to: format(endOfMonth(now), 'yyyy-MM-dd'),
        };
      case 'custom':
        return { from: customDateFrom, to: customDateTo };
      default:
        return { from: '', to: '' };
    }
  }, [datePreset, customDateFrom, customDateTo]);

  // Count active filters
  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (searchQuery) count++;
    if (selectedProject !== 'all') count++;
    if (selectedAssignee !== 'all') count++;
    if (datePreset !== 'all') count++;
    return count;
  }, [searchQuery, selectedProject, selectedAssignee, datePreset]);

  // Filter tasks
  const filteredTasks = useMemo(() => {
    const filtered = waitingOnTasks.filter((item) => {
      // Search filter
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        if (!item.task.title.toLowerCase().includes(query)) {
          return false;
        }
      }

      // Project filter
      if (selectedProject !== 'all') {
        if (!item.task.project || item.task.project.id !== selectedProject) {
          return false;
        }
      }

      // Assignee filter
      if (selectedAssignee !== 'all') {
        const assigneeId = item.task.assignee?.id || item.toUser?.id;
        if (assigneeId !== selectedAssignee) {
          return false;
        }
      }

      // Date filter
      if (item.task.dueDate) {
        const dueDate = new Date(item.task.dueDate);
        
        if (datePreset === 'overdue') {
          if (!isPast(dueDate) || isToday(dueDate)) {
            return false;
          }
        } else if (datePreset !== 'all') {
          const { from, to } = getDateRange;
          
          if (from) {
            const fromDate = new Date(from);
            if (dueDate < fromDate) return false;
          }
          
          if (to) {
            const toDate = new Date(to);
            toDate.setHours(23, 59, 59, 999);
            if (dueDate > toDate) return false;
          }
        }
      } else if (datePreset === 'overdue' || (datePreset !== 'all' && datePreset !== 'custom')) {
        // If filtering by date but task has no due date, exclude it
        return false;
      }

      return true;
    });
    return sortByTime(filtered, waitingOrder, (item) => timeOf(item.forwardedAt, item.task.createdAt));
  }, [waitingOnTasks, searchQuery, selectedProject, selectedAssignee, datePreset, getDateRange, waitingOrder]);

  const clearAllFilters = () => {
    setSearchQuery('');
    setSelectedProject('all');
    setSelectedAssignee('all');
    setDatePreset('all');
    setCustomDateFrom('');
    setCustomDateTo('');
  };

  const getStatusBadge = (status: string) => {
    const badges: Record<string, string> = {
      open: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
      in_progress: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
      pending_approval: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300',
      approved: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
      rejected: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
      completed: 'bg-slate-100 text-slate-700 dark:bg-slate-800/60 dark:text-slate-300',
    };
    return (
      <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${badges[status] || badges.completed}`}>
        {status.replace(/_/g, ' ').toUpperCase()}
      </span>
    );
  };

  const isOverdue = (dueDate: string | null | undefined): boolean => {
    if (!dueDate) return false;
    const due = new Date(dueDate);
    return isPast(due) && !isToday(due);
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center bg-slate-50 dark:bg-slate-900">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-indigo-400 border-t-transparent" />
          <p className="text-sm text-slate-500 dark:text-slate-300">Loading forwarded tasks…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-slate-50 dark:bg-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-3 py-3 sm:gap-4 sm:px-6 sm:py-4">
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-wide text-slate-400 dark:text-slate-500">
                Delegated Work
              </p>
              <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-100 sm:text-xl">
                Waiting On
              </h1>
              <p className="mt-1 hidden text-sm text-slate-500 dark:text-slate-400 sm:block">
                Tasks you've forwarded to others — track their progress here
              </p>
            </div>
            
            <div className="flex items-center gap-2">
            <ListSortControl tabId="waiting-on" />
            {/* Filter Toggle Button */}
            <button
              onClick={() => setShowFilters(!showFilters)}
              className="relative flex shrink-0 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 sm:px-4"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
              </svg>
              Filters
              {activeFilterCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-xs font-semibold text-white">
                  {activeFilterCount}
                </span>
              )}
            </button>
            </div>
          </div>

          {/* Search Bar - Always Visible */}
          <div>
            <div className="relative">
              <svg
                className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tasks..."
                className="w-full rounded-lg border border-slate-300 bg-white pl-10 pr-4 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                >
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>
          </div>

          {/* Collapsible Filter Panel */}
          {showFilters && (
            <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
              <div className="space-y-4">
                {/* Active Filters Chips */}
                {activeFilterCount > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pb-3 border-b border-slate-200 dark:border-slate-700">
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Active:</span>
                    {searchQuery && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-medium text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-300">
                        Search: {searchQuery}
                        <button onClick={() => setSearchQuery('')} className="hover:text-indigo-600 dark:hover:text-indigo-400">
                          ×
                        </button>
                      </span>
                    )}
                    {selectedProject !== 'all' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-800 dark:bg-blue-900/30 dark:text-blue-300">
                        Project: {projects.find(p => p.id === selectedProject)?.name}
                        <button onClick={() => setSelectedProject('all')} className="hover:text-blue-600 dark:hover:text-blue-400">
                          ×
                        </button>
                      </span>
                    )}
                    {selectedAssignee !== 'all' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-800 dark:bg-green-900/30 dark:text-green-300">
                        Assignee: {uniqueAssignees.find(a => a.id === selectedAssignee)?.name}
                        <button onClick={() => setSelectedAssignee('all')} className="hover:text-green-600 dark:hover:text-green-400">
                          ×
                        </button>
                      </span>
                    )}
                    {datePreset !== 'all' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-purple-100 px-2.5 py-0.5 text-xs font-medium text-purple-800 dark:bg-purple-900/30 dark:text-purple-300">
                        Date: {datePreset === 'custom' ? 'Custom' : datePreset.charAt(0).toUpperCase() + datePreset.slice(1)}
                        <button onClick={() => setDatePreset('all')} className="hover:text-purple-600 dark:hover:text-purple-400">
                          ×
                        </button>
                      </span>
                    )}
                    <button
                      onClick={clearAllFilters}
                      className="ml-auto text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                    >
                      Clear all
                    </button>
                  </div>
                )}

                {/* Filter Controls */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {/* Project Filter */}
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Project
                    </label>
                    <select
                      value={selectedProject}
                      onChange={(e) => setSelectedProject(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                    >
                      <option value="all">All Projects</option>
                      {projects.filter((p) => p.id !== 'all').map((project) => (
                        <option key={project.id} value={project.id}>
                          {project.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Assignee Filter */}
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Assignee
                    </label>
                    <select
                      value={selectedAssignee}
                      onChange={(e) => setSelectedAssignee(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                    >
                      <option value="all">All Assignees</option>
                      {uniqueAssignees.map((assignee) => (
                        <option key={assignee.id} value={assignee.id}>
                          {assignee.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Date Preset Filter */}
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Due Date
                    </label>
                    <div className="space-y-2">
                      <select
                        value={datePreset}
                        onChange={(e) => setDatePreset(e.target.value as any)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                      >
                        <option value="all">All Dates</option>
                        <option value="today">Today</option>
                        <option value="week">This Week</option>
                        <option value="month">This Month</option>
                        <option value="overdue">Overdue</option>
                        <option value="custom">Custom Range</option>
                      </select>
                      
                      {datePreset === 'custom' && (
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="date"
                            value={customDateFrom}
                            onChange={(e) => setCustomDateFrom(e.target.value)}
                            placeholder="From"
                            className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                          />
                          <input
                            type="date"
                            value={customDateTo}
                            onChange={(e) => setCustomDateTo(e.target.value)}
                            placeholder="To"
                            className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 overflow-y-auto px-3 py-4 sm:px-6 sm:py-6">
        {filteredTasks.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-slate-700 dark:bg-slate-800 sm:p-12">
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
                d="M13 7l5 5m0 0l-5 5m5-5H6"
              />
            </svg>
            <h3 className="mt-2 text-sm font-medium text-slate-900 dark:text-slate-100">
              {waitingOnTasks.length === 0 ? 'No forwarded tasks' : 'No tasks match your filters'}
            </h3>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {waitingOnTasks.length === 0
                ? "You haven't forwarded any tasks yet."
                : 'Try adjusting your filter criteria.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3 sm:space-y-4">
            {filteredTasks.map((item) => (
              <div
                key={item.id}
                onClick={() => navigate(`/tasks/${item.task.id}`)}
                className="cursor-pointer overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md dark:border-slate-700 dark:bg-slate-800 sm:rounded-2xl"
              >
                <div className="px-3.5 py-3.5 sm:px-6 sm:py-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex-1 min-w-0">
                      {/* Task Title with Status Badge */}
                      <div className="flex flex-wrap items-center gap-2">
                        {getStatusBadge(item.task.status)}
                        <h3 className="text-base font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300 sm:text-lg">
                          {item.task.title}
                        </h3>
                      </div>

                      {/* Task Details */}
                      <div className="mt-2.5 space-y-1.5 text-sm sm:mt-3">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-slate-600 dark:text-slate-300">
                          <svg
                            className="h-4 w-4 flex-shrink-0 text-slate-400"
                            fill="currentColor"
                            viewBox="0 0 20 20"
                          >
                            <path
                              fillRule="evenodd"
                              d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z"
                              clipRule="evenodd"
                            />
                          </svg>
                          <span>
                            Waiting on <strong>{item.toUser.name}</strong>
                          </span>
                          <span className="hidden text-slate-400 sm:inline">•</span>
                          <span className="hidden truncate text-slate-500 dark:text-slate-400 sm:inline">
                            {item.toUser.email}
                          </span>
                        </div>

                        {/* Project, Folder, and Department in one line */}
                        {(item.task.project || item.task.folder || item.task.department) && (
                          <div className="flex flex-wrap items-center gap-1.5 text-slate-600 dark:text-slate-300">
                            <svg
                              className="h-4 w-4 flex-shrink-0 text-slate-400"
                              fill="currentColor"
                              viewBox="0 0 20 20"
                            >
                              <path
                                fillRule="evenodd"
                                d="M4 4a2 2 0 012-2h8a2 2 0 012 2v12a1 1 0 110 2h-3a1 1 0 01-1-1v-2a1 1 0 00-1-1H9a1 1 0 00-1 1v2a1 1 0 01-1 1H4a1 1 0 110-2V4zm3 1h2v2H7V5zm2 4H7v2h2V9zm2-4h2v2h-2V5zm2 4h-2v2h2V9z"
                                clipRule="evenodd"
                              />
                            </svg>
                            {item.task.project && (
                              <>
                                <span
                                  className="inline-block h-2 w-2 rounded-full flex-shrink-0"
                                  style={{ backgroundColor: item.task.project.color || '#6366f1' }}
                                />
                                <span className="text-sm">{item.task.project.name}</span>
                              </>
                            )}
                            {item.task.folder && (
                              <>
                                {item.task.project && <span className="text-slate-400">,</span>}
                                <span className="text-sm">{item.task.folder.name}</span>
                              </>
                            )}
                            {item.task.department && (
                              <>
                                {(item.task.project || item.task.folder) && <span className="text-slate-400">,</span>}
                                <span className="text-sm">{item.task.department.name}</span>
                              </>
                            )}
                          </div>
                        )}

                        {/* Due Date — chip so it stays visible on narrow screens */}
                        {item.task.dueDate && (
                          <div className="pt-0.5">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${
                                isOverdue(item.task.dueDate)
                                  ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300'
                                  : 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300'
                              }`}
                            >
                              <svg
                                className="h-3.5 w-3.5 flex-shrink-0"
                                fill="none"
                                viewBox="0 0 24 24"
                                stroke="currentColor"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                  d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                                />
                              </svg>
                              Due {format(new Date(item.task.dueDate), 'dd/MM/yyyy')}
                              {isOverdue(item.task.dueDate) ? ' · Overdue' : ''}
                            </span>
                          </div>
                        )}

                        <div className="flex items-center text-slate-600 dark:text-slate-300">
                          <svg
                            className="mr-2 h-4 w-4 flex-shrink-0 text-slate-400"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                            />
                          </svg>
                          Forwarded on{' '}
                          <strong className="ml-1">
                            {format(new Date(item.forwardedAt), 'MMM dd, yyyy')}
                          </strong>
                          <span className="ml-2 text-slate-400">
                            at {format(new Date(item.forwardedAt), 'HH:mm')}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* View Button */}
                    <div className="flex-shrink-0">
                      <button
                        onClick={() => navigate(`/tasks/${item.task.id}`)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-medium text-indigo-700 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-100 dark:border-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300"
                      >
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                          />
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                          />
                        </svg>
                        View Task
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};

export default WaitingOn;
