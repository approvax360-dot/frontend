import { useMutation, useQuery, useQueryClient, UseQueryResult } from 'react-query';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';

export interface CalendarSyncStatus {
  configured: boolean;
  connected: boolean;
  provider?: string;
  accountEmail?: string | null;
  status?: 'active' | 'needs_reauth' | 'error';
  lastSyncedAt?: string | null;
  settings?: { syncMeetings: boolean; syncPlanner: boolean };
  channelActive?: boolean;
  calendarReady?: boolean;
}

export function useCalendarSyncQuery(): UseQueryResult<CalendarSyncStatus, Error> {
  const { user, isAuthenticated } = useAuth();
  return useQuery(
    ['calendar-sync-status', user?.id],
    async () => {
      const res = await api.get<CalendarSyncStatus>('/calendar-sync/status');
      return res.data;
    },
    {
      enabled: isAuthenticated && !!user?.id,
      staleTime: 60_000,
    },
  );
}

export function useCalendarSyncActions() {
  const queryClient = useQueryClient();

  const connect = useMutation(async () => {
    const res = await api.get<{ url: string }>('/calendar-sync/connect-url');
    window.location.href = res.data.url;
  });

  const disconnect = useMutation(async () => {
    await api.delete('/calendar-sync');
    await queryClient.invalidateQueries('calendar-sync-status');
  });

  const backfill = useMutation(async () => {
    const res = await api.post<{ ok: boolean; syncedMeetings: number }>('/calendar-sync/backfill');
    await queryClient.invalidateQueries('calendar-sync-status');
    return res.data;
  });

  return { connect, disconnect, backfill };
}
