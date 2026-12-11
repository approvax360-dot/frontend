import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useEventStream } from '../contexts/EventStreamContext';
import api from '../services/api';

interface BadgeCounts {
  approvalBucket: number;
  waitingOn: number;
  resubmission: number;
  reminders: number;
  meetingInvites: number;
}

export const useBadgeCounts = () => {
  const { user, isAuthenticated } = useAuth();
  const { isConnected: sseConnected, subscribe } = useEventStream();
  const debounceRef = useRef<number | null>(null);
  const [counts, setCounts] = useState<BadgeCounts>({
    approvalBucket: 0,
    waitingOn: 0,
    resubmission: 0,
    reminders: 0,
    meetingInvites: 0,
  });
  const [loading, setLoading] = useState(true);

  const fetchCounts = useCallback(async () => {
    if (!isAuthenticated || !user?.id) return;
    try {
      const [approvalCountRes, tasksResponse, invitesResponse] = await Promise.all([
        api.get('/approvals/count'),
        api.get('/tasks/counts'),
        api.get('/documents/invitations', { params: { status: 'pending' } }),
      ]);
      setCounts({
        approvalBucket: approvalCountRes.data?.count ?? tasksResponse.data?.approvalBucket ?? 0,
        waitingOn: tasksResponse.data?.waitingOn ?? 0,
        resubmission: tasksResponse.data?.resubmission ?? 0,
        reminders: tasksResponse.data?.reminders ?? 0,
        meetingInvites: invitesResponse.data?.summary?.pendingCount ?? 0,
      });
    } catch (error: unknown) {
      console.error('[Badge Counts] Failed to fetch:', error);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, user?.id]);

  useEffect(() => {
    fetchCounts();
    const onFocus = () => fetchCounts();
    window.addEventListener('focus', onFocus);

    const unsubscribe = subscribe((evt) => {
      if (
        evt.type === 'badge.updated' ||
        evt.type === 'notification.created' ||
        evt.type === 'notification.read' ||
        evt.type.startsWith('approval.') ||
        evt.type.startsWith('task.') ||
        evt.type === 'meeting.updated' ||
        evt.type === 'reminder.updated'
      ) {
        if (debounceRef.current) window.clearTimeout(debounceRef.current);
        debounceRef.current = window.setTimeout(() => {
          fetchCounts();
        }, 300);
      }
    });

    // Safety fallback only when SSE is disconnected (5 min)
    const interval = sseConnected ? null : setInterval(fetchCounts, 300_000);
    return () => {
      unsubscribe();
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
      if (interval) clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [fetchCounts, sseConnected, subscribe]);

  return { counts, loading, refresh: fetchCounts };
};
