import { UseQueryResult } from 'react-query';
import { useTasksQuery } from './useTasksQuery';
import { useTaskSummaryQuery } from './useTaskSummaryQuery';
import { isTaskSummaryV2Enabled } from '../utils/taskSummary';
import type { TaskSummaryQueryParams } from '../types/taskSummary';
import { useTaskListOrder } from './useTaskListOrder';

interface WorkspaceTasksQueryParams extends TaskSummaryQueryParams {}

interface UseWorkspaceTasksQueryOptions {
  enabled?: boolean;
  staleTime?: number;
  cacheTime?: number;
}

/** Unified workspace list hook — TaskSummary (v2) or legacy GET /tasks. */
export function useWorkspaceTasksQuery(
  params: WorkspaceTasksQueryParams = {},
  options: UseWorkspaceTasksQueryOptions = {},
): UseQueryResult<{ tasks: unknown[]; pagination?: {
  total: number;
  totalPages: number;
  currentPage: number;
  pageSize: number;
} }, Error> {
  const useV2 = isTaskSummaryV2Enabled();
  const { order, ready } = useTaskListOrder();
  const enabled = (options.enabled ?? true) && ready;
  const orderedParams = { ...params, order: params.order ?? order };

  const legacy = useTasksQuery(orderedParams, {
    ...options,
    enabled: enabled && !useV2,
  });

  const summary = useTaskSummaryQuery(orderedParams, {
    ...options,
    enabled: enabled && useV2,
  });

  const result = (useV2 ? summary : legacy) as UseQueryResult<
    { tasks: unknown[]; pagination?: { total: number; totalPages: number; currentPage: number; pageSize: number } },
    Error
  >;

  if (!ready && (options.enabled ?? true)) {
    return { ...result, isLoading: true, isFetching: true };
  }
  return result;
}

export { useUsersQuery } from './useTasksQuery';
