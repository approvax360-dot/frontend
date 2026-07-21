import { useQuery, UseQueryResult } from 'react-query';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import type { MeetingCalendarEvent } from '../types/meetings';

interface CalendarDto {
  from: string;
  to: string;
  events: MeetingCalendarEvent[];
}

export function useMeetingCalendarQuery(
  from: Date,
  to: Date,
  projectId?: string,
): UseQueryResult<CalendarDto, Error> {
  const { user, isAuthenticated } = useAuth();

  return useQuery(
    ['meetings-calendar', user?.id, from.toISOString(), to.toISOString(), projectId ?? 'me'],
    async () => {
      const res = await api.get<CalendarDto>('/meetings/calendar', {
        params: {
          from: from.toISOString(),
          to: to.toISOString(),
          ...(projectId ? { projectId } : {}),
        },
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
