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

      setSearchQuery: (query) => set({ searchQuery: query }),

      toggleStatus: (status) =>
        set((state) => ({
          selectedStatuses: state.selectedStatuses.includes(status)
            ? state.selectedStatuses.filter((s) => s !== status)
            : [...state.selectedStatuses, status],
        })),

      toggleAssignee: (assigneeId) =>
        set((state) => ({
          selectedAssignees: state.selectedAssignees.includes(assigneeId)
            ? state.selectedAssignees.filter((a) => a !== assigneeId)
            : [...state.selectedAssignees, assigneeId],
        })),

      toggleFlag: (flag) =>
        set((state) => ({
          selectedFlags: state.selectedFlags.includes(flag)
            ? state.selectedFlags.filter((f) => f !== flag)
            : [...state.selectedFlags, flag],
        })),

      toggleDepartment: (departmentId) =>
        set((state) => ({
          selectedDepartments: state.selectedDepartments.includes(departmentId)
            ? state.selectedDepartments.filter((d) => d !== departmentId)
            : [...state.selectedDepartments, departmentId],
        })),

      setProject: (projectId) => set({ selectedProject: projectId }),

      setStartDateRange: (from, to) =>
        set({ startDateFrom: from, startDateTo: to }),

      setDueDateRange: (from, to) => set({ dueDateFrom: from, dueDateTo: to }),

      toggleOverdueFilter: () =>
        set((state) => ({ showOverdueOnly: !state.showOverdueOnly })),

      toggleParentRecurringFilter: () =>
        set((state) => ({ showParentRecurringOnly: !state.showParentRecurringOnly })),

      toggleChildTasksFilter: () =>
        set((state) => ({ showChildTasksOnly: !state.showChildTasksOnly })),

      togglePendingRemindersFilter: () =>
        set((state) => ({ showPendingRemindersOnly: !state.showPendingRemindersOnly })),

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
        }),
    }),
    {
      name: 'nagrik-task-filters',
    }
  )
);

