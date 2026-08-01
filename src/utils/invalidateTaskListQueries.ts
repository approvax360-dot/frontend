import type { QueryClient } from 'react-query';

/** Refresh workspace task list, focus cards, and optional task detail after status changes. */
export function invalidateTaskListQueries(
  queryClient: QueryClient,
  taskId?: string,
): void {
  queryClient.invalidateQueries(['tasks']);
  queryClient.invalidateQueries(['task-summary']);
  queryClient.invalidateQueries(['workspace-focus']);
  if (taskId) {
    queryClient.invalidateQueries(['task-workspace', taskId]);
  }
}
