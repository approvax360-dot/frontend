import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useColumnStore } from '../../stores/columnStore';
import { useFilterStore } from '../../stores/filterStore';
import { useProjectStore } from '../../stores/projectStore';
import { useAuth } from '../../contexts/AuthContext';
import TasksToolbar from './TasksToolbar';
import TaskRow from './TaskRow';
import StickyHorizontalScrollbar from './StickyHorizontalScrollbar';
import api from '../../services/api';

const cn = (...classes: Array<string | false | null | undefined>) =>
  classes.filter(Boolean).join(' ');

// Helper function to generate page numbers with ellipsis
const getPageNumbers = (currentPage: number, totalPages: number): (number | string)[] => {
  const pages: (number | string)[] = [];
  const maxVisible = 7; // Show max 7 page numbers
  
  if (totalPages <= maxVisible) {
    // Show all pages if total is less than max
    for (let i = 1; i <= totalPages; i++) {
      pages.push(i);
    }
  } else {
    // Always show first page
    pages.push(1);
    
    if (currentPage <= 4) {
      // Near the start: 1, 2, 3, 4, 5, ..., last
      for (let i = 2; i <= 5; i++) {
        pages.push(i);
      }
      pages.push('...');
      pages.push(totalPages);
    } else if (currentPage >= totalPages - 3) {
      // Near the end: 1, ..., n-4, n-3, n-2, n-1, n
      pages.push('...');
      for (let i = totalPages - 4; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      // In the middle: 1, ..., current-1, current, current+1, ..., last
      pages.push('...');
      for (let i = currentPage - 1; i <= currentPage + 1; i++) {
        pages.push(i);
      }
      pages.push('...');
      pages.push(totalPages);
    }
  }
  
  return pages;
};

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
  const [allTasks, setAllTasks] = useState<Task[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(50); // Load 50 tasks at a time for better initial experience
  const [totalTasks, setTotalTasks] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const totalPages = Math.ceil(totalTasks / pageSize);
  const [toolbarVisible, setToolbarVisible] = useState(true);
  const listContainerRef = useRef<HTMLDivElement>(null);
  const lastScrollY = useRef(0);
  const loadedPagesRef = useRef<Set<number>>(new Set());

  const { columns } = useColumnStore();
  const filters = useFilterStore();
  const { selectedProjectId, selectedFolderId } = useProjectStore();
  const { user } = useAuth();
  const [meMode, setMeMode] = useState(() => {
    const saved = localStorage.getItem('taskflow-me-mode');
    return saved === 'true';
  });
  const navigate = useNavigate();

  // Fetch tasks and users - supports pagination
  const fetchData = useCallback(async (page: number = 1, append: boolean = false) => {
    try {
      // Prevent loading the same page twice
      if (append && loadedPagesRef.current.has(page)) {
        console.warn(`Page ${page} already loaded, skipping`);
        return;
      }
      
      if (append) {
        setLoadingMore(true);
        loadedPagesRef.current.add(page);
      } else {
        setLoading(true);
        setAllTasks([]); // Reset accumulated tasks on new filter
        loadedPagesRef.current.clear();
        loadedPagesRef.current.add(1);
      }
      
      // Build query params based on selected folder/project and pagination
      const params: any = {
        page: page,
        pageSize: pageSize,
      };
      if (selectedFolderId) {
        params.folderId = selectedFolderId; // Folder implies project
      } else if (selectedProjectId && selectedProjectId !== 'all') {
        params.projectId = selectedProjectId;
      }
      
      // Include status filter from filterStore (filter out 'overdue' as it's computed on frontend)
      if (filters.selectedStatuses.length > 0) {
        const statusFilter = filters.selectedStatuses.filter(s => s !== 'overdue');
        if (statusFilter.length > 0) {
          params.status = statusFilter;
        }
      }
      
      // Include assignee filter (backend accepts single assigneeId)
      if (filters.selectedAssignees.length > 0) {
        params.assigneeId = filters.selectedAssignees[0]; // Send first selected assignee
      }
      
      const [tasksRes, usersRes] = await Promise.all([
        api.get('/tasks', { params }),
        api.get('/users'),
      ]);
      
      // Handle paginated response
      const tasksData = tasksRes.data?.tasks || (Array.isArray(tasksRes.data) ? tasksRes.data : []);
      const pagination = tasksRes.data?.pagination;
      const usersData = Array.isArray(usersRes.data) ? usersRes.data : (usersRes.data?.users || usersRes.data || []);
      
      // Update pagination state
      if (pagination && pagination.totalPages !== undefined) {
        setTotalTasks(pagination.total);
        const newHasMore = page < pagination.totalPages;
        setHasMore(newHasMore);
        // Always update currentPage to the requested page
        setCurrentPage(page);
        if (process.env.NODE_ENV === 'development') {
          console.log(`[TasksListView] Page ${page}/${pagination.totalPages}, hasMore: ${newHasMore}, total: ${pagination.total}, loaded: ${tasksData.length}`);
        }
      } else {
        // If no pagination data, check if we got fewer tasks than pageSize (indicates last page)
        const inferredHasMore = tasksData.length >= pageSize;
        setHasMore(inferredHasMore);
        // Always update currentPage to the requested page
        setCurrentPage(page);
        if (process.env.NODE_ENV === 'development') {
          console.warn('[TasksListView] No pagination data in response, inferred hasMore:', inferredHasMore, 'tasksData.length:', tasksData.length);
        }
      }
      
      if (append) {
        // Append new tasks to accumulated list, deduplicating by ID
        setAllTasks(prev => {
          const existingIds = new Set(prev.map(t => t.id));
          const newTasks = tasksData.filter((task: Task) => !existingIds.has(task.id));
          return [...prev, ...newTasks];
        });
      } else {
        // Replace on initial load or filter change
        setAllTasks(tasksData);
      }
      
      setUsers(usersData);
    } catch (error) {
      console.error('Failed to fetch data:', error);
      if (!append) {
        setTasks([]);
        setAllTasks([]);
      }
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [selectedProjectId, selectedFolderId, pageSize, filters.selectedStatuses, filters.selectedAssignees]);

  // Initial load and filter changes
  useEffect(() => {
    fetchData(1, false);
    
    // Refresh when window regains focus (user comes back from another tab/window)
    const handleFocus = () => {
      fetchData(1, false);
    };
    
    // Refresh when page becomes visible (user switches back to tab)
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        fetchData(1, false);
      }
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
    // Reset when filters or project/folder selection changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedProjectId, selectedFolderId, filters.selectedStatuses, filters.selectedAssignees]); // Refetch when selection or filters change

  // Update tasks when allTasks changes
  useEffect(() => {
    setTasks(allTasks);
  }, [allTasks]);

  // Infinite scroll removed - using pagination UI only

  // Auto-hide/show toolbar on scroll
  useEffect(() => {
    const container = listContainerRef.current;
    if (!container) return;
    
    let ticking = false;
    
    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          const currentScrollY = container.scrollTop;
          
          // Hide when scrolling down, show when scrolling up
          if (currentScrollY > lastScrollY.current && currentScrollY > 100) {
            // Scrolling down - hide toolbar
            setToolbarVisible(false);
          } else if (currentScrollY < lastScrollY.current) {
            // Scrolling up - show toolbar
            setToolbarVisible(true);
          }
          
          lastScrollY.current = currentScrollY;
          ticking = false;
        });
        ticking = true;
      }
    };
    
    container.addEventListener('scroll', handleScroll, { passive: true });
    return () => container.removeEventListener('scroll', handleScroll);
  }, []);

  // Helper function to check if task is overdue
  const isTaskOverdue = (task: Task): boolean => {
    // If task already has overdue status, it's overdue
    if (task.status === 'overdue') return true;
    
    // Otherwise check if due date has passed (and task is not completed)
    if (!task.dueDate || task.status === 'completed') return false;
    
    const dueDate = new Date(task.dueDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    dueDate.setHours(0, 0, 0, 0);
    return dueDate < today;
  };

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

    // Hide completed tasks by default (unless explicitly selected in filter)
    result = result.filter((task) => {
      if (task.status === 'completed') {
        // Show completed tasks only if explicitly selected in filter
        return filters.selectedStatuses.length > 0 && filters.selectedStatuses.includes('completed');
      }
      return true;
    });

    // Status filter - handle "overdue" as both a real status and computed status
    if (filters.selectedStatuses.length > 0) {
      const hasOverdueFilter = filters.selectedStatuses.includes('overdue');
      const hasOtherStatusFilters = filters.selectedStatuses.some(s => s !== 'overdue');
      
      if (hasOverdueFilter && hasOtherStatusFilters) {
        // If both overdue and other statuses are selected, task must match either
        result = result.filter((task) => {
          const isOverdue = isTaskOverdue(task);
          const matchesOtherStatus = filters.selectedStatuses.some(s => s !== 'overdue' && task.status === s);
          return isOverdue || matchesOtherStatus;
        });
      } else if (hasOverdueFilter && !hasOtherStatusFilters) {
        // Only overdue filter is selected - check both status='overdue' and computed overdue
        result = result.filter((task) => isTaskOverdue(task));
      } else if (hasOtherStatusFilters && !hasOverdueFilter) {
        // Only other status filters (no overdue) - check if task status matches
        // Note: tasks with status='overdue' should be excluded if overdue filter is not selected
        result = result.filter((task) => {
          if (task.status === 'overdue') return false;
          return filters.selectedStatuses.includes(task.status);
        });
      }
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
      {/* On mobile, use fixed positioning to match header and search bar */}
      <div className={`fixed top-[168px] sm:sticky sm:top-0 z-20 left-0 right-0 border-b border-slate-200 dark:border-cyan-500/20 bg-white/80 dark:bg-slate-950/80 backdrop-blur-xl transition-transform duration-300 ${
        toolbarVisible ? 'translate-y-0' : '-translate-y-full sm:translate-y-0'
      }`}>
        <TasksToolbar
          users={users}
          showColumnsButton={showColumnsButton}
          meMode={meMode}
          onToggleMeMode={toggleMeMode}
          onRefresh={() => fetchData(1, false)}
          isLoading={loading}
          visibleCount={filteredTasks.length}
          totalCount={totalTasks}
          loadedCount={tasks.length}
          hasMore={hasMore}
        />
      </div>

      {/* Scrollable content area - add top padding on mobile to account for fixed toolbar */}
      <div className="flex-1 overflow-hidden bg-transparent pt-[220px] sm:pt-0">
        {/* Desktop/Tablet: Single scrollable container for header and body */}
      <div className="hidden flex-1 flex-col sm:flex overflow-hidden">
        <div ref={listContainerRef} className="flex-1 overflow-x-auto overflow-y-auto hide-horizontal-scrollbar" style={{ paddingBottom: totalTasks > 0 ? '50px' : '0' }}>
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
      <div className="flex-1 overflow-auto px-4 sm:hidden" style={{ paddingBottom: totalTasks > 0 ? '50px' : '0' }}>
        {(() => {
          if (filteredTasks.length === 0) {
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
              {filteredTasks.map((task) => (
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
          Showing {filteredTasks.length} of {totalTasks || tasks.length} tasks
        </p>
      </div>

      {/* Sticky Horizontal Scrollbar at bottom */}
      <StickyHorizontalScrollbar containerRef={listContainerRef} showPagination={totalTasks > 0} />
      
      {/* Sticky Pagination Controls at Bottom - Ultra Compact */}
      {totalTasks > 0 && (
        <div className="fixed bottom-0 left-0 right-0 lg:left-[256px] z-50 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border-t border-slate-200 dark:border-slate-700 shadow-md">
          <div className="flex flex-col sm:flex-row justify-between items-center gap-1.5 sm:gap-2 py-1.5 px-2 sm:px-3 max-w-full overflow-x-auto">
            {/* Compact Page Info */}
            <div className="text-[10px] sm:text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
              <span className="font-medium text-slate-900 dark:text-slate-100">
                {((currentPage - 1) * pageSize) + 1}-{Math.min(currentPage * pageSize, totalTasks)}
              </span>
              <span className="mx-0.5">/</span>
              <span className="font-medium text-slate-900 dark:text-slate-100">{totalTasks}</span>
            </div>

            {/* Ultra Compact Pagination Buttons */}
            <div className="flex items-center gap-0.5">
              {/* First Page Button */}
              <button
                onClick={() => {
                  if (currentPage > 1 && !loading && !loadingMore) {
                    fetchData(1, false);
                  }
                }}
                disabled={currentPage === 1 || loading || loadingMore}
                className="p-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed"
                title="First"
              >
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
                </svg>
              </button>

              {/* Previous Button */}
              <button
                onClick={() => {
                  if (currentPage > 1 && !loading && !loadingMore) {
                    fetchData(currentPage - 1, false);
                  }
                }}
                disabled={currentPage === 1 || loading || loadingMore}
                className="p-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed"
                title="Prev"
              >
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </button>

              {/* Compact Page Numbers */}
              <div className="flex items-center gap-0.5">
                {getPageNumbers(currentPage, totalPages).map((page, index) => {
                  if (page === '...') {
                    return (
                      <span key={`ellipsis-${index}`} className="px-1 text-slate-500 dark:text-slate-400 text-[10px]">
                        ...
                      </span>
                    );
                  }
                  
                  const pageNum = page as number;
                  const isActive = pageNum === currentPage;
                  
                  return (
                    <button
                      key={pageNum}
                      onClick={() => {
                        if (pageNum !== currentPage && !loading && !loadingMore) {
                          fetchData(pageNum, false);
                        }
                      }}
                      disabled={loading || loadingMore}
                      className={`min-w-[24px] h-6 px-1.5 text-[10px] sm:text-xs rounded border font-medium transition-colors ${
                        isActive
                          ? 'bg-cyan-600 text-white border-cyan-600 shadow-sm'
                          : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed'
                      }`}
                    >
                      {pageNum}
                    </button>
                  );
                })}
              </div>

              {/* Next Button */}
              <button
                onClick={() => {
                  if (currentPage < totalPages && !loading && !loadingMore) {
                    fetchData(currentPage + 1, false);
                  }
                }}
                disabled={currentPage >= totalPages || loading || loadingMore}
                className="p-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed"
                title="Next"
              >
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>

              {/* Last Page Button */}
              <button
                onClick={() => {
                  if (currentPage < totalPages && !loading && !loadingMore) {
                    fetchData(totalPages, false);
                  }
                }}
                disabled={currentPage >= totalPages || loading || loadingMore}
                className="p-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed"
                title="Last"
              >
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TasksListView;

