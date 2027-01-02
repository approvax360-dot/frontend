import { useQuery, UseQueryResult } from 'react-query';
import api from '../services/api';
import type {
  TaskSummaryPageDto,
  TaskSummaryQueryParams,
  TaskSummaryQueryResult,
} from '../types/taskSummary';

interface UseTaskSummaryQueryOptions {
  enabled?: boolean;
  staleTime?: number;
  cacheTime?: number;
}

/**
 * Workspace task list — shared by TasksTableView and TasksListView.
 * Business question: what requires my attention right now?
 */
export const useTaskSummaryQuery = (
  params: TaskSummaryQueryParams = {},
  options: UseTaskSummaryQueryOptions = {},
): UseQueryResult<TaskSummaryQueryResult, Error> => {
  const {
    page = 1,
    pageSize = 50,
    projectId,
    folderId,
    status = [],
    assigneeId,
    creatorId,
    departmentId,
    showOverdueOnly = false,
    showParentRecurringOnly = false,
    showChildTasksOnly = false,
    showPendingRemindersOnly = false,
    showNeedsAttentionOnly = false,
    showCompletedThisMonthOnly = false,
    dueDateFrom,
    dueDateTo,
    search,
    meMode = false,
    order = 'default',
  } = params;

  const {
    enabled = true,
    staleTime = 30 * 1000,
    cacheTime = 5 * 60 * 1000,
  } = options;

  const queryKey = [
    'task-summary',
    {
      page,
      pageSize,
      projectId: projectId || null,
      folderId: folderId || null,
      status: status.length > 0 ? status : null,
      assigneeId: assigneeId || null,
      creatorId: creatorId || null,
      departmentId: departmentId || null,
      showOverdueOnly,
      showParentRecurringOnly,
      showChildTasksOnly,
      showPendingRemindersOnly,
      showNeedsAttentionOnly,
      showCompletedThisMonthOnly,
      dueDateFrom: dueDateFrom || null,
      dueDateTo: dueDateTo || null,
      search: search || null,
      meMode,
      order,
    },
  ];

  return useQuery<TaskSummaryQueryResult, Error>(
    queryKey,
    async () => {
      const queryParams: Record<string, unknown> = { page, pageSize };

      if (folderId) {
        queryParams.folderId = folderId;
      } else if (projectId && projectId !== 'all') {
        queryParams.projectId = projectId;
      }

      if (status.length > 0) {
        queryParams.status = status;
      }
      if (assigneeId) {
        queryParams.assigneeId = assigneeId;
      }
      if (creatorId) {
        queryParams.creatorId = creatorId;
      }
      if (departmentId) {
        queryParams.departmentId = departmentId;
      }
      if (showOverdueOnly) {
        queryParams.showOverdueOnly = 'true';
      }
      if (showParentRecurringOnly) {
        queryParams.showParentRecurringOnly = 'true';
      }
      if (showChildTasksOnly) {
        queryParams.showChildTasksOnly = 'true';
      }
      if (showPendingRemindersOnly) {
        queryParams.showPendingRemindersOnly = 'true';
      }
      if (showNeedsAttentionOnly) {
        queryParams.showNeedsAttentionOnly = 'true';
      }
      if (showCompletedThisMonthOnly) {
        queryParams.showCompletedThisMonthOnly = 'true';
      }
      if (dueDateFrom) {
        queryParams.dueDateFrom = dueDateFrom;
      }
      if (dueDateTo) {
        queryParams.dueDateTo = dueDateTo;
      }
      if (search && search.trim().length > 0) {
        queryParams.search = search.trim();
      }
      if (meMode) {
        queryParams.meMode = 'true';
      }
      queryParams.order = order;

      const response = await api.get<TaskSummaryPageDto>('/tasks/summary', {
        params: queryParams,
      });
      const data = response.data;

      return {
        tasks: data.items ?? [],
        pagination: {
          total: data.total,
          totalPages: data.totalPages,
          currentPage: data.page || page,
          pageSize: data.pageSize || pageSize,
        },
      };
    },
    {
      enabled,
      staleTime,
      cacheTime,
      refetchOnWindowFocus: false,
      refetchOnMount: true,
      keepPreviousData: true,
      retry: 1,
    },
  );
};

export { useUsersQuery } from './useTasksQuery';
