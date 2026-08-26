import api from '../services/api';

/** Roles that see Control Tower in the sidebar (must match sidebarConfig / ExecutiveRoute). */
export const CONTROL_TOWER_ROLES = ['admin', 'director', 'cfo', 'hod'] as const;

export type ControlTowerSnapshot = {
  pendingApprovals: {
    total: number;
    breakdown: { lessThan1Day: number; oneToThreeDays: number; moreThan3Days: number };
  };
  overdue: { count: number; slaDays: number; topSeverity?: 'critical' | 'high' | 'medium' };
  pendingDocs: { count: number };
  criticalSla: { count: number; slaDays: number };
  generatedAt: string;
};

type CacheEntry = {
  userId: string;
  data: ControlTowerSnapshot;
  at: number;
};

/** Align with server snapshot TTL (60s). */
const CLIENT_TTL_MS = 60 * 1000;

let entry: CacheEntry | null = null;
let inFlight: Promise<ControlTowerSnapshot | null> | null = null;

export function canAccessControlTower(role?: string | null): boolean {
  return !!role && (CONTROL_TOWER_ROLES as readonly string[]).includes(role);
}

export function getPrefetchedControlTowerSnapshot(
  userId: string,
): ControlTowerSnapshot | null {
  if (!entry || entry.userId !== userId) return null;
  if (Date.now() - entry.at > CLIENT_TTL_MS) return null;
  return entry.data;
}

export function setPrefetchedControlTowerSnapshot(
  userId: string,
  data: ControlTowerSnapshot,
): void {
  entry = { userId, data, at: Date.now() };
}

export function clearPrefetchedControlTowerSnapshot(): void {
  entry = null;
  inFlight = null;
}

/**
 * Warm server + client cache for Control Tower KPIs.
 * Safe to call repeatedly; coalesces concurrent calls.
 */
export async function prefetchControlTowerSnapshot(
  userId: string,
): Promise<ControlTowerSnapshot | null> {
  const cached = getPrefetchedControlTowerSnapshot(userId);
  if (cached) return cached;

  if (inFlight) return inFlight;

  inFlight = (async () => {
    try {
      const res = await api.executive.getSnapshot();
      const data = res.data as ControlTowerSnapshot;
      if (data) {
        setPrefetchedControlTowerSnapshot(userId, data);
        return data;
      }
      return null;
    } catch {
      return null;
    } finally {
      inFlight = null;
    }
  })();

  return inFlight;
}

/** Schedule prefetch after core attention screens get first crack at the network. */
export function scheduleControlTowerPrefetch(userId: string, delayMs = 1200): () => void {
  let idleId: number | null = null;
  let timeoutId: number | null = null;
  let cancelled = false;

  const run = () => {
    if (cancelled) return;
    void prefetchControlTowerSnapshot(userId);
  };

  timeoutId = window.setTimeout(() => {
    timeoutId = null;
    const ric = (window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    }).requestIdleCallback;
    if (typeof ric === 'function') {
      idleId = ric(run, { timeout: 2000 });
    } else {
      run();
    }
  }, delayMs);

  return () => {
    cancelled = true;
    if (timeoutId != null) window.clearTimeout(timeoutId);
    if (idleId != null) {
      const cic = (window as Window & { cancelIdleCallback?: (id: number) => void })
        .cancelIdleCallback;
      cic?.(idleId);
    }
  };
}
