import { UseQueryResult } from 'react-query';
import { useTasksQuery } from './useTasksQuery';
import { useTaskSummaryQuery } from './useTaskSummaryQuery';
import { isTaskSummaryV2Enabled } from '../utils/taskSummary';
import type { TaskSummaryQueryParams } from '../types/taskSummary';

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
  const enabled = options.enabled ?? true;

  const legacy = useTasksQuery(params, {
    ...options,
    enabled: enabled && !useV2,
  });

  const summary = useTaskSummaryQuery(params, {
    ...options,
    enabled: enabled && useV2,
  });

  return (useV2 ? summary : legacy) as UseQueryResult<
    { tasks: unknown[]; pagination?: { total: number; totalPages: number; currentPage: number; pageSize: number } },
    Error
  >;
}

export { useUsersQuery } from './useTasksQuery';
