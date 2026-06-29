import { useQuery, UseQueryResult } from 'react-query';
import api from '../services/api';
import type { TaskWorkspaceP0Dto } from '../types/taskWorkspace';

interface UseTaskWorkspaceQueryOptions {
  enabled?: boolean;
}

/**
 * Task Workspace P0 — what do I need to understand and do immediately?
 */
export function useTaskWorkspaceQuery(
  taskId: string | undefined,
  options: UseTaskWorkspaceQueryOptions = {},
): UseQueryResult<TaskWorkspaceP0Dto, Error> {
  const { enabled = true } = options;

  return useQuery<TaskWorkspaceP0Dto, Error>(
    ['task-workspace', taskId],
    async () => {
      const res = await api.get<TaskWorkspaceP0Dto>(`/tasks/${taskId}/workspace`);
      return res.data;
    },
    {
      enabled: !!taskId && enabled,
      staleTime: 0,
      cacheTime: 2 * 60 * 1000,
      retry: 1,
    },
  );
}
