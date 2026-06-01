import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import api from '../services/api';

interface BadgeCounts {
  approvalBucket: number;
  waitingOn: number;
  resubmission: number;
  reminders: number;
}

export const useBadgeCounts = () => {
  const { user, isAuthenticated } = useAuth();
  const [counts, setCounts] = useState<BadgeCounts>({
    approvalBucket: 0,
    waitingOn: 0,
    resubmission: 0,
    reminders: 0,
  });
  const [loading, setLoading] = useState(true);

  const fetchCounts = useCallback(async () => {
    if (!isAuthenticated || !user?.id) return;
    try {
      setLoading(true);
      const response = await api.get('/tasks/counts');
      setCounts({
        approvalBucket: response.data?.approvalBucket ?? 0,
        waitingOn: response.data?.waitingOn ?? 0,
        resubmission: response.data?.resubmission ?? 0,
        reminders: response.data?.reminders ?? 0,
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
