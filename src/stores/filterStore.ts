import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { TaskFlag } from '../types/task';

export type FocusPreset =
  | 'none'
  | 'needsAttention'
  | 'dueToday'
  | 'overdue'
  | 'inProgress'
  | 'completedMonth';

function todayDateOnly(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

interface FilterStore {
  searchQuery: string;
  selectedStatuses: string[];
  selectedAssignees: string[];
  selectedCreators: string[];
  selectedFlags: TaskFlag[];
  selectedDepartments: string[];
  selectedProject: string | null;
  startDateFrom: string | null;
  startDateTo: string | null;
  dueDateFrom: string | null;
  dueDateTo: string | null;
  showOverdueOnly: boolean;
  showParentRecurringOnly: boolean;
  showChildTasksOnly: boolean;
  showPendingRemindersOnly: boolean;
  showNeedsAttentionOnly: boolean;
  showCompletedThisMonthOnly: boolean;
  focusPreset: FocusPreset;
  forceMeMode: boolean;
  meMode: boolean;
  currentPage: number;

  setSearchQuery: (query: string) => void;
  toggleMeMode: () => void;
  toggleStatus: (status: string) => void;
  toggleAssignee: (assigneeId: string) => void;
  toggleCreator: (creatorId: string) => void;
  toggleFlag: (flag: TaskFlag) => void;
  toggleDepartment: (departmentId: string) => void;
  setProject: (projectId: string | null) => void;
  setStartDateRange: (from: string | null, to: string | null) => void;
  setDueDateRange: (from: string | null, to: string | null) => void;
  toggleOverdueFilter: () => void;
  toggleParentRecurringFilter: () => void;
  toggleChildTasksFilter: () => void;
  togglePendingRemindersFilter: () => void;
  applyFocusPreset: (preset: FocusPreset) => void;
  clearFocusPreset: () => void;
  setCurrentPage: (page: number) => void;
  clearAllFilters: () => void;
}

export const useFilterStore = create<FilterStore>()(
  persist(
    (set) => ({
      searchQuery: '',
      selectedStatuses: [],
      selectedAssignees: [],
      selectedCreators: [],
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
      showNeedsAttentionOnly: false,
      showCompletedThisMonthOnly: false,
      focusPreset: 'none' as FocusPreset,
      forceMeMode: false,
      meMode:
        typeof localStorage !== 'undefined' &&
        localStorage.getItem('taskflow-me-mode') === 'true',
      currentPage: 1,

      setSearchQuery: (query) => set({ searchQuery: query, currentPage: 1 }),

      toggleMeMode: () =>
        set((state) => {
          const effective = state.meMode || state.forceMeMode;
          const next = !effective;
          localStorage.setItem('taskflow-me-mode', String(next));
          return {
            meMode: next,
            forceMeMode: false,
            currentPage: 1,
          };
        }),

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

      toggleCreator: (creatorId) =>
        set((state) => ({
          selectedCreators: state.selectedCreators.includes(creatorId)
            ? state.selectedCreators.filter((c) => c !== creatorId)
            : [...state.selectedCreators, creatorId],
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

      applyFocusPreset: (preset) => {
        const today = todayDateOnly();
        const base = {
          searchQuery: '',
          selectedStatuses: [] as string[],
          selectedAssignees: [] as string[],
          selectedCreators: [] as string[],
          selectedFlags: [] as TaskFlag[],
          selectedDepartments: [] as string[],
          startDateFrom: null as string | null,
          startDateTo: null as string | null,
          dueDateFrom: null as string | null,
          dueDateTo: null as string | null,
          showOverdueOnly: false,
          showParentRecurringOnly: false,
          showChildTasksOnly: false,
          showPendingRemindersOnly: false,
          showNeedsAttentionOnly: false,
          showCompletedThisMonthOnly: false,
          focusPreset: preset,
          currentPage: 1,
        };

        switch (preset) {
          case 'needsAttention':
            set({ ...base, showNeedsAttentionOnly: true });
            break;
          case 'dueToday':
            set({ ...base, dueDateFrom: today, dueDateTo: today });
            break;
          case 'overdue':
            set({ ...base, showOverdueOnly: true });
            break;
          case 'inProgress':
            set({ ...base, selectedStatuses: ['in_progress'] });
            break;
          case 'completedMonth':
            set({ ...base, showCompletedThisMonthOnly: true });
            break;
          default:
            set({ ...base, focusPreset: 'none', forceMeMode: false });
        }
      },

      clearFocusPreset: () =>
        set({
          showNeedsAttentionOnly: false,
          showCompletedThisMonthOnly: false,
          showOverdueOnly: false,
          dueDateFrom: null,
          dueDateTo: null,
          selectedStatuses: [],
          focusPreset: 'none',
          forceMeMode: false,
          currentPage: 1,
        }),

      setCurrentPage: (page) => set({ currentPage: page }),

      clearAllFilters: () =>
        set({
          searchQuery: '',
          selectedStatuses: [],
          selectedAssignees: [],
          selectedCreators: [],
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
          showNeedsAttentionOnly: false,
          showCompletedThisMonthOnly: false,
          focusPreset: 'none' as FocusPreset,
          forceMeMode: false,
          currentPage: 1,
        }),
    }),
    {
      name: 'nagrik-task-filters',
    }
  )
);

