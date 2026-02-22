import { useState, useEffect } from 'react';
import api from '../services/api';

interface BadgeCounts {
  approvalBucket: number;
  waitingOn: number;
  resubmission: number;
  reminders: number;
}

export const useBadgeCounts = () => {
  const [counts, setCounts] = useState<BadgeCounts>({
    approvalBucket: 0,
    waitingOn: 0,
    resubmission: 0,
    reminders: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchCounts = async () => {
      try {
        setLoading(true);
        const response = await api.get('/tasks/counts');
        setCounts({
          approvalBucket: response.data?.approvalBucket || 0,
          waitingOn: response.data?.waitingOn || 0,
          resubmission: response.data?.resubmission || 0,
          reminders: response.data?.reminders || 0,
        });
      } catch (error: any) {
        console.error('[Badge Counts] Failed to fetch:', error);
        console.error('[Badge Counts] Error response:', error.response?.data);
        // Keep existing counts on error (don't reset to 0)
      } finally {
        setLoading(false);
      }
    };

    fetchCounts();

    // Refresh counts every 30 seconds
    const interval = setInterval(fetchCounts, 30000);

    return () => clearInterval(interval);
  }, []);

  return { counts, loading };
};

