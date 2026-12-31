import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { useSnackbar } from 'notistack';
import { useFilterStore } from '../../stores/filterStore';
import { useProjectStore } from '../../stores/projectStore';
import { TASK_FLAGS } from '../../types/task';
import type { TaskFlag } from '../../types/task';
import ModernCalendar from '../shared/ModernCalendar';
import api from '../../services/api';
import ListSortControl from '../lists/ListSortControl';
import { useTaskListOrder } from '../../hooks/useTaskListOrder';

interface TasksToolbarProps {
  users: Array<{ id: string; name: string; email: string }>;
  showColumnsButton?: boolean;
  hideSearch?: boolean;
  compact?: boolean;
  meMode?: boolean;
  onToggleMeMode?: () => void;
  onRefresh?: () => void;
  isLoading?: boolean;
  visibleCount?: number;
  totalCount?: number;
  loadedCount?: number;
  hasMore?: boolean;
}

const STATUS_META = {
  open: { label: 'Open', chipClass: 'bg-slate-700/70 text-slate-200' },
  in_progress: { label: 'In Progress', chipClass: 'bg-amber-400/80 text-slate-900' },
  pending_approval: { label: 'Pending Approval', chipClass: 'bg-violet-400/80 text-slate-900' },
  completed: { label: 'Completed', chipClass: 'bg-emerald-300/80 text-emerald-900' },
  overdue: { label: 'Overdue', chipClass: 'bg-red-500/80 text-white' },
  rejected: { label: 'Rejected', chipClass: 'bg-rose-400/80 text-white' },
} as const;

const FLAG_META: Record<TaskFlag, { label: string; icon: string }> = {
  NONE: { label: 'None', icon: '•' },
  HIGH: { label: 'High Priority', icon: '⚑' },
  BLOCKED: { label: 'Blocked', icon: '⛔' },
  CLIENT_WAIT: { label: 'Client Wait', icon: '⏳' },
  INTERNAL_WAIT: { label: 'Internal Wait', icon: '🕒' },
};

const DropdownCaret = ({ open }: { open: boolean }) => (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`}
  >
    <path d="M5 7.5 10 12l5-4.5" />
  </svg>
);

const FilterChip = ({ label, onRemove }: { label: string; onRemove: () => void }) => (
  <button
    type="button"
    onClick={onRemove}
    className="inline-flex items-center gap-2 rounded-full border border-slate-300 dark:border-slate-600/60 bg-white dark:bg-slate-800/60 px-3 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 shadow-sm shadow-slate-900/40 transition hover:border-cyan-500 dark:hover:border-cyan-400 hover:text-cyan-600 dark:hover:text-cyan-200 focus:outline-none focus:ring-2 focus:ring-cyan-400"
  >
    {label}
    <span className="text-slate-500 dark:text-slate-400">✕</span>
  </button>
);

const FilterButton = ({
  label,
  count,
  active,
  open,
  onClick,
}: {
  label: string;
  count: number;
  active: boolean;
  open: boolean;
  onClick: () => void;
}) => (
  <button
    type="button"
    onClick={onClick}
    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-cyan-400 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-slate-900 ${
      active
        ? 'border-cyan-500/60 dark:border-cyan-500/60 bg-cyan-50 dark:bg-cyan-500/10 text-cyan-700 dark:text-cyan-200'
        : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800/80'
    }`}
  >
    <span>{label}</span>
    {count > 0 && (
      <span className="rounded-full bg-cyan-100 dark:bg-cyan-500/30 px-2 py-0.5 text-xs text-cyan-700 dark:text-cyan-100">{count}</span>
    )}
    <DropdownCaret open={open} />
  </button>
);

interface Flag {
  id: string;
  name: string;
  color: string;
  order: number;
}

const TasksToolbar = ({ 
  users, 
  showColumnsButton = false,
  hideSearch = false,
  compact = false,
  meMode,
  onToggleMeMode,
  onRefresh,
  isLoading = false,
  visibleCount,
  totalCount,
  loadedCount,
  hasMore,
}: TasksToolbarProps) => {
  const setCurrentPage = useFilterStore((s) => s.setCurrentPage);
  const { order } = useTaskListOrder();
  useEffect(() => {
    setCurrentPage(1);
  }, [order, setCurrentPage]);
  const {
    searchQuery,
    setSearchQuery,
    selectedStatuses,
    toggleStatus,
    selectedAssignees,
    toggleAssignee,
    selectedCreators,
    toggleCreator,
    selectedFlags,
    toggleFlag,
    selectedDepartments,
    toggleDepartment,
    startDateFrom,
    startDateTo,
    setStartDateRange,
    dueDateFrom,
    dueDateTo,
    setDueDateRange,
    showOverdueOnly,
    toggleOverdueFilter,
    showParentRecurringOnly,
    toggleParentRecurringFilter,
    showChildTasksOnly,
    toggleChildTasksFilter,
    showPendingRemindersOnly,
    togglePendingRemindersFilter,
    clearAllFilters,
  } = useFilterStore();
  
  // Project selection is now shown in the header, not in toolbar

  const [statusOpen, setStatusOpen] = useState(false);
  const [assigneeOpen, setAssigneeOpen] = useState(false);
  const [assigneeSearchQuery, setAssigneeSearchQuery] = useState('');
  const [creatorOpen, setCreatorOpen] = useState(false);
  const [creatorSearchQuery, setCreatorSearchQuery] = useState('');
  const [flagOpen, setFlagOpen] = useState(false);
  const [departmentOpen, setDepartmentOpen] = useState(false);
  const [moreFiltersOpen, setMoreFiltersOpen] = useState(false);
  const [departmentSearchQuery, setDepartmentSearchQuery] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [quickFiltersOpen, setQuickFiltersOpen] = useState(false);
  const [flags, setFlags] = useState<Flag[]>([]);
  const [flagsLoading, setFlagsLoading] = useState(false);
  const [departments, setDepartments] = useState<{ id: string; name: string }[]>([]);
  const [departmentsLoading, setDepartmentsLoading] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const searchRef = useRef<HTMLInputElement | null>(null);
  const { enqueueSnackbar } = useSnackbar();
  const { selectedProjectId, selectedFolderId } = useProjectStore();

  const buildExportParams = useCallback(() => {
    const params: Record<string, unknown> = {};

    if (selectedFolderId) {
      params.folderId = selectedFolderId;
    } else if (selectedProjectId && selectedProjectId !== 'all') {
      params.projectId = selectedProjectId;
    }

    if (selectedStatuses.length > 0) {
      params.status = selectedStatuses;
    }

    if (selectedAssignees.length > 0) {
      params.assigneeId = selectedAssignees;
    }

    if (selectedCreators.length > 0) {
      params.creatorId = selectedCreators;
    }

    if (selectedDepartments.length > 0) {
      params.departmentId = selectedDepartments;
    }

    if (showOverdueOnly) params.showOverdueOnly = 'true';
    if (showParentRecurringOnly) params.showParentRecurringOnly = 'true';
    if (showChildTasksOnly) params.showChildTasksOnly = 'true';
    if (showPendingRemindersOnly) params.showPendingRemindersOnly = 'true';

    if (searchQuery.trim().length > 0) {
      params.search = searchQuery.trim();
    }

    if (meMode) {
      params.meMode = 'true';
    }

    return params;
  }, [
    selectedProjectId,
    selectedFolderId,
    selectedStatuses,
    selectedAssignees,
    selectedCreators,
    selectedDepartments,
    showOverdueOnly,
    showParentRecurringOnly,
    showChildTasksOnly,
    showPendingRemindersOnly,
    searchQuery,
    meMode,
  ]);

  const handleExport = useCallback(async () => {
    try {
      setIsExporting(true);
      const blob = await api.exportTasks(buildExportParams());
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `ApprovaX360_Tasks_${new Date().toISOString().split('T')[0]}.xlsx`;
      document.body.appendChild(anchor);
      anchor.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(anchor);
      enqueueSnackbar('Tasks exported successfully', { variant: 'success' });
    } catch (error: any) {
      console.error('Export error:', error);
      enqueueSnackbar(error.response?.data?.error || 'Failed to export tasks', { variant: 'error' });
    } finally {
      setIsExporting(false);
    }
  }, [buildExportParams, enqueueSnackbar]);

  // Detect mobile
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 640);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Fetch flags from API
  useEffect(() => {
    const fetchFlags = async () => {
      try {
        setFlagsLoading(true);
        const response = await api.get('/settings/flags');
        const flagsData = Array.isArray(response.data) ? response.data : [];
        // Sort by order
        const sortedFlags = flagsData.sort((a: Flag, b: Flag) => (a.order || 0) - (b.order || 0));
        setFlags(sortedFlags);
      } catch (error) {
        console.error('Failed to fetch flags:', error);
        // Fallback to empty array if API fails
        setFlags([]);
      } finally {
        setFlagsLoading(false);
      }
    };

    fetchFlags();
  }, []);

  // Fetch departments from API
  useEffect(() => {
    const fetchDepartments = async () => {
      try {
        setDepartmentsLoading(true);
        const response = await api.get('/departments');
        const departmentsData = Array.isArray(response.data) ? response.data : [];
        // Filter out discontinued departments and sort by name
        const activeDepartments = departmentsData
          .filter((dept: any) => !dept.isDiscontinued)
          .sort((a: any, b: any) => a.name.localeCompare(b.name));
        setDepartments(activeDepartments);
      } catch (error) {
        console.error('Failed to fetch departments:', error);
        setDepartments([]);
      } finally {
        setDepartmentsLoading(false);
      }
    };

    fetchDepartments();
  }, []);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      const isMac = navigator.platform.toUpperCase().includes('MAC');
      if ((isMac ? event.metaKey : event.ctrlKey) && event.key.toLowerCase() === 'f') {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const filterChips = useMemo(() => {
    const chips: Array<{ key: string; label: string; remove: () => void }> = [];

    selectedStatuses.forEach((status) => {
      const meta = STATUS_META[status as keyof typeof STATUS_META];
      chips.push({
        key: `status-${status}`,
        label: `Status: ${meta?.label ?? status}`,
        remove: () => toggleStatus(status),
      });
    });

    selectedAssignees.forEach((assigneeId) => {
      const user = users.find((candidate) => candidate.id === assigneeId);
      chips.push({
        key: `assignee-${assigneeId}`,
        label: `Assignee: ${user?.name ?? assigneeId}`,
        remove: () => toggleAssignee(assigneeId),
      });
    });

    selectedCreators.forEach((creatorId) => {
      const user = users.find((candidate) => candidate.id === creatorId);
      chips.push({
        key: `creator-${creatorId}`,
        label: `Creator: ${user?.name ?? creatorId}`,
        remove: () => toggleCreator(creatorId),
      });
    });

    selectedFlags.forEach((flag) => {
      // Find flag in fetched flags or use FLAG_META
      const dbFlag = flags.find(f => {
        const flagKey = Object.keys(FLAG_META).find(
          (key) => FLAG_META[key as TaskFlag].label.toLowerCase() === f.name.toLowerCase()
        );
        return flagKey === flag || f.name === flag;
      });
      const flagLabel = dbFlag ? dbFlag.name : (FLAG_META[flag as TaskFlag]?.label || flag);
      chips.push({
        key: `flag-${flag}`,
        label: `Flag: ${flagLabel}`,
        remove: () => toggleFlag(flag),
      });
    });

    selectedDepartments.forEach((departmentId) => {
      const department = departments.find((d) => d.id === departmentId);
      chips.push({
        key: `department-${departmentId}`,
        label: `Department: ${department?.name ?? departmentId}`,
        remove: () => toggleDepartment(departmentId),
      });
    });

    if (startDateFrom || startDateTo) {
      chips.push({
        key: 'start-range',
        label: `Start: ${startDateFrom ?? '…'} → ${startDateTo ?? '…'}`,
        remove: () => setStartDateRange(null, null),
      });
    }

    if (dueDateFrom || dueDateTo) {
      chips.push({
        key: 'due-range',
        label: `Due: ${dueDateFrom ?? '…'} → ${dueDateTo ?? '…'}`,
        remove: () => setDueDateRange(null, null),
      });
    }

    if (showOverdueOnly) {
      chips.push({
        key: 'overdue',
        label: 'Overdue Only',
        remove: () => toggleOverdueFilter(),
      });
    }

    if (showParentRecurringOnly) {
      chips.push({
        key: 'parent-recurring',
        label: 'Parent Recurring Tasks',
        remove: () => toggleParentRecurringFilter(),
      });
    }

    if (showChildTasksOnly) {
      chips.push({
        key: 'child-tasks',
        label: 'Child Tasks',
        remove: () => toggleChildTasksFilter(),
      });
    }

    if (showPendingRemindersOnly) {
      chips.push({
        key: 'pending-reminders',
        label: 'Pending Reminders',
        remove: () => togglePendingRemindersFilter(),
      });
    }

    return chips;
  }, [
    selectedStatuses,
    selectedAssignees,
    selectedCreators,
    selectedFlags,
    selectedDepartments,
    startDateFrom,
    startDateTo,
    dueDateFrom,
    dueDateTo,
    showOverdueOnly,
    showParentRecurringOnly,
    showChildTasksOnly,
    showPendingRemindersOnly,
    users,
    toggleStatus,
    toggleAssignee,
    toggleCreator,
    toggleFlag,
    toggleDepartment,
    setStartDateRange,
    setDueDateRange,
    toggleOverdueFilter,
    toggleParentRecurringFilter,
    toggleChildTasksFilter,
    togglePendingRemindersFilter,
    flags,
    departments,
  ]);

  const hasFilters = filterChips.length > 0;
  const totalFilterCount = selectedStatuses.length + selectedAssignees.length + selectedCreators.length + selectedFlags.length + selectedDepartments.length + 
    (startDateFrom || startDateTo ? 1 : 0) + (dueDateFrom || dueDateTo ? 1 : 0) + (showOverdueOnly ? 1 : 0) + (showParentRecurringOnly ? 1 : 0) + (showChildTasksOnly ? 1 : 0) + (showPendingRemindersOnly ? 1 : 0);
  
  // Calculate active "More Filters" count (Department + Date ranges)
  const moreFiltersCount = selectedDepartments.length + 
    (startDateFrom || startDateTo ? 1 : 0) + 
    (dueDateFrom || dueDateTo ? 1 : 0);
  const hasMoreFilters = moreFiltersCount > 0;

  return (
    <div
      className={
        compact
          ? 'space-y-2 px-3 py-2 sm:px-4 sm:py-3'
          : 'space-y-3 px-4 py-4 sm:px-6'
      }
    >
      {/* Mobile Layout */}
      {isMobile ? (
        <>
          {/* Note: Search bar is now in EagleEyeHome.tsx for mobile, so we skip it here */}
          
          {/* Filters Dropdown Button */}
          <div className="flex items-center gap-1.5">
            <div className="relative flex-1">
              <button
                type="button"
                onClick={() => {
                  setFiltersOpen(!filtersOpen);
                  setStatusOpen(false);
                  setAssigneeOpen(false);
                  setAssigneeSearchQuery('');
                  setCreatorOpen(false);
                  setCreatorSearchQuery('');
                  setFlagOpen(false);
                  setDepartmentOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-cyan-400 ${
                  hasFilters
                    ? 'border-cyan-500/60 dark:border-cyan-500/60 bg-cyan-50 dark:bg-cyan-500/10 text-cyan-700 dark:text-cyan-200'
                    : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/60 text-slate-700 dark:text-slate-300'
                }`}
              >
                <div className="flex items-center gap-2">
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                  </svg>
                  <span>Filters</span>
                  {totalFilterCount > 0 && (
                    <span className="rounded-full bg-cyan-100 dark:bg-cyan-500/30 px-2 py-0.5 text-xs text-cyan-700 dark:text-cyan-100">
                      {totalFilterCount}
                    </span>
                  )}
                </div>
                <DropdownCaret open={filtersOpen} />
              </button>

              {/* Filters Dropdown Menu */}
              {filtersOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setFiltersOpen(false)}
                  />
                  <div className="absolute left-0 top-full z-40 mt-2 w-full max-h-[70vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/95 p-4 shadow-2xl shadow-cyan-900/40 backdrop-blur">
                    {/* Status Filter */}
                    <div className="mb-4">
                      <p className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                        Status
                      </p>
                      <div className="space-y-1.5">
                        {Object.entries(STATUS_META).map(([value, meta]) => (
                          <label
                            key={value}
                            className="flex cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-sm text-slate-700 dark:text-slate-200 transition hover:bg-slate-100 dark:hover:bg-slate-800/80"
                          >
                            <span>{meta.label}</span>
                            <input
                              type="checkbox"
                              className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-cyan-400 focus:ring-cyan-400"
                              checked={selectedStatuses.includes(value)}
                              onChange={() => toggleStatus(value)}
                            />
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* Assignee Filter */}
                    <div className="mb-4">
                      <p className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                        Assignee
                      </p>
                      <div className="max-h-48 overflow-y-auto space-y-1.5">
                        {users.map((option) => (
                          <label
                            key={option.id}
                            className="flex cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-sm text-slate-700 dark:text-slate-200 transition hover:bg-slate-100 dark:hover:bg-slate-800/80"
                          >
                            <span>{option.name}</span>
                            <input
                              type="checkbox"
                              className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-cyan-400 focus:ring-cyan-400"
                              checked={selectedAssignees.includes(option.id)}
                              onChange={() => toggleAssignee(option.id)}
                            />
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* Creator Filter */}
                    <div className="mb-4">
                      <p className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                        Creator
                      </p>
                      <div className="max-h-48 overflow-y-auto space-y-1.5">
                        {users.map((option) => (
                          <label
                            key={option.id}
                            className="flex cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-sm text-slate-700 dark:text-slate-200 transition hover:bg-slate-100 dark:hover:bg-slate-800/80"
                          >
                            <span>{option.name}</span>
                            <input
                              type="checkbox"
                              className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-cyan-400 focus:ring-cyan-400"
                              checked={selectedCreators.includes(option.id)}
                              onChange={() => toggleCreator(option.id)}
                            />
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* Flag Filter */}
                    <div className="mb-4">
                      <p className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                        Flag
                      </p>
                      <div className="space-y-1.5">
                        {flagsLoading ? (
                          <div className="px-3 py-2 text-sm text-slate-500 dark:text-slate-400">Loading flags...</div>
                        ) : flags.length === 0 ? (
                          <div className="px-3 py-2 text-sm text-slate-500 dark:text-slate-400">No flags available</div>
                        ) : (
                          flags.map((flag) => {
                            const flagKey = Object.keys(FLAG_META).find(
                              (key) => FLAG_META[key as TaskFlag].label.toLowerCase() === flag.name.toLowerCase()
                            ) as TaskFlag | undefined;
                            const flagIdentifier = flagKey || flag.name;
                            const flagMeta = flagKey ? FLAG_META[flagKey] : { label: flag.name, icon: '•' };
                            
                            return (
                              <label
                                key={flag.id}
                                className="flex cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-sm text-slate-700 dark:text-slate-200 transition hover:bg-slate-100 dark:hover:bg-slate-800/80"
                              >
                                <span className="flex items-center gap-2">
                                  <span 
                                    className="w-3 h-3 rounded-full"
                                    style={{ backgroundColor: flag.color }}
                                    title={flag.name}
                                  />
                                  {flagMeta.label}
                                </span>
                                <input
                                  type="checkbox"
                                  className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-cyan-400 focus:ring-cyan-400"
                                  checked={selectedFlags.includes(flagIdentifier as TaskFlag)}
                                  onChange={() => toggleFlag(flagIdentifier as TaskFlag)}
                                />
                              </label>
                            );
                          })
                        )}
                      </div>
                    </div>

                    {/* Department Filter */}
                    <div className="mb-4">
                      <p className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                        Department
                      </p>
                      <div className="max-h-48 overflow-y-auto space-y-1.5">
                        {departmentsLoading ? (
                          <div className="px-3 py-2 text-sm text-slate-500 dark:text-slate-400">Loading departments...</div>
                        ) : departments.length === 0 ? (
                          <div className="px-3 py-2 text-sm text-slate-500 dark:text-slate-400">No departments available</div>
                        ) : (
                          departments.map((department) => (
                            <label
                              key={department.id}
                              className="flex cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-sm text-slate-700 dark:text-slate-200 transition hover:bg-slate-100 dark:hover:bg-slate-800/80"
                            >
                              <span>{department.name}</span>
                              <input
                                type="checkbox"
                                className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-cyan-400 focus:ring-cyan-400"
                                checked={selectedDepartments.includes(department.id)}
                                onChange={() => toggleDepartment(department.id)}
                              />
                            </label>
                          ))
                        )}
                      </div>
                    </div>

                    {/* Date Range Filters */}
                    <div className="mb-4">
                      <p className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                        Date Range
                      </p>
                      <div className="space-y-3">
                        <div>
                          <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">Start Date From</label>
                          <ModernCalendar
                            value={startDateFrom ? (() => {
                              try {
                                const date = new Date(startDateFrom);
                                return isNaN(date.getTime()) ? null : date;
                              } catch {
                                return null;
                              }
                            })() : null}
                            onChange={(date) => setStartDateRange(date ? date.toISOString().split('T')[0] : null, startDateTo)}
                            placeholder="From"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">Start Date To</label>
                          <ModernCalendar
                            value={startDateTo ? (() => {
                              try {
                                const date = new Date(startDateTo);
                                return isNaN(date.getTime()) ? null : date;
                              } catch {
                                return null;
                              }
                            })() : null}
                            onChange={(date) => setStartDateRange(startDateFrom, date ? date.toISOString().split('T')[0] : null)}
                            placeholder="To"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">Due Date From</label>
                          <ModernCalendar
                            value={dueDateFrom ? (() => {
                              try {
                                const date = new Date(dueDateFrom);
                                return isNaN(date.getTime()) ? null : date;
                              } catch {
                                return null;
                              }
                            })() : null}
                            onChange={(date) => setDueDateRange(date ? date.toISOString().split('T')[0] : null, dueDateTo)}
                            placeholder="From"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">Due Date To</label>
                          <ModernCalendar
                            value={dueDateTo ? (() => {
                              try {
                                const date = new Date(dueDateTo);
                                return isNaN(date.getTime()) ? null : date;
                              } catch {
                                return null;
                              }
                            })() : null}
                            onChange={(date) => setDueDateRange(dueDateFrom, date ? date.toISOString().split('T')[0] : null)}
                            placeholder="To"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Overdue Filter */}
                    <div className="mb-4">
                      <label className="flex cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-sm text-slate-700 dark:text-slate-200 transition hover:bg-slate-100 dark:hover:bg-slate-800/80">
                        <span className="flex items-center gap-2">
                          <svg className="h-4 w-4 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                          </svg>
                          Overdue Only
                        </span>
                        <input
                          type="checkbox"
                          className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-red-400 focus:ring-red-400"
                          checked={showOverdueOnly}
                          onChange={() => toggleOverdueFilter()}
                        />
                      </label>
                    </div>

                    {/* Clear All Button */}
                    {hasFilters && (
                      <button
                        type="button"
                        onClick={() => {
                          clearAllFilters();
                          setFiltersOpen(false);
                        }}
                        className="w-full rounded-xl border border-cyan-500/40 dark:border-cyan-500/40 bg-cyan-50 dark:bg-cyan-500/10 px-4 py-2.5 text-sm font-semibold text-cyan-700 dark:text-cyan-200 transition hover:border-cyan-400 dark:hover:border-cyan-400 hover:bg-cyan-100 dark:hover:bg-cyan-500/20"
                      >
                        Clear All Filters
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Quick Filters Dropdown - Mobile */}
            <div className="relative">
            <button
              type="button"
                onClick={() => {
                  setQuickFiltersOpen(!quickFiltersOpen);
                  setFiltersOpen(false);
                }}
              className={`flex items-center gap-2 rounded-xl border px-3 py-3 text-sm font-medium transition ${
                  showOverdueOnly || showParentRecurringOnly || showChildTasksOnly || showPendingRemindersOnly
                    ? 'border-cyan-500/60 dark:border-cyan-500/60 bg-cyan-50 dark:bg-cyan-500/10 text-cyan-700 dark:text-cyan-200'
                  : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/60 text-slate-700 dark:text-slate-300'
              }`}
            >
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
              </svg>
                <span className="hidden sm:inline">Quick</span>
                {(showOverdueOnly || showParentRecurringOnly || showChildTasksOnly || showPendingRemindersOnly) && (
                  <span className="rounded-full bg-cyan-100 dark:bg-cyan-500/30 px-2 py-0.5 text-xs text-cyan-700 dark:text-cyan-100">
                    {(showOverdueOnly ? 1 : 0) + (showParentRecurringOnly ? 1 : 0) + (showChildTasksOnly ? 1 : 0) + (showPendingRemindersOnly ? 1 : 0)}
                  </span>
                )}
                <DropdownCaret open={quickFiltersOpen} />
            </button>
              {quickFiltersOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setQuickFiltersOpen(false)}
                  />
                  <div className="absolute right-0 top-full z-40 mt-2 w-56 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/95 p-2 shadow-2xl shadow-cyan-900/40 backdrop-blur">
                    <label className="flex cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-sm text-slate-700 dark:text-slate-200 transition hover:bg-slate-100 dark:hover:bg-slate-800/80">
                      <span className="flex items-center gap-2">
                        <svg className="h-4 w-4 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                        Overdue Only
                      </span>
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-red-400 focus:ring-red-400"
                        checked={showOverdueOnly}
                        onChange={() => toggleOverdueFilter()}
                      />
                    </label>
                    <label className="flex cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-sm text-slate-700 dark:text-slate-200 transition hover:bg-slate-100 dark:hover:bg-slate-800/80">
                      <span className="flex items-center gap-2">
                        <span className="inline-flex items-center justify-center rounded-full bg-cyan-100 dark:bg-cyan-900/30 px-1.5 py-0.5">
                          <span className="text-xs font-semibold text-cyan-600 dark:text-cyan-400">P</span>
                        </span>
                        Parent Recurring
                      </span>
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-cyan-400 focus:ring-cyan-400"
                        checked={showParentRecurringOnly}
                        onChange={() => toggleParentRecurringFilter()}
                      />
                    </label>
                    <label className="flex cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-sm text-slate-700 dark:text-slate-200 transition hover:bg-slate-100 dark:hover:bg-slate-800/80">
                      <span className="flex items-center gap-2">
                        <svg className="h-4 w-4 text-amber-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                        </svg>
                        Pending Reminders
                      </span>
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-amber-400 focus:ring-amber-400"
                        checked={showPendingRemindersOnly}
                        onChange={() => togglePendingRemindersFilter()}
                      />
                    </label>
                  </div>
                </>
              )}
            </div>

            {/* Me Mode and Refresh - if provided */}
            {onToggleMeMode && (
              <button
                type="button"
                onClick={onToggleMeMode}
                title={meMode ? 'Show all tasks' : 'Show only tasks assigned to me'}
                className={`rounded-lg border px-3 py-2 text-sm font-medium transition ${
                  meMode
                    ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-900/30 dark:text-indigo-300'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {meMode ? 'Me' : 'All'}
              </button>
            )}
            {onRefresh && (
              <button
                onClick={onRefresh}
                disabled={isLoading}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 disabled:opacity-50"
              >
                <svg
                  className={`h-5 w-5 ${isLoading ? 'animate-spin' : ''}`}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                  />
                </svg>
              </button>
            )}
            <button
              type="button"
              onClick={handleExport}
              disabled={isExporting}
              title="Export tasks to Excel"
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 disabled:opacity-50"
            >
              <svg
                className={`h-5 w-5 ${isExporting ? 'animate-pulse' : ''}`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
            </button>
          </div>

          {/* Filter Chips */}
          {hasFilters && (
            <div className="flex flex-wrap items-center gap-2">
              {filterChips.map((chip) => (
                <FilterChip key={chip.key} label={chip.label} onRemove={chip.remove} />
              ))}
            </div>
          )}
        </>
      ) : (
        /* Desktop Layout - Keep existing */
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-1 flex-wrap items-center gap-3">
              {!hideSearch && (
              <div className="relative min-w-[220px] flex-1 overflow-hidden rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/70">
                <input
                  ref={searchRef}
                  type="text"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search task, assignee..."
                  className="w-full bg-transparent px-10 pr-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none"
                />
                <svg
                  className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="11" cy="11" r="7" />
                  <line x1="20" y1="20" x2="16.65" y2="16.65" />
                </svg>
              </div>
              )}

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <FilterButton
                label="Status"
                count={selectedStatuses.length}
                active={selectedStatuses.length > 0}
                open={statusOpen}
                onClick={() => {
                  setStatusOpen((open) => !open);
                  setAssigneeOpen(false);
                  setAssigneeSearchQuery('');
                  setCreatorOpen(false);
                  setCreatorSearchQuery('');
                  setFlagOpen(false);
                  setDepartmentOpen(false);
                  setMoreFiltersOpen(false);
                  setDepartmentSearchQuery('');
                }}
              />
              {statusOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setStatusOpen(false)}
                  />
                  <div className="absolute left-0 top-full z-40 mt-2 w-64 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/95 p-3 shadow-2xl shadow-cyan-900/40 backdrop-blur">
                    <p className="mb-2 px-1 text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-500">
                      Filter by status
                    </p>
                    <div className="space-y-1.5">
                      {Object.entries(STATUS_META).map(([value, meta]) => (
                        <label
                          key={value}
                          className="flex cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-sm text-slate-700 dark:text-slate-200 transition hover:bg-slate-100 dark:hover:bg-slate-800/80"
                        >
                          <span>{meta.label}</span>
                          <input
                            type="checkbox"
                            className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-cyan-400 focus:ring-cyan-400"
                            checked={selectedStatuses.includes(value)}
                            onChange={() => toggleStatus(value)}
                          />
                        </label>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="relative">
              <FilterButton
                label="Assignee"
                count={selectedAssignees.length}
                active={selectedAssignees.length > 0}
                open={assigneeOpen}
                onClick={() => {
                  const wasOpen = assigneeOpen;
                  setAssigneeOpen(!wasOpen);
                  if (wasOpen) {
                    setAssigneeSearchQuery('');
                  }
                  setStatusOpen(false);
                  setCreatorOpen(false);
                  setCreatorSearchQuery('');
                  setFlagOpen(false);
                  setDepartmentOpen(false);
                  setMoreFiltersOpen(false);
                  setDepartmentSearchQuery('');
                }}
              />
              {assigneeOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => {
                      setAssigneeOpen(false);
                      setAssigneeSearchQuery('');
                      setCreatorOpen(false);
                      setCreatorSearchQuery('');
                    }}
                  />
                  <div className="absolute left-0 top-full z-40 mt-2 w-72 max-h-72 overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/95 p-3 shadow-2xl shadow-cyan-900/40 backdrop-blur">
                    <p className="mb-2 px-1 text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-500">
                      Filter by assignee
                    </p>
                    
                    {/* Search Input */}
                    <div className="mb-3">
                      <input
                        type="text"
                        value={assigneeSearchQuery}
                        onChange={(e) => setAssigneeSearchQuery(e.target.value)}
                        placeholder="Search assignees..."
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm transition focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-cyan-400"
                        autoFocus
                        onClick={(e) => e.stopPropagation()}
                      />
                    </div>
                    
                    <div className="space-y-1.5">
                      {users
                        .filter((user) =>
                          user.name.toLowerCase().includes(assigneeSearchQuery.toLowerCase()) ||
                          user.email.toLowerCase().includes(assigneeSearchQuery.toLowerCase())
                        )
                        .map((option) => (
                          <label
                            key={option.id}
                            className="flex cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-sm text-slate-700 dark:text-slate-200 transition hover:bg-slate-100 dark:hover:bg-slate-800/80"
                          >
                            <div className="flex-1 min-w-0">
                              <div className="font-medium text-slate-900 dark:text-slate-100">{option.name}</div>
                              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{option.email}</div>
                            </div>
                            <input
                              type="checkbox"
                              className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-cyan-400 focus:ring-cyan-400 ml-2 flex-shrink-0"
                              checked={selectedAssignees.includes(option.id)}
                              onChange={() => toggleAssignee(option.id)}
                            />
                          </label>
                        ))}
                      {users.filter((user) =>
                        user.name.toLowerCase().includes(assigneeSearchQuery.toLowerCase()) ||
                        user.email.toLowerCase().includes(assigneeSearchQuery.toLowerCase())
                      ).length === 0 && (
                        <p className="px-3 py-2 text-sm text-slate-500 dark:text-slate-400 text-center">
                          No assignees found
                        </p>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="relative">
              <FilterButton
                label="Creator"
                count={selectedCreators.length}
                active={selectedCreators.length > 0}
                open={creatorOpen}
                onClick={() => {
                  const wasOpen = creatorOpen;
                  setCreatorOpen(!wasOpen);
                  if (wasOpen) {
                    setCreatorSearchQuery('');
                  }
                  setStatusOpen(false);
                  setAssigneeOpen(false);
                  setAssigneeSearchQuery('');
                  setFlagOpen(false);
                  setDepartmentOpen(false);
                  setMoreFiltersOpen(false);
                  setDepartmentSearchQuery('');
                }}
              />
              {creatorOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => {
                      setCreatorOpen(false);
                      setCreatorSearchQuery('');
                    }}
                  />
                  <div className="absolute left-0 top-full z-40 mt-2 w-72 max-h-72 overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/95 p-3 shadow-2xl shadow-cyan-900/40 backdrop-blur">
                    <p className="mb-2 px-1 text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-500">
                      Filter by creator
                    </p>

                    <div className="mb-3">
                      <input
                        type="text"
                        value={creatorSearchQuery}
                        onChange={(e) => setCreatorSearchQuery(e.target.value)}
                        placeholder="Search creators..."
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm transition focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-cyan-400"
                        autoFocus
                        onClick={(e) => e.stopPropagation()}
                      />
                    </div>

                    <div className="space-y-1.5">
                      {users
                        .filter((user) =>
                          user.name.toLowerCase().includes(creatorSearchQuery.toLowerCase()) ||
                          user.email.toLowerCase().includes(creatorSearchQuery.toLowerCase())
                        )
                        .map((option) => (
                          <label
                            key={option.id}
                            className="flex cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-sm text-slate-700 dark:text-slate-200 transition hover:bg-slate-100 dark:hover:bg-slate-800/80"
                          >
                            <div className="flex-1 min-w-0">
                              <div className="font-medium text-slate-900 dark:text-slate-100">{option.name}</div>
                              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{option.email}</div>
                            </div>
                            <input
                              type="checkbox"
                              className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-cyan-400 focus:ring-cyan-400 ml-2 flex-shrink-0"
                              checked={selectedCreators.includes(option.id)}
                              onChange={() => toggleCreator(option.id)}
                            />
                          </label>
                        ))}
                      {users.filter((user) =>
                        user.name.toLowerCase().includes(creatorSearchQuery.toLowerCase()) ||
                        user.email.toLowerCase().includes(creatorSearchQuery.toLowerCase())
                      ).length === 0 && (
                        <p className="px-3 py-2 text-sm text-slate-500 dark:text-slate-400 text-center">
                          No creators found
                        </p>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="relative">
              <FilterButton
                label="Flag"
                count={selectedFlags.length}
                active={selectedFlags.length > 0}
                open={flagOpen}
                onClick={() => {
                  setFlagOpen((open) => !open);
                  setStatusOpen(false);
                  setAssigneeOpen(false);
                  setAssigneeSearchQuery('');
                  setCreatorOpen(false);
                  setCreatorSearchQuery('');
                  setDepartmentOpen(false);
                  setMoreFiltersOpen(false);
                  setDepartmentSearchQuery('');
                }}
              />
              {flagOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setFlagOpen(false)}
                  />
                  <div className="absolute left-0 top-full z-40 mt-2 w-64 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/95 p-3 shadow-2xl shadow-cyan-900/40 backdrop-blur">
                    <p className="mb-2 px-1 text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-500">
                      Filter by flag
                    </p>
                    <div className="space-y-1.5">
                      {flagsLoading ? (
                        <div className="px-3 py-2 text-sm text-slate-500 dark:text-slate-400">Loading flags...</div>
                      ) : flags.length === 0 ? (
                        <div className="px-3 py-2 text-sm text-slate-500 dark:text-slate-400">No flags available</div>
                      ) : (
                        flags.map((flag) => {
                          // Map flag name to TaskFlag enum if it matches, otherwise use name directly
                          const flagKey = Object.keys(FLAG_META).find(
                            (key) => FLAG_META[key as TaskFlag].label.toLowerCase() === flag.name.toLowerCase()
                          ) as TaskFlag | undefined;
                          
                          // Use flag name as the identifier for filtering
                          const flagIdentifier = flagKey || flag.name;
                          const flagMeta = flagKey ? FLAG_META[flagKey] : { label: flag.name, icon: '•' };
                          
                          return (
                        <label
                              key={flag.id}
                          className="flex cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-sm text-slate-700 dark:text-slate-200 transition hover:bg-slate-100 dark:hover:bg-slate-800/80"
                        >
                          <span className="flex items-center gap-2">
                                <span 
                                  className="w-3 h-3 rounded-full"
                                  style={{ backgroundColor: flag.color }}
                                  title={flag.name}
                                />
                                {flagMeta.label}
                          </span>
                          <input
                            type="checkbox"
                            className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-cyan-400 focus:ring-cyan-400"
                                checked={selectedFlags.includes(flagIdentifier as TaskFlag)}
                                onChange={() => toggleFlag(flagIdentifier as TaskFlag)}
                          />
                        </label>
                          );
                        })
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* More Filters Dropdown - Desktop (Department + Date Ranges) */}
            <div className="relative">
              <FilterButton
                label="More Filters"
                count={moreFiltersCount}
                active={hasMoreFilters}
                open={moreFiltersOpen}
                onClick={() => {
                  setMoreFiltersOpen((open) => !open);
                  setStatusOpen(false);
                  setAssigneeOpen(false);
                  setAssigneeSearchQuery('');
                  setCreatorOpen(false);
                  setCreatorSearchQuery('');
                  setFlagOpen(false);
                  setDepartmentOpen(false);
                }}
              />
              {moreFiltersOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => {
                      setMoreFiltersOpen(false);
                      setDepartmentSearchQuery('');
                    }}
                  />
                  <div className="absolute left-0 top-full z-40 mt-2 w-80 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/95 p-4 shadow-2xl shadow-cyan-900/40 backdrop-blur">
                    {/* Department Filter Section */}
                    <div className="mb-6">
                      <p className="mb-2 px-1 text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-500 font-semibold">
                        Department
                      </p>
                      {/* Search Input */}
                      <div className="mb-3">
                        <input
                          type="text"
                          value={departmentSearchQuery}
                          onChange={(e) => setDepartmentSearchQuery(e.target.value)}
                          placeholder="Search departments..."
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm transition focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-cyan-400"
                          autoFocus
                          onClick={(e) => e.stopPropagation()}
                        />
                      </div>
                      <div className="max-h-48 overflow-y-auto space-y-1.5">
                        {departmentsLoading ? (
                          <div className="px-3 py-2 text-sm text-slate-500 dark:text-slate-400">Loading departments...</div>
                        ) : departments.length === 0 ? (
                          <div className="px-3 py-2 text-sm text-slate-500 dark:text-slate-400">No departments available</div>
                        ) : (
                          departments
                            .filter((dept) =>
                              dept.name.toLowerCase().includes(departmentSearchQuery.toLowerCase())
                            )
                            .map((department) => (
                              <label
                                key={department.id}
                                className="flex cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-sm text-slate-700 dark:text-slate-200 transition hover:bg-slate-100 dark:hover:bg-slate-800/80"
                              >
                                <span>{department.name}</span>
                                <input
                                  type="checkbox"
                                  className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-cyan-400 focus:ring-cyan-400"
                                  checked={selectedDepartments.includes(department.id)}
                                  onChange={() => toggleDepartment(department.id)}
                                />
                              </label>
                            ))
                        )}
                        {departments.filter((dept) =>
                          dept.name.toLowerCase().includes(departmentSearchQuery.toLowerCase())
                        ).length === 0 && departments.length > 0 && (
                          <p className="px-3 py-2 text-sm text-slate-500 dark:text-slate-400 text-center">
                            No departments found
                          </p>
                        )}
                      </div>
                      {selectedDepartments.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            selectedDepartments.forEach((deptId) => toggleDepartment(deptId));
                          }}
                          className="mt-2 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 transition hover:bg-slate-50 dark:hover:bg-slate-700"
                        >
                          Clear Departments
                        </button>
                      )}
                    </div>

                    {/* Date Ranges Section */}
                    <div className="mb-4">
                      <p className="mb-3 px-1 text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-500 font-semibold">
                        Date Ranges
                      </p>
                      
                      {/* Start Date Range */}
                      <div className="mb-4">
                        <label className="mb-2 block text-xs font-medium text-slate-700 dark:text-slate-300">
                          Start Date
                        </label>
            <div className="flex items-center gap-2">
                          <div className="flex-1">
                <ModernCalendar
                  value={startDateFrom ? (() => {
                    try {
                      const date = new Date(startDateFrom);
                      return isNaN(date.getTime()) ? null : date;
                    } catch {
                      return null;
                    }
                  })() : null}
                  onChange={(date) => setStartDateRange(date ? date.toISOString().split('T')[0] : null, startDateTo)}
                  placeholder="From"
                />
              </div>
              <svg className="h-4 w-4 text-slate-400 dark:text-slate-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
              </svg>
                          <div className="flex-1">
                            <ModernCalendar
                              value={startDateTo ? (() => {
                                try {
                                  const date = new Date(startDateTo);
                                  return isNaN(date.getTime()) ? null : date;
                                } catch {
                                  return null;
                                }
                              })() : null}
                              onChange={(date) => setStartDateRange(startDateFrom, date ? date.toISOString().split('T')[0] : null)}
                              placeholder="To"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Due Date Range */}
                      <div className="mb-4">
                        <label className="mb-2 block text-xs font-medium text-slate-700 dark:text-slate-300">
                          Due Date
                        </label>
                        <div className="flex items-center gap-2">
                          <div className="flex-1">
                            <ModernCalendar
                              value={dueDateFrom ? (() => {
                                try {
                                  const date = new Date(dueDateFrom);
                                  return isNaN(date.getTime()) ? null : date;
                                } catch {
                                  return null;
                                }
                              })() : null}
                              onChange={(date) => setDueDateRange(date ? date.toISOString().split('T')[0] : null, dueDateTo)}
                              placeholder="From"
                            />
                          </div>
                          <svg className="h-4 w-4 text-slate-400 dark:text-slate-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                          </svg>
                          <div className="flex-1">
                <ModernCalendar
                  value={dueDateTo ? (() => {
                    try {
                      const date = new Date(dueDateTo);
                      return isNaN(date.getTime()) ? null : date;
                    } catch {
                      return null;
                    }
                  })() : null}
                  onChange={(date) => setDueDateRange(dueDateFrom, date ? date.toISOString().split('T')[0] : null)}
                  placeholder="To"
                />
                          </div>
              </div>
                      </div>

                      {/* Clear Date Filters Button */}
                      {(startDateFrom || startDateTo || dueDateFrom || dueDateTo) && (
                        <button
                          type="button"
                          onClick={() => {
                            setStartDateRange(null, null);
                            setDueDateRange(null, null);
                          }}
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 transition hover:bg-slate-50 dark:hover:bg-slate-700"
                        >
                          Clear Date Filters
                        </button>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Quick Filters Dropdown - Desktop */}
            <div className="relative">
            <button
              type="button"
                onClick={() => {
                  setQuickFiltersOpen(!quickFiltersOpen);
                  setStatusOpen(false);
                  setAssigneeOpen(false);
                  setAssigneeSearchQuery('');
                  setCreatorOpen(false);
                  setCreatorSearchQuery('');
                  setFlagOpen(false);
                  setMoreFiltersOpen(false);
                  setDepartmentSearchQuery('');
                }}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-cyan-400 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-slate-900 ${
                  showOverdueOnly || showParentRecurringOnly || showChildTasksOnly || showPendingRemindersOnly
                    ? 'border-cyan-500/60 dark:border-cyan-500/60 bg-cyan-50 dark:bg-cyan-500/10 text-cyan-700 dark:text-cyan-200'
                  : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800/80'
              }`}
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
              </svg>
                Quick
                {(showOverdueOnly || showParentRecurringOnly || showChildTasksOnly || showPendingRemindersOnly) && (
                  <span className="rounded-full bg-cyan-100 dark:bg-cyan-500/30 px-2 py-0.5 text-xs text-cyan-700 dark:text-cyan-100">
                    {(showOverdueOnly ? 1 : 0) + (showParentRecurringOnly ? 1 : 0) + (showChildTasksOnly ? 1 : 0) + (showPendingRemindersOnly ? 1 : 0)}
                  </span>
                )}
                <DropdownCaret open={quickFiltersOpen} />
            </button>
              {quickFiltersOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setQuickFiltersOpen(false)}
                  />
                  <div className="absolute left-0 top-full z-40 mt-2 w-56 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/95 p-2 shadow-2xl shadow-cyan-900/40 backdrop-blur">
                    <label className="flex cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-sm text-slate-700 dark:text-slate-200 transition hover:bg-slate-100 dark:hover:bg-slate-800/80">
                      <span className="flex items-center gap-2">
                        <svg className="h-4 w-4 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                        Overdue Only
                      </span>
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-red-400 focus:ring-red-400"
                        checked={showOverdueOnly}
                        onChange={() => toggleOverdueFilter()}
                      />
                    </label>
                    <label className="flex cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-sm text-slate-700 dark:text-slate-200 transition hover:bg-slate-100 dark:hover:bg-slate-800/80">
                      <span className="flex items-center gap-2">
                        <span className="inline-flex items-center justify-center rounded-full bg-cyan-100 dark:bg-cyan-900/30 px-1.5 py-0.5">
                          <span className="text-xs font-semibold text-cyan-600 dark:text-cyan-400">P</span>
                        </span>
                        Parent Recurring
                      </span>
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-cyan-400 focus:ring-cyan-400"
                        checked={showParentRecurringOnly}
                        onChange={() => toggleParentRecurringFilter()}
                      />
                    </label>
                    <label className="flex cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-sm text-slate-700 dark:text-slate-200 transition hover:bg-slate-100 dark:hover:bg-slate-800/80">
                      <span className="flex items-center gap-2">
                        <svg className="h-4 w-4 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
                        </svg>
                        Child Tasks
                      </span>
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-blue-400 focus:ring-blue-400"
                        checked={showChildTasksOnly}
                        onChange={() => toggleChildTasksFilter()}
                      />
                    </label>
                    <label className="flex cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-sm text-slate-700 dark:text-slate-200 transition hover:bg-slate-100 dark:hover:bg-slate-800/80">
                      <span className="flex items-center gap-2">
                        <svg className="h-4 w-4 text-amber-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                        </svg>
                        Pending Reminders
                      </span>
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-amber-400 focus:ring-amber-400"
                        checked={showPendingRemindersOnly}
                        onChange={() => togglePendingRemindersFilter()}
                      />
                    </label>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Me Mode, Refresh, and Columns buttons - aligned to the right */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <ListSortControl tabId="tasks" />
          {onToggleMeMode && (
            <button
              onClick={onToggleMeMode}
              className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition whitespace-nowrap ${
                meMode
                  ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-900/30 dark:text-indigo-300'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
              title={meMode ? 'Show all tasks' : 'Show only tasks assigned to me'}
            >
              {meMode ? 'Me Mode' : 'All Tasks'}
            </button>
          )}
          {onRefresh && (
            <button
              onClick={onRefresh}
              disabled={isLoading}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 disabled:opacity-50"
              title="Refresh tasks"
            >
              <svg
                className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                />
              </svg>
            </button>
          )}
          <button
            type="button"
            onClick={handleExport}
            disabled={isExporting}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 disabled:opacity-50"
            title="Export tasks to Excel"
          >
            <svg
              className={`h-4 w-4 ${isExporting ? 'animate-pulse' : ''}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
              />
            </svg>
          </button>
          {showColumnsButton && (
            <button
              type="button"
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/70 px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 transition hover:border-cyan-500 dark:hover:border-cyan-500 hover:text-cyan-600 dark:hover:text-cyan-200 focus:outline-none focus:ring-2 focus:ring-cyan-400 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-slate-900"
            >
              Columns
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {filterChips.map((chip) => (
          <FilterChip key={chip.key} label={chip.label} onRemove={chip.remove} />
        ))}
        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              clearAllFilters();
              setStatusOpen(false);
              setAssigneeOpen(false);
              setAssigneeSearchQuery('');
              setCreatorOpen(false);
              setCreatorSearchQuery('');
              setFlagOpen(false);
              setFiltersOpen(false);
            }}
            className="inline-flex items-center gap-2 rounded-full border border-cyan-500/40 dark:border-cyan-500/40 bg-cyan-50 dark:bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-700 dark:text-cyan-200 transition hover:border-cyan-400 dark:hover:border-cyan-400 hover:bg-cyan-100 dark:hover:bg-cyan-500/20 focus:outline-none focus:ring-2 focus:ring-cyan-400"
          >
            Clear all
          </button>
        )}
      </div>
        </>
      )}
    </div>
  );
};

export default TasksToolbar;
