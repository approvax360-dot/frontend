import { useQuery, UseQueryResult } from 'react-query';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import {
  buildWorkspaceApiParams,
  useWorkspaceFilterParams,
} from './useWorkspaceFilterParams';

export interface WorkspaceFocusDto {
  needsAttention: number;
  dueToday: number;
  overdue: number;
  inProgress: number;
  completedThisMonth: number;
}

export function useWorkspaceFocusQuery(): UseQueryResult<WorkspaceFocusDto, Error> {
  const { user, isAuthenticated } = useAuth();
  const scopeParams = useWorkspaceFilterParams();

  return useQuery(
    ['workspace-focus', user?.id, scopeParams],
    async () => {
      const res = await api.get<WorkspaceFocusDto>('/workspace/focus', {
        params: buildWorkspaceApiParams(scopeParams),
      });
      return res.data;
    },
    {
      enabled: isAuthenticated && !!user?.id,
      staleTime: 30_000,
      keepPreviousData: true,
    },
  );
}
