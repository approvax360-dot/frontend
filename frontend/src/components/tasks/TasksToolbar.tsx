import { useEffect, useMemo, useRef, useState } from 'react';
import { useFilterStore } from '../../stores/filterStore';
import { TASK_FLAGS } from '../../types/task';
import type { TaskFlag } from '../../types/task';
import ModernCalendar from '../shared/ModernCalendar';
import api from '../../services/api';

interface TasksToolbarProps {
  users: Array<{ id: string; name: string; email: string }>;
  showColumnsButton?: boolean;
  meMode?: boolean;
  onToggleMeMode?: () => void;
  onRefresh?: () => void;
  isLoading?: boolean;
}

const STATUS_META = {
  open: { label: 'Open', chipClass: 'bg-slate-700/70 text-slate-200' },
  in_progress: { label: 'In Progress', chipClass: 'bg-amber-400/80 text-slate-900' },
  pending_approval: { label: 'Pending Approval', chipClass: 'bg-violet-400/80 text-slate-900' },
  completed: { label: 'Completed', chipClass: 'bg-emerald-300/80 text-emerald-900' },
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
  meMode,
  onToggleMeMode,
  onRefresh,
  isLoading = false
}: TasksToolbarProps) => {
  const {
    searchQuery,
    setSearchQuery,
    selectedStatuses,
    toggleStatus,
    selectedAssignees,
    toggleAssignee,
    selectedFlags,
    toggleFlag,
    startDateFrom,
    startDateTo,
    setStartDateRange,
    dueDateFrom,
    dueDateTo,
    setDueDateRange,
    clearAllFilters,
  } = useFilterStore();
  
  // Project selection is now shown in the header, not in toolbar

  const [statusOpen, setStatusOpen] = useState(false);
  const [assigneeOpen, setAssigneeOpen] = useState(false);
  const [flagOpen, setFlagOpen] = useState(false);
  const [flags, setFlags] = useState<Flag[]>([]);
  const [flagsLoading, setFlagsLoading] = useState(false);
  const searchRef = useRef<HTMLInputElement | null>(null);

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

    return chips;
  }, [
    selectedStatuses,
    selectedAssignees,
    selectedFlags,
    startDateFrom,
    startDateTo,
    dueDateFrom,
    dueDateTo,
    users,
    toggleStatus,
    toggleAssignee,
    toggleFlag,
    setStartDateRange,
    setDueDateRange,
    flags,
  ]);

  const hasFilters = filterChips.length > 0;

  return (
    <div className="space-y-3 px-4 py-4 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1 overflow-hidden rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/70">
            <input
              ref={searchRef}
              type="text"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search tasks, assignees, keywords…"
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
                  setFlagOpen(false);
                }}
              />
              {statusOpen && (
                <>
                  <div
                    className="fixed inset-0 z-20"
                    onClick={() => setStatusOpen(false)}
                  />
                  <div className="absolute left-0 top-full z-30 mt-2 w-64 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/95 p-3 shadow-2xl shadow-cyan-900/40 backdrop-blur">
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
                  setAssigneeOpen((open) => !open);
                  setStatusOpen(false);
                  setFlagOpen(false);
                }}
              />
              {assigneeOpen && (
                <>
                  <div
                    className="fixed inset-0 z-20"
                    onClick={() => setAssigneeOpen(false)}
                  />
                  <div className="absolute left-0 top-full z-30 mt-2 w-72 max-h-72 overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/95 p-3 shadow-2xl shadow-cyan-900/40 backdrop-blur">
                    <p className="mb-2 px-1 text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-500">
                      Filter by assignee
                    </p>
                    <div className="space-y-1.5">
                      {users.map((option) => (
                        <label
                          key={option.id}
                          className="flex cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-sm text-slate-700 dark:text-slate-200 transition hover:bg-slate-100 dark:hover:bg-slate-800/80"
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
                }}
              />
              {flagOpen && (
                <>
                  <div
                    className="fixed inset-0 z-20"
                    onClick={() => setFlagOpen(false)}
                  />
                  <div className="absolute left-0 top-full z-30 mt-2 w-64 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/95 p-3 shadow-2xl shadow-cyan-900/40 backdrop-blur">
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
                                checked={selectedFlags.includes(flagIdentifier)}
                                onChange={() => toggleFlag(flagIdentifier)}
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

            {/* Separate Start Date and End Date filters with visual flow - no boxes */}
            <div className="flex items-center gap-2">
              {/* Start Date - Icon only */}
              <div className="relative group">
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
                <span className="absolute -top-6 left-0 hidden group-hover:block bg-slate-900 dark:bg-slate-800 text-xs text-slate-300 dark:text-slate-200 px-2 py-1 rounded whitespace-nowrap z-50">
                  Start Date
                </span>
              </div>
              
              {/* Arrow indicator */}
              <svg className="h-4 w-4 text-slate-400 dark:text-slate-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
              </svg>
              
              {/* End Date - Icon only */}
              <div className="relative group">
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
                <span className="absolute -top-6 left-0 hidden group-hover:block bg-slate-900 dark:bg-slate-800 text-xs text-slate-300 dark:text-slate-200 px-2 py-1 rounded whitespace-nowrap z-50">
                  End Date
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Me Mode, Refresh, and Columns buttons - aligned to the right */}
        <div className="flex items-center gap-2 flex-shrink-0">
          {onToggleMeMode && (
            <button
              onClick={onToggleMeMode}
              className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition whitespace-nowrap ${
                meMode
                  ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-900/30 dark:text-indigo-300'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
              title={meMode ? 'Show all tasks' : 'Show only my tasks'}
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
              setFlagOpen(false);
            }}
            className="inline-flex items-center gap-2 rounded-full border border-cyan-500/40 dark:border-cyan-500/40 bg-cyan-50 dark:bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-700 dark:text-cyan-200 transition hover:border-cyan-400 dark:hover:border-cyan-400 hover:bg-cyan-100 dark:hover:bg-cyan-500/20 focus:outline-none focus:ring-2 focus:ring-cyan-400"
          >
            Clear all
          </button>
        )}
      </div>
    </div>
  );
};

export default TasksToolbar;
