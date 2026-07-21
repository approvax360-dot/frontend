import { useQuery, UseQueryResult } from 'react-query';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import type { MeetingHomeDto } from '../types/meetings';

export function useMeetingHomeQuery(): UseQueryResult<MeetingHomeDto, Error> {
  const { user, isAuthenticated } = useAuth();

  return useQuery(
    ['meetings-home', user?.id],
    async () => {
      const res = await api.get<MeetingHomeDto>('/meetings/home');
      return res.data;
    },
    {
      enabled: isAuthenticated && !!user?.id,
      staleTime: 30_000,
      keepPreviousData: true,
    },
  );
}
