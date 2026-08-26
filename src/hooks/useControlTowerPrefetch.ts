import { useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  canAccessControlTower,
  scheduleControlTowerPrefetch,
} from '../utils/controlTowerPrefetch';

/**
 * Background-warm Control Tower snapshot for executive roles after shell mount.
 * Does not block login or other screens; delayed + idle-scheduled.
 */
export function useControlTowerPrefetch() {
  const { user, isAuthenticated } = useAuth();

  useEffect(() => {
    if (!isAuthenticated || !user?.id || !canAccessControlTower(user.role)) {
      return;
    }
    return scheduleControlTowerPrefetch(user.id);
  }, [isAuthenticated, user?.id, user?.role]);
}
