import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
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
    const interval = setInterval(fetchCounts, 30000);
    const onFocus = () => fetchCounts();
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [fetchCounts]);

  return { counts, loading, refresh: fetchCounts };
};
