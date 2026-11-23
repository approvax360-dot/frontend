import { useMemo } from 'react';
import { useFilterStore } from '../stores/filterStore';
import { useProjectStore } from '../stores/projectStore';

/** Scope for focus-card bucket counts — project/folder + user Me Mode only (no preset filters). */
export function useWorkspaceFocusScopeParams() {
  const filterStore = useFilterStore();
  const { selectedProjectId, selectedFolderId } = useProjectStore();

  return useMemo(
    () => ({
      projectId:
        selectedProjectId && selectedProjectId !== 'all' ? selectedProjectId : null,
      folderId: selectedFolderId || null,
      meMode: filterStore.meMode,
    }),
    [selectedProjectId, selectedFolderId, filterStore.meMode],
  );
}

/** Shared workspace list/focus filter params. */
export function useWorkspaceFilterParams() {
  const filterStore = useFilterStore();
  const { selectedProjectId, selectedFolderId } = useProjectStore();

  return useMemo(() => {
    const statusFilter = filterStore.selectedStatuses.filter((s) => s !== 'overdue');

    return {
      projectId:
        selectedProjectId && selectedProjectId !== 'all' ? selectedProjectId : null,
      folderId: selectedFolderId || null,
      status: statusFilter.length > 0 ? statusFilter : undefined,
      assigneeId:
        filterStore.selectedAssignees.length > 0
          ? filterStore.selectedAssignees
          : null,
      creatorId:
        filterStore.selectedCreators.length > 0
          ? filterStore.selectedCreators
          : null,
      departmentId:
        filterStore.selectedDepartments.length > 0
          ? filterStore.selectedDepartments
          : null,
      showOverdueOnly: filterStore.showOverdueOnly,
      showParentRecurringOnly: filterStore.showParentRecurringOnly,
      showChildTasksOnly: filterStore.showChildTasksOnly,
      showPendingRemindersOnly: filterStore.showPendingRemindersOnly,
      dueDateFrom: filterStore.dueDateFrom,
      dueDateTo: filterStore.dueDateTo,
      search:
        filterStore.searchQuery && filterStore.searchQuery.trim().length > 0
          ? filterStore.searchQuery.trim()
          : undefined,
      meMode: filterStore.meMode,
    };
  }, [
    selectedProjectId,
    selectedFolderId,
    filterStore.selectedStatuses,
    filterStore.selectedAssignees,
    filterStore.selectedCreators,
    filterStore.selectedDepartments,
    filterStore.showOverdueOnly,
    filterStore.showParentRecurringOnly,
    filterStore.showChildTasksOnly,
    filterStore.showPendingRemindersOnly,
    filterStore.dueDateFrom,
    filterStore.dueDateTo,
    filterStore.searchQuery,
    filterStore.meMode,
  ]);
}

/** Full list query params including focus-card filters. */
export function useWorkspaceListParams(page = 1, pageSize = 50) {
  const scope = useWorkspaceFilterParams();
  const filterStore = useFilterStore();

  return useMemo(
    () => ({
      page,
      pageSize,
      projectId: scope.projectId,
      folderId: scope.folderId,
      status: scope.status,
      assigneeId: scope.assigneeId,
      creatorId: scope.creatorId,
      departmentId: scope.departmentId,
      showOverdueOnly: scope.showOverdueOnly,
      showParentRecurringOnly: scope.showParentRecurringOnly,
      showChildTasksOnly: scope.showChildTasksOnly,
      showPendingRemindersOnly: scope.showPendingRemindersOnly,
      showNeedsAttentionOnly: filterStore.showNeedsAttentionOnly,
      showCompletedThisMonthOnly: filterStore.showCompletedThisMonthOnly,
      dueDateFrom: scope.dueDateFrom,
      dueDateTo: scope.dueDateTo,
      search: scope.search,
      meMode: scope.meMode,
    }),
    [scope, page, pageSize, filterStore.showNeedsAttentionOnly, filterStore.showCompletedThisMonthOnly],
  );
}

export function buildWorkspaceApiParams(
  params: ReturnType<typeof useWorkspaceFilterParams> extends () => infer R ? R : never,
  extras?: {
    page?: number;
    pageSize?: number;
    showNeedsAttentionOnly?: boolean;
    showCompletedThisMonthOnly?: boolean;
  },
): Record<string, unknown> {
  const queryParams: Record<string, unknown> = { ...extras };

  if (params.folderId) {
    queryParams.folderId = params.folderId;
  } else if (params.projectId) {
    queryParams.projectId = params.projectId;
  }
  if (params.status?.length) {
    queryParams.status = params.status;
  }
  if (params.assigneeId) {
    queryParams.assigneeId = params.assigneeId;
  }
  if (params.creatorId) {
    queryParams.creatorId = params.creatorId;
  }
  if (params.departmentId) {
    queryParams.departmentId = params.departmentId;
  }
  if (params.showOverdueOnly) {
    queryParams.showOverdueOnly = 'true';
  }
  if (params.showParentRecurringOnly) {
    queryParams.showParentRecurringOnly = 'true';
  }
  if (params.showChildTasksOnly) {
    queryParams.showChildTasksOnly = 'true';
  }
  if (params.showPendingRemindersOnly) {
    queryParams.showPendingRemindersOnly = 'true';
  }
  if (extras?.showNeedsAttentionOnly) {
    queryParams.showNeedsAttentionOnly = 'true';
  }
  if (extras?.showCompletedThisMonthOnly) {
    queryParams.showCompletedThisMonthOnly = 'true';
  }
  if (params.dueDateFrom) {
    queryParams.dueDateFrom = params.dueDateFrom;
  }
  if (params.dueDateTo) {
    queryParams.dueDateTo = params.dueDateTo;
  }
  if (params.search) {
    queryParams.search = params.search;
  }
  if (params.meMode) {
    queryParams.meMode = 'true';
  }

  return queryParams;
}
