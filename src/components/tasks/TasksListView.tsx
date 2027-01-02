import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from 'react-query';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useColumnStore } from '../../stores/columnStore';
import { useFilterStore } from '../../stores/filterStore';
import { useProjectStore } from '../../stores/projectStore';
import { useAuth } from '../../contexts/AuthContext';
import TaskRow from './TaskRow';
import StickyHorizontalScrollbar from './StickyHorizontalScrollbar';
import { useWorkspaceTasksQuery } from '../../hooks/useWorkspaceTasksQuery';
import { isTaskSummaryV2Enabled, formatDueDateDisplay } from '../../utils/taskSummary';
import { mapTaskSummaryToRow } from '../../utils/mapTaskSummaryToRow';
import { canonicalTaskFlag, taskFlagLabel } from '../../utils/taskFlag';
import subtaskAPI from '../../services/subtaskApi';
import { isDateOnOrAfter, isDateOnOrBefore } from '../../lib/dates';
import { isTaskOverdueByDueDate } from '../../lib/taskOverdue';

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
  isSubtask?: boolean;
  status: string;
  approvalStatus?: string;
  approvalType?: string;
  flag?: string;
  startDate?: string;
  dueDate?: string;
  dueDateUrgency?: 'overdue' | 'today' | 'tomorrow' | 'upcoming' | 'none';
  dueDateLabel?: string;
  recurrenceType?: string | null;
  recurrenceRule?: string | null;
  parentTaskId?: string | null;
  updatedAt: string;
  assignee?: {
    id: string;
    name: string;
    email: string;
    departmentId?: string | null;
    department?: { id: string; name: string } | null;
  };
  creator?: {
    id: string;
    name: string;
    email: string;
  };
  actualStartDate?: string | null;
  actualSubmissionDate?: string | null;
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
  _count?: {
    subtasks?: number;
  };
  subtasks?: Array<{
    id: string;
    title: string;
    description?: string;
    status: string;
    startDate?: string | null;
    dueDate?: string | null;
    completedAt?: string | null;
    priority?: string | null;
    estimatedHours?: number | null;
    orderIndex?: number;
    updatedAt: string;
    createdAt: string;
    assignee?: { 
      id: string; 
      name: string; 
      email: string;
      departmentId?: string | null;
      department?: { id: string; name: string } | null;
    } | null;
    createdBy?: {
      id: string;
      name: string;
      email: string;
    };
    comments?: Array<{
      id: string;
      content: string;
      createdAt: string;
      user: { id: string; name: string; email: string };
    }>;
    _count?: {
      comments?: number;
    };
  }>;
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
  const currentPage = useFilterStore((s) => s.currentPage);
  const setCurrentPage = useFilterStore((s) => s.setCurrentPage);
  const [pageSize] = useState(50); // Load 50 tasks at a time for better initial experience
  const [toolbarVisible, setToolbarVisible] = useState(true);
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [subtasksByTaskId, setSubtasksByTaskId] = useState<Record<string, Task['subtasks']>>({});
  const [subtasksLoadingIds, setSubtasksLoadingIds] = useState<Set<string>>(new Set());
  const taskSummaryV2 = isTaskSummaryV2Enabled();
  const listContainerRef = useRef<HTMLDivElement>(null);
  const lastScrollY = useRef(0);

  const loadSubtasksForTask = useCallback(async (taskId: string) => {
    if (subtasksByTaskId[taskId] || subtasksLoadingIds.has(taskId)) return;
    setSubtasksLoadingIds((prev) => new Set(prev).add(taskId));
    try {
      const response = await subtaskAPI.getByParent(taskId);
      setSubtasksByTaskId((prev) => ({
        ...prev,
        [taskId]: response.data || [],
      }));
    } catch (err) {
      console.error('[TasksListView] Failed to load subtasks:', err);
    } finally {
      setSubtasksLoadingIds((prev) => {
        const next = new Set(prev);
        next.delete(taskId);
        return next;
      });
    }
  }, [subtasksByTaskId, subtasksLoadingIds]);

  const toggleRowExpansion = useCallback((taskId: string) => {
    setExpandedRows((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(taskId)) {
        newSet.delete(taskId);
      } else {
        newSet.add(taskId);
        if (taskSummaryV2) {
          void loadSubtasksForTask(taskId);
        }
      }
      return newSet;
    });
  }, [loadSubtasksForTask, taskSummaryV2]);

  const { columns } = useColumnStore();
  const filters = useFilterStore();
  const meMode = useFilterStore((s) => s.meMode);
  const { selectedProjectId, selectedFolderId } = useProjectStore();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const statusFilter = useMemo(() => {
    return filters.selectedStatuses.filter(s => s !== 'overdue');
  }, [filters.selectedStatuses]);
  const debouncedSearch = useDebouncedValue(filters.searchQuery || '');

  // Use React Query for tasks
  const {
    data: tasksData,
    isLoading: loading,
    isFetching: loadingMore,
    error: tasksError,
  } = useWorkspaceTasksQuery(
    {
      page: currentPage,
      pageSize,
      projectId: selectedProjectId && selectedProjectId !== 'all' ? selectedProjectId : null,
      folderId: selectedFolderId || null,
      status: statusFilter.length > 0 ? statusFilter : undefined,
      assigneeId: filters.selectedAssignees.length > 0 ? filters.selectedAssignees : null,
      creatorId: filters.selectedCreators.length > 0 ? filters.selectedCreators : null,
      departmentId: filters.selectedDepartments.length > 0 ? filters.selectedDepartments : null,
      showOverdueOnly: filters.showOverdueOnly,
      showParentRecurringOnly: filters.showParentRecurringOnly,
      showChildTasksOnly: filters.showChildTasksOnly,
      showPendingRemindersOnly: filters.showPendingRemindersOnly,
      showNeedsAttentionOnly: filters.showNeedsAttentionOnly,
      showCompletedThisMonthOnly: filters.showCompletedThisMonthOnly,
      dueDateFrom: filters.dueDateFrom,
      dueDateTo: filters.dueDateTo,
      search: debouncedSearch.trim().length > 0 ? debouncedSearch.trim() : undefined,
      meMode: meMode,
    },
    {
      staleTime: 30 * 1000, // 30 seconds
      cacheTime: 5 * 60 * 1000, // 5 minutes
    }
  );

  // Use React Query for users (cached longer) — removed; assignee data comes from task rows

  const { data: mySubtasks = [] } = useQuery(
    ['my-subtasks', user?.id],
    async () => {
      if (!user?.id) return [];
      const response = await subtaskAPI.getMy();
      return response.data || [];
    },
    {
      enabled: !!user?.id,
      staleTime: 30 * 1000,
      cacheTime: 5 * 60 * 1000,
    }
  );

  // Extract tasks and pagination from query result
  const tasks = useMemo(() => {
    const raw = tasksData?.tasks || [];
    if (!taskSummaryV2) return raw as Task[];
    return raw.map((item: any) => mapTaskSummaryToRow(item) as Task);
  }, [tasksData?.tasks, taskSummaryV2]);
  const pagination = tasksData?.pagination;
  const totalTasks = pagination?.total || 0;
  const totalPages = pagination?.totalPages || Math.ceil(totalTasks / pageSize);
  const hasMore = currentPage < totalPages;

  const subtaskRows = useMemo(() => {
    return (mySubtasks || []).map((subtask: any) => ({
      id: subtask.id,
      title: subtask.title,
      description: subtask.description,
      status: subtask.status,
      approvalStatus: undefined,
      approvalType: undefined,
      flag: null,
      startDate: subtask.startDate ?? null,
      dueDate: subtask.dueDate ?? null,
      recurrenceType: null,
      recurrenceRule: null,
      parentTaskId: subtask.parentTaskId ?? null,
      updatedAt: subtask.updatedAt,
      assignee: subtask.assignee ?? null,
      creator: subtask.createdBy ?? null,
      project: subtask.parentTask?.project ?? null,
      latestComment: subtask.comments?.[0] ?? null,
      _count: subtask._count,
      isSubtask: true,
    }));
  }, [mySubtasks]);

  // See TasksTableView.tsx for rationale: only merge unconditionally-fetched "my
  // subtasks" into the default, unfiltered view — otherwise unrelated rows break the
  // "N of N" count shown for an active focus preset/filter.
  const hasActiveFilterOrPreset =
    filters.focusPreset !== 'none' ||
    filters.selectedStatuses.length > 0 ||
    filters.selectedAssignees.length > 0 ||
    filters.selectedCreators.length > 0 ||
    filters.selectedFlags.length > 0 ||
    filters.selectedDepartments.length > 0 ||
    filters.showOverdueOnly ||
    filters.showParentRecurringOnly ||
    filters.showChildTasksOnly ||
    filters.showPendingRemindersOnly ||
    filters.showNeedsAttentionOnly ||
    filters.showCompletedThisMonthOnly ||
    Boolean(filters.startDateFrom) ||
    Boolean(filters.startDateTo) ||
    Boolean(filters.dueDateFrom) ||
    Boolean(filters.dueDateTo) ||
    Boolean(filters.searchQuery && filters.searchQuery.trim().length > 0);

  const combinedTasks = useMemo(() => {
    if (subtaskRows.length === 0 || hasActiveFilterOrPreset) return tasks;

    const taskIds = new Set(tasks.map((task) => task.id));
    const subtasksByParent = new Map<string, Task[]>();
    const orphanSubtasks: Task[] = [];

    subtaskRows.forEach((subtask) => {
      const parentId = subtask.parentTaskId;
      if (parentId && taskIds.has(parentId)) {
        const list = subtasksByParent.get(parentId) || [];
        list.push(subtask as Task);
        subtasksByParent.set(parentId, list);
      } else {
        orphanSubtasks.push(subtask as Task);
      }
    });

    const merged: Task[] = [];
    tasks.forEach((task) => {
      merged.push(task);
      const childSubtasks = subtasksByParent.get(task.id);
      if (childSubtasks && childSubtasks.length > 0) {
        merged.push(...childSubtasks);
      }
    });

    if (orphanSubtasks.length > 0) {
      merged.push(...orphanSubtasks);
    }

    return merged;
  }, [tasks, subtaskRows, hasActiveFilterOrPreset]);

  // Refetch when filters or project/folder selection changes
  // Skip the initial mount so persisted page is preserved when navigating back
  const isInitialMountList = useRef(true);
  useEffect(() => {
    if (isInitialMountList.current) {
      isInitialMountList.current = false;
      return;
    }
    // Reset to page 1 when filters change
    setCurrentPage(1);
    // React Query will automatically refetch when query key changes
  }, [selectedProjectId, selectedFolderId, filters.selectedStatuses, filters.selectedAssignees, filters.selectedCreators, filters.searchQuery, filters.focusPreset, meMode]);

  // Manual refresh function (for refresh button)
  const refreshTasks = useCallback(() => {
    queryClient.invalidateQueries(['tasks']);
    queryClient.invalidateQueries(['task-summary']);
    queryClient.invalidateQueries(['users']);
  }, [queryClient]);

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
  const isTaskOverdue = (task: Task): boolean =>
    isTaskOverdueByDueDate(task.dueDate, task.status);

  // Apply filters
  const filteredTasks = useMemo(() => {
    let result = [...combinedTasks];

    // Me Mode filtering is now done on the backend for correct pagination
    // No need to filter here anymore

    // Search filter is now handled on the backend, so we don't need to filter here
    // The backend search already filters by title, description, and assignee name

    // Hide completed tasks by default (unless explicitly selected in filter, or the
    // active focus preset is specifically asking for completed work, e.g. "This month")
    result = result.filter((task) => {
      if (task.status === 'completed') {
        return (
          (filters.selectedStatuses.length > 0 && filters.selectedStatuses.includes('completed')) ||
          filters.showCompletedThisMonthOnly
        );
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

    // Creator filter
    if (filters.selectedCreators.length > 0) {
      result = result.filter((task) =>
        task.creator ? filters.selectedCreators.includes(task.creator.id) : false
      );
    }

    // Flag filter
    if (filters.selectedFlags.length > 0) {
      result = result.filter((task) =>
        filters.selectedFlags.includes(canonicalTaskFlag(task.flag) as any)
      );
    }

    // Date filters
    if (filters.startDateFrom) {
      result = result.filter((task) => isDateOnOrAfter(task.startDate, filters.startDateFrom));
    }
    if (filters.startDateTo) {
      result = result.filter((task) => isDateOnOrBefore(task.startDate, filters.startDateTo));
    }
    if (filters.dueDateFrom) {
      result = result.filter((task) => isDateOnOrAfter(task.dueDate, filters.dueDateFrom));
    }
    if (filters.dueDateTo) {
      result = result.filter((task) => isDateOnOrBefore(task.dueDate, filters.dueDateTo));
    }

    // When showOverdueOnly: filter to overdue tasks and subtasks (including subtasks overdue by due date)
    if (filters.showOverdueOnly) {
      result = result.filter((task) => isTaskOverdue(task));
    }

    return result;
  }, [combinedTasks, filters]);


  // Defensive check: ensure columns is an array before filtering
  const visibleColumns = useMemo(() => {
    if (!Array.isArray(columns)) {
      console.warn('[TasksListView] columns is not an array:', columns);
      return [];
    }
    return columns.filter((c) => c && c.visible !== false).sort((a, b) => (a.order || 0) - (b.order || 0));
  }, [columns]);

  // Show loading state only on initial load (not when fetching more)
  if (loading && !tasksData) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-center">
          <div className="mb-4 h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent mx-auto" />
          <p className="text-slate-600 dark:text-slate-400">Loading tasks...</p>
        </div>
      </div>
    );
  }

  return (
      <div className="flex h-full min-h-0 flex-col bg-surface dark:bg-slate-950">
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-transparent">
        {/* Desktop/Tablet: Single scrollable container for header and body */}
      <div className="hidden min-h-0 flex-1 flex-col overflow-hidden sm:flex">
        <div ref={listContainerRef} className="flex-1 overflow-x-auto overflow-y-auto hide-horizontal-scrollbar" style={{ paddingBottom: totalTasks > 0 ? '50px' : '0' }}>
          {/* Container with min-width for horizontal scrolling */}
          <div className="min-w-full w-fit border-t border-border-subtle bg-surface-raised dark:bg-slate-900">
            <div className="sticky top-0 z-10 border-b border-border-subtle bg-surface-raised dark:bg-slate-900">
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
                        'px-4 text-left text-caption font-medium text-ink-secondary flex-shrink-0',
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
                {filteredTasks.map((task) => {
                  const isExpanded = expandedRows.has(task.id);
                  const hasSubtasks = task._count?.subtasks && task._count.subtasks > 0;
                  const expandedSubtasks =
                    (taskSummaryV2 ? subtasksByTaskId[task.id] : task.subtasks) ?? [];
                  const subtasksLoading = subtasksLoadingIds.has(task.id);
                  
                  return (
                    <div key={task.id}>
                      {/* Main Task Row */}
                      <TaskRow 
                        task={task} 
                        columns={visibleColumns}
                        isExpanded={isExpanded}
                        onToggleExpand={() => toggleRowExpansion(task.id)}
                        isSubtask={!!task.isSubtask}
                      />
                      
                      {/* Subtask Rows (shown when expanded) */}
                      {isExpanded && hasSubtasks && subtasksLoading && (
                        <div className="px-4 py-2 text-sm text-slate-500">Loading subtasks…</div>
                      )}
                      {isExpanded && hasSubtasks && !subtasksLoading && expandedSubtasks.map((subtask) => {
                        // Transform subtask to include parent task's project and latest comment
                        const subtaskWithProject = {
                          ...subtask,
                          project: task.project, // Inherit from parent
                          latestComment: subtask.comments && subtask.comments.length > 0 
                            ? subtask.comments[0] 
                            : null,
                          creator: subtask.createdBy,
                        };
                        
                        return (
                          <TaskRow 
                            key={`subtask-${subtask.id}`}
                            task={subtaskWithProject as any}
                            columns={visibleColumns}
                            isSubtask={true}
                          />
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile: Card list */}
      <div className="min-h-0 flex-1 overflow-auto px-3 sm:hidden" style={{ paddingBottom: totalTasks > 0 ? '72px' : '0' }}>
        {(() => {
          if (filteredTasks.length === 0) {
            return (
              <div className="flex h-full items-center justify-center px-4">
                <div className="text-center">
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-200">No tasks</p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {filters.searchQuery?.trim()
                      ? 'No tasks match your search.'
                      : 'Create a task or clear filters to see work here.'}
                  </p>
                </div>
              </div>
            );
          }
          return (
            <div className="space-y-2.5 pb-4 pt-1">
              {filteredTasks.map((task) => {
                const dueDisplay = formatDueDateDisplay(
                  task.dueDate,
                  task.dueDateLabel,
                  task.dueDateUrgency,
                );
                return (
                  <button
                    key={task.id}
                    onClick={() => navigate(task.isSubtask ? `/subtasks/${task.id}` : `/tasks/${task.id}`)}
                    className="w-full rounded-xl border border-border-subtle bg-surface-raised p-3.5 text-left shadow-sm transition-colors duration-fast active:bg-surface dark:bg-slate-800"
                  >
                    <div className="flex items-start gap-2">
                      <h3 className="min-w-0 flex-1 text-sm font-semibold leading-snug text-ink-primary line-clamp-2">
                        {task.title}
                      </h3>
                      <svg
                        className="mt-0.5 h-4 w-4 shrink-0 text-ink-caption"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold tracking-wide text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300">
                        {task.status.replace(/_/g, ' ')}
                      </span>
                      {canonicalTaskFlag(task.flag) !== 'NONE' && (
                        <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300">
                          {taskFlagLabel(task.flag)}
                        </span>
                      )}
                      {task.assignee?.name && (
                        <span className="inline-flex max-w-[7.5rem] items-center gap-1 truncate text-[11px] font-medium text-ink-secondary">
                          <span className="truncate">{task.assignee.name}</span>
                        </span>
                      )}
                      {(dueDisplay.label || task.dueDate) && (
                        <span
                          className={cn(
                            'inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                            dueDisplay.className ||
                              'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
                          )}
                        >
                          {dueDisplay.label ||
                            (() => {
                              try {
                                const date = new Date(task.dueDate!);
                                return isNaN(date.getTime()) ? '—' : date.toLocaleDateString();
                              } catch {
                                return '—';
                              }
                            })()}
                        </span>
                      )}
                    </div>

                    {task.latestComment && (
                      <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-700/50">
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">
                          {task.latestComment.content}
                        </p>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          );
        })()}
      </div>
      </div>

      {/* Footer with count */}
      <div className="border-t border-slate-200 bg-white px-4 py-2 dark:border-slate-700 dark:bg-slate-800">
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Showing {filteredTasks.length} of {totalTasks || combinedTasks.length} items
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
                    setCurrentPage(1);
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
                    setCurrentPage(currentPage - 1);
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
                          setCurrentPage(pageNum);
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
                    setCurrentPage(currentPage + 1);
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
                    setCurrentPage(totalPages);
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

