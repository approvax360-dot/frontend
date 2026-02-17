import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { TaskFlag } from '../types/task';

interface FilterStore {
  searchQuery: string;
  selectedStatuses: string[];
  selectedAssignees: string[];
  selectedFlags: TaskFlag[];
  selectedDepartments: string[];
  selectedProject: string | null;
  startDateFrom: string | null;
  startDateTo: string | null;
  dueDateFrom: string | null;
  dueDateTo: string | null;
  showOverdueOnly: boolean;
  showParentRecurringOnly: boolean; // Filter to show only parent recurring tasks
  showChildTasksOnly: boolean; // Filter to show only child task instances
  showPendingRemindersOnly: boolean; // Filter to show only tasks with pending reminders (bell icon)
  currentPage: number; // Persisted page number so navigating back preserves position

  setSearchQuery: (query: string) => void;
  toggleStatus: (status: string) => void;
  toggleAssignee: (assigneeId: string) => void;
  toggleFlag: (flag: TaskFlag) => void;
  toggleDepartment: (departmentId: string) => void;
  setProject: (projectId: string | null) => void;
  setStartDateRange: (from: string | null, to: string | null) => void;
  setDueDateRange: (from: string | null, to: string | null) => void;
  toggleOverdueFilter: () => void;
  toggleParentRecurringFilter: () => void;
  toggleChildTasksFilter: () => void;
  togglePendingRemindersFilter: () => void;
  setCurrentPage: (page: number) => void;
  clearAllFilters: () => void;
}

export const useFilterStore = create<FilterStore>()(
  persist(
    (set) => ({
      searchQuery: '',
      selectedStatuses: [],
      selectedAssignees: [],
      selectedFlags: [],
      selectedDepartments: [],
      selectedProject: null,
      startDateFrom: null,
      startDateTo: null,
      dueDateFrom: null,
      dueDateTo: null,
      showOverdueOnly: false,
      showParentRecurringOnly: false,
      showChildTasksOnly: false,
      showPendingRemindersOnly: false,
      currentPage: 1,

      setSearchQuery: (query) => set({ searchQuery: query, currentPage: 1 }),

      toggleStatus: (status) =>
        set((state) => ({
          selectedStatuses: state.selectedStatuses.includes(status)
            ? state.selectedStatuses.filter((s) => s !== status)
            : [...state.selectedStatuses, status],
          currentPage: 1,
        })),

      toggleAssignee: (assigneeId) =>
        set((state) => ({
          selectedAssignees: state.selectedAssignees.includes(assigneeId)
            ? state.selectedAssignees.filter((a) => a !== assigneeId)
            : [...state.selectedAssignees, assigneeId],
          currentPage: 1,
        })),

      toggleFlag: (flag) =>
        set((state) => ({
          selectedFlags: state.selectedFlags.includes(flag)
            ? state.selectedFlags.filter((f) => f !== flag)
            : [...state.selectedFlags, flag],
          currentPage: 1,
        })),

      toggleDepartment: (departmentId) =>
        set((state) => ({
          selectedDepartments: state.selectedDepartments.includes(departmentId)
            ? state.selectedDepartments.filter((d) => d !== departmentId)
            : [...state.selectedDepartments, departmentId],
          currentPage: 1,
        })),

      setProject: (projectId) => set({ selectedProject: projectId, currentPage: 1 }),

      setStartDateRange: (from, to) =>
        set({ startDateFrom: from, startDateTo: to, currentPage: 1 }),

      setDueDateRange: (from, to) => set({ dueDateFrom: from, dueDateTo: to, currentPage: 1 }),

      toggleOverdueFilter: () =>
        set((state) => ({ showOverdueOnly: !state.showOverdueOnly, currentPage: 1 })),

      toggleParentRecurringFilter: () =>
        set((state) => ({ showParentRecurringOnly: !state.showParentRecurringOnly, currentPage: 1 })),

      toggleChildTasksFilter: () =>
        set((state) => ({ showChildTasksOnly: !state.showChildTasksOnly, currentPage: 1 })),

      togglePendingRemindersFilter: () =>
        set((state) => ({ showPendingRemindersOnly: !state.showPendingRemindersOnly, currentPage: 1 })),

      setCurrentPage: (page) => set({ currentPage: page }),

      clearAllFilters: () =>
        set({
          searchQuery: '',
          selectedStatuses: [],
          selectedAssignees: [],
          selectedFlags: [],
          selectedDepartments: [],
          startDateFrom: null,
          startDateTo: null,
          dueDateFrom: null,
          dueDateTo: null,
          showOverdueOnly: false,
          showParentRecurringOnly: false,
          showChildTasksOnly: false,
          showPendingRemindersOnly: false,
          currentPage: 1,
        }),
    }),
    {
      name: 'nagrik-task-filters',
    }
  )
);

