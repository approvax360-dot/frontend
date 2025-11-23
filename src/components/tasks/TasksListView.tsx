import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useColumnStore } from '../../stores/columnStore';
import { useFilterStore } from '../../stores/filterStore';
import { useProjectStore } from '../../stores/projectStore';
import { useAuth } from '../../contexts/AuthContext';
import TasksToolbar from './TasksToolbar';
import TaskRow from './TaskRow';
import api from '../../services/api';

const cn = (...classes: Array<string | false | null | undefined>) =>
  classes.filter(Boolean).join(' ');

interface Task {
  id: string;
  title: string;
  description?: string;
  status: string;
  approvalStatus?: string;
  approvalType?: string;
  flag?: string;
  startDate?: string;
  dueDate?: string;
  updatedAt: string;
  assignee?: {
    id: string;
    name: string;
    email: string;
  };
  creator?: {
    id: string;
    name: string;
    email: string;
  };
  project?: {
    id: string;
    name: string;
  };
  latestComment?: {
    id: string;
    content: string;
    createdAt: string;
    user: {
      id: string;
      name: string;
      email: string;
    };
  } | null;
}

interface User {
  id: string;
  name: string;
  email: string;
}

interface TasksListViewProps {
  showColumnsButton?: boolean;
}

const TasksListView = ({ showColumnsButton = true }: TasksListViewProps) => {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  const { columns } = useColumnStore();
  const filters = useFilterStore();
  const { selectedProjectId, selectedFolderId } = useProjectStore();
  const { user } = useAuth();
  const [mobileTab, setMobileTab] = useState<'all' | 'open' | 'in_progress' | 'pending_approval' | 'completed' | 'rejected'>('all');
  const [meMode, setMeMode] = useState(() => {
    const saved = localStorage.getItem('taskflow-me-mode');
    return saved === 'true';
  });
  const navigate = useNavigate();

  // Fetch tasks and users
  const fetchData = async () => {
    try {
      setLoading(true);
      
      // Build query params based on selected folder/project
      const params: any = {};
      if (selectedFolderId) {
        params.folderId = selectedFolderId; // Folder implies project
      } else if (selectedProjectId && selectedProjectId !== 'all') {
        params.projectId = selectedProjectId;
      }
      
      const [tasksRes, usersRes] = await Promise.all([
        api.get('/tasks', { params }),
        api.get('/users'),
      ]);
      
      // Handle response - check if data is array or wrapped (same as TasksTableView)
      const tasksData = Array.isArray(tasksRes.data) ? tasksRes.data : (tasksRes.data?.tasks || tasksRes.data || []);
      const usersData = Array.isArray(usersRes.data) ? usersRes.data : (usersRes.data?.users || usersRes.data || []);
      
      setTasks(tasksData);
      setUsers(usersData);
    } catch (error) {
      console.error('Failed to fetch data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    
    // Refresh when window regains focus (user comes back from another tab/window)
    const handleFocus = () => {
      fetchData();
    };
    
    // Refresh when page becomes visible (user switches back to tab)
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        fetchData();
      }
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [selectedProjectId, selectedFolderId]); // Refetch when selection changes

  // Apply filters
  const filteredTasks = useMemo(() => {
    let result = [...tasks];

    // Me Mode filter - show only tasks assigned to or created by current user
    if (meMode && user) {
      result = result.filter(
        (task) =>
          task.assignee?.id === user.id || 
          task.creator?.id === user.id
      );
    }

    // Search filter
    if (filters.searchQuery) {
      const query = filters.searchQuery.toLowerCase();
      result = result.filter(
        (task) =>
          task.title.toLowerCase().includes(query) ||
          task.description?.toLowerCase().includes(query) ||
          task.assignee?.name.toLowerCase().includes(query)
      );
    }

    // Status filter
    if (filters.selectedStatuses.length > 0) {
      result = result.filter((task) =>
        filters.selectedStatuses.includes(task.status)
      );
    }

    // Assignee filter
    if (filters.selectedAssignees.length > 0) {
      result = result.filter((task) =>
        task.assignee ? filters.selectedAssignees.includes(task.assignee.id) : false
      );
    }

    // Flag filter
    if (filters.selectedFlags.length > 0) {
      result = result.filter((task) =>
        task.flag ? filters.selectedFlags.includes(task.flag as any) : false
      );
    }

    // Date filters
    if (filters.startDateFrom) {
      result = result.filter(
        (task) => task.startDate && task.startDate >= filters.startDateFrom!
      );
    }
    if (filters.startDateTo) {
      result = result.filter(
        (task) => task.startDate && task.startDate <= filters.startDateTo!
      );
    }
    if (filters.dueDateFrom) {
      result = result.filter(
        (task) => task.dueDate && task.dueDate >= filters.dueDateFrom!
      );
    }
    if (filters.dueDateTo) {
      result = result.filter(
        (task) => task.dueDate && task.dueDate <= filters.dueDateTo!
      );
    }

    return result;
  }, [tasks, filters, meMode, user]);


  // Defensive check: ensure columns is an array before filtering
  const visibleColumns = useMemo(() => {
    if (!Array.isArray(columns)) {
      console.warn('[TasksListView] columns is not an array:', columns);
      return [];
    }
    return columns.filter((c) => c && c.visible !== false).sort((a, b) => (a.order || 0) - (b.order || 0));
  }, [columns]);

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-center">
          <div className="mb-4 h-12 w-12 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent mx-auto" />
          <p className="text-slate-600 dark:text-slate-400">Loading tasks...</p>
        </div>
      </div>
    );
  }

  const toggleMeMode = () => {
    const newMode = !meMode;
    setMeMode(newMode);
    localStorage.setItem('taskflow-me-mode', String(newMode));
  };

  return (
    <div className="flex h-full flex-col bg-slate-50 dark:bg-gradient-to-br dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <div className="sticky top-0 z-20 border-b border-slate-200 dark:border-cyan-500/20 bg-white/80 dark:bg-slate-950/80 backdrop-blur-xl">
        <TasksToolbar
          users={users}
          showColumnsButton={showColumnsButton}
          meMode={meMode}
          onToggleMeMode={toggleMeMode}
          onRefresh={fetchData}
          isLoading={loading}
        />
      </div>

      {/* Scrollable content area */}
      <div className="flex-1 overflow-hidden bg-transparent">
        {/* Mobile: Tabs view (no horizontal scroll) */}
      <div className="px-4 pb-3 sm:hidden">
        <div className="rounded-2xl border border-slate-200 dark:border-cyan-500/25 bg-white dark:bg-slate-900/70 p-2 shadow-[0_0_25px_rgba(8,145,178,0.35)] backdrop-blur-xl">
          <div className="flex flex-wrap gap-2">
            {[
              { key: 'all', label: 'All' },
              { key: 'pending_approval', label: 'Pending' },
              { key: 'in_progress', label: 'In Progress' },
              { key: 'open', label: 'Open' },
              { key: 'completed', label: 'Completed' },
              { key: 'rejected', label: 'Rejected' },
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setMobileTab(tab.key as any)}
                className={`flex-1 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  mobileTab === (tab.key as any)
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Desktop/Tablet: Single scrollable container for header and body */}
      <div className="hidden flex-1 flex-col sm:flex overflow-hidden">
        <div className="flex-1 overflow-auto">
          {/* Container with min-width for horizontal scrolling */}
          <div className="min-w-full w-fit rounded-3xl border border-slate-200 dark:border-cyan-500/20 bg-white dark:bg-slate-900/70 shadow-lg dark:shadow-[0_0_40px_rgba(8,145,178,0.35)] backdrop-blur-xl">
            {/* Header - sticky vertically, scrolls horizontally with content */}
            <div className="sticky top-0 z-10 border-b border-slate-200 dark:border-cyan-500/30 bg-white dark:bg-slate-950/80 backdrop-blur-xl">
              <div className="flex items-center px-4 py-3">
                {visibleColumns.map((column, index) => {
                  // Use listWidth if available, otherwise fall back to width
                  const columnWidth = column.listWidth ?? column.width;
                  const isLast = index === visibleColumns.length - 1;
                  const isProjectColumn = column.key === 'project';
                  return (
                    <div
                      key={column.key}
                      style={{ 
                        width: columnWidth, 
                        minWidth: columnWidth, 
                        maxWidth: columnWidth,
                        ...(isProjectColumn ? { 
                          position: 'sticky', 
                          left: 0, 
                          zIndex: 11
                        } : {})
                      }}
                      className={cn(
                        'px-3 text-left text-xs font-semibold text-slate-700 dark:text-cyan-300/90 uppercase tracking-wider flex-shrink-0',
                        !isLast && 'border-r border-slate-200 dark:border-[#1E2A38]',
                        isProjectColumn && 'sticky left-0 z-10 bg-white dark:bg-[#0F1A2A]'
                      )}
                    >
                      {column.label}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Table body - scrolls horizontally with header */}
            {filteredTasks.length === 0 ? (
              <div className="flex h-full items-center justify-center" style={{ minHeight: '400px' }}>
                <div className="text-center">
                  <svg
                    className="mx-auto h-16 w-16 text-slate-400"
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
                  <h3 className="mt-2 text-sm font-medium text-slate-900 dark:text-slate-100">No tasks</h3>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    {filters.searchQuery || Object.keys(filters).some((k) => k !== 'searchQuery' && filters[k as keyof typeof filters])
                      ? 'No tasks match your filters.'
                      : 'Get started by creating a new task.'}
                  </p>
                </div>
              </div>
            ) : (
              <div>
                {filteredTasks.map((task) => (
                  <TaskRow key={task.id} task={task} columns={visibleColumns} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile: Card list */}
      <div className="flex-1 overflow-auto px-4 sm:hidden">
        {(() => {
          const tabFiltered =
            mobileTab === 'all'
              ? filteredTasks
              : filteredTasks.filter((t) => t.status === mobileTab);
          if (tabFiltered.length === 0) {
            return (
              <div className="flex h-full items-center justify-center">
                <div className="text-center">
                  <div className="mx-auto mb-4 h-12 w-12 rounded-full border-4 border-indigo-600 border-t-transparent animate-spin" />
                  <p className="text-slate-500 dark:text-slate-400">No tasks</p>
                </div>
              </div>
            );
          }
          return (
            <div className="space-y-3 pb-4">
              {tabFiltered.map((task) => (
                <button
                  key={task.id}
                  onClick={() => navigate(`/tasks/${task.id}`)}
                  className="w-full rounded-xl border border-slate-200 bg-white p-3 text-left shadow-sm transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700/60"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 line-clamp-2">
                        {task.title}
                      </h3>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                        {task.description || '—'}
                      </p>
                    </div>
                    <span className="whitespace-nowrap rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold tracking-wide text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300">
                      {task.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  {task.latestComment && (
                    <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-700/50">
                      <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                        {task.latestComment.content}
                      </p>
                      <p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">
                        {task.latestComment.user.name} • {(() => {
                          try {
                            const date = new Date(task.latestComment!.createdAt);
                            return isNaN(date.getTime()) ? '—' : date.toLocaleDateString();
                          } catch {
                            return '—';
                          }
                        })()}
                      </p>
                    </div>
                  )}
                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-300">
                    <div>
                      <span className="text-slate-400">Assignee</span>
                      <div className="font-medium">{task.assignee?.name ?? '—'}</div>
                    </div>
                    <div className="text-right">
                      <span className="text-slate-400">Due</span>
                      <div className="font-medium">
                        {task.dueDate ? (() => {
                          try {
                            const date = new Date(task.dueDate);
                            return isNaN(date.getTime()) ? '—' : date.toLocaleDateString();
                          } catch {
                            return '—';
                          }
                        })() : '—'}
                      </div>
                    </div>
                    {task.flag && task.flag !== 'NONE' && (
                      <div>
                        <span className="text-slate-400">Flag</span>
                        <div className="font-medium">{task.flag.replace(/_/g, ' ')}</div>
                      </div>
                    )}
                  </div>
                </button>
              ))}
            </div>
          );
        })()}
      </div>
      </div>

      {/* Footer with count */}
      <div className="border-t border-slate-200 bg-white px-4 py-2 dark:border-slate-700 dark:bg-slate-800">
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Showing {filteredTasks.length} of {tasks.length} tasks
        </p>
      </div>
    </div>
  );
};

export default TasksListView;

