import { useEffect, useState, useCallback, useRef, lazy, Suspense } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import api from '../../services/api';
import OrgHealthKpiStrip from '../../components/executive/OrgHealthKpiStrip';
import ConfidenceHeader from '../../components/executive/ConfidenceHeader';
import SlaKpiCard from '../../components/executive/SlaKpiCard';

// Code-split heavy panels so they're not in the initial JS bundle.
const ExecutionFlowPanel = lazy(() => import('../../components/executive/ExecutionFlowPanel'));
const DecisionVelocityPanel = lazy(() => import('../../components/executive/DecisionVelocityPanel'));
const CongestionIntelligencePanel = lazy(() => import('../../components/executive/CongestionIntelligencePanel'));
const DepartmentHealthMatrix = lazy(() => import('../../components/executive/DepartmentHealthMatrix'));
const RiskAlertsPanel = lazy(() => import('../../components/executive/RiskAlertsPanel'));
const SlaDrillDownModal = lazy(() => import('../../components/executive/SlaDrillDownModal'));
const MomentumPanel = lazy(() => import('../../components/momentum/MomentumPanel'));

interface SlaSummary {
  systemHealth: string;
  currentTime: string;
  tasksTouchedToday: {
    created: number;
    approved: number;
    completed: number;
    total: number;
  };
  avgApprovalTurnaround: number;
  resubmissionCount?: number;
}

interface OpenBeyondSla {
  count: number;
  slaDays: number;
  tasks: Array<{
    id: string;
    title: string;
    department: string;
    currentOwner: string;
    openSince: number;
  }>;
}

interface Overdue {
  count: number;
  slaDays: number;
  tasks: Array<{
    id: string;
    title: string;
    assignedTo: string;
    dueDate: string | null;
    overdueBy: number;
    severity: 'critical' | 'high' | 'medium';
    department: string;
  }>;
}

interface PendingApprovals {
  total: number;
  breakdown: {
    lessThan1Day: number;
    oneToThreeDays: number;
    moreThan3Days: number;
  };
  pendingWithWhom: Array<{
    approverId: string;
    approverName: string;
    approverRole: string;
    pendingCount: number;
    longestPending: number;
  }>;
}

interface PendingDocs {
  count: number;
  documents: Array<{
    id: string;
    documentName: string;
    pendingWith: string;
    pendingWithRole: string;
    daysPending: number;
  }>;
}

interface DepartmentHealth {
  departments: Array<{
    id: string;
    name: string;
    openBeyondSla: number;
    overdueBeyondSla: number;
    pendingApprovals: number;
    status: 'good' | 'warning' | 'critical';
    statusLabel: string;
  }>;
  summary: {
    total: number;
    good: number;
    warning: number;
    critical: number;
  };
}

interface DrillDownData {
  type: 'open' | 'overdue' | 'approvals' | 'docs' | 'department' | 'resubmission' | 'unacknowledged-reminders' | 'tasks-not-touched';
  title: string;
  items: any[];
  departmentId?: string;
  metric?: 'open' | 'overdue' | 'pendingApprovals';
}

// --- Skeleton primitives ---------------------------------------------------
const SkeletonBlock = ({ className = '' }: { className?: string }) => (
  <div className={`animate-pulse rounded-xl bg-slate-200/70 dark:bg-slate-700/40 ${className}`} />
);

const KpiStripSkeleton = () => (
  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
    {Array.from({ length: 5 }).map((_, i) => (
      <SkeletonBlock key={i} className="h-28" />
    ))}
  </div>
);

const PanelSkeleton = ({ height = 'h-64' }: { height?: string }) => (
  <SkeletonBlock className={`${height} w-full`} />
);

// requestIdleCallback shim for Safari / older browsers
type IdleHandle = number;
type IdleRequestCallback = (deadline: { didTimeout: boolean; timeRemaining: () => number }) => void;
const requestIdle = (cb: IdleRequestCallback, timeout = 2000): IdleHandle => {
  const w = window as unknown as {
    requestIdleCallback?: (cb: IdleRequestCallback, opts?: { timeout: number }) => IdleHandle;
  };
  if (typeof w.requestIdleCallback === 'function') {
    return w.requestIdleCallback(cb, { timeout });
  }
  return window.setTimeout(() => cb({ didTimeout: false, timeRemaining: () => 0 }), 1);
};
const cancelIdle = (handle: IdleHandle) => {
  const w = window as unknown as { cancelIdleCallback?: (h: IdleHandle) => void };
  if (typeof w.cancelIdleCallback === 'function') {
    w.cancelIdleCallback(handle);
  } else {
    window.clearTimeout(handle);
  }
};

const TIER1_REFRESH_MS = 3 * 60 * 1000; // 3 minutes

const ExecutiveDashboard = () => {
  const { user } = useAuth();
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);

  // Tier 1 — critical above-fold data
  const [slaSummary, setSlaSummary] = useState<SlaSummary | null>(null);
  const [orgHealthSummary, setOrgHealthSummary] = useState<any | null>(null);
  const [openBeyondSla, setOpenBeyondSla] = useState<OpenBeyondSla | null>(null);
  const [overdue, setOverdue] = useState<Overdue | null>(null);
  const [pendingApprovals, setPendingApprovals] = useState<PendingApprovals | null>(null);
  const [pendingDocs, setPendingDocs] = useState<PendingDocs | null>(null);
  const [tier1Loading, setTier1Loading] = useState(true);

  // Tier 2 — secondary panels (deferred)
  const [executionFlow, setExecutionFlow] = useState<any | null>(null);
  const [decisionVelocity, setDecisionVelocity] = useState<any | null>(null);
  const [congestion, setCongestion] = useState<any | null>(null);
  const [departmentHealth, setDepartmentHealth] = useState<DepartmentHealth | null>(null);
  const [tier2Loading, setTier2Loading] = useState(true);

  // Tier 3 — drill-down lists (on-demand)
  const [resubmissionTasks, setResubmissionTasks] = useState<any[] | null>(null);
  const [unacknowledgedReminders, setUnacknowledgedReminders] = useState<{ items: any[]; maxDaysSince: number } | null>(null);
  const [tasksNotTouched, setTasksNotTouched] = useState<any[] | null>(null);
  const tier3Fetched = useRef<{ [k: string]: boolean }>({});

  // Drill-down modal
  const [drillDownData, setDrillDownData] = useState<DrillDownData | null>(null);
  const [showDrillDown, setShowDrillDown] = useState(false);

  // Below-fold (Momentum) — lazy via intersection observer
  const [showMomentum, setShowMomentum] = useState(false);
  const momentumRef = useRef<HTMLDivElement | null>(null);

  const mountedRef = useRef(true);

  // --- Tier 1: critical above-fold ---
  const fetchTier1 = useCallback(async () => {
    const results = await Promise.allSettled([
      api.executive.getOrgHealthSummary(),
      api.executive.getSlaSummary(),
      api.executive.getOpenBeyondSla(),
      api.executive.getOverdue(),
      api.executive.getPendingApprovals(),
      api.executive.getPendingDocs(),
    ]);
    if (!mountedRef.current) return;
    const [orgRes, slaRes, openRes, overdueRes, approvalsRes, docsRes] = results;
    setOrgHealthSummary(orgRes.status === 'fulfilled' ? orgRes.value.data : null);
    setSlaSummary(slaRes.status === 'fulfilled' ? slaRes.value.data : null);
    setOpenBeyondSla(openRes.status === 'fulfilled' ? openRes.value.data : null);
    setOverdue(overdueRes.status === 'fulfilled' ? overdueRes.value.data : null);
    setPendingApprovals(approvalsRes.status === 'fulfilled' ? approvalsRes.value.data : null);
    setPendingDocs(docsRes.status === 'fulfilled' ? docsRes.value.data : null);
    setLastRefresh(new Date());
    setTier1Loading(false);
  }, []);

  // --- Tier 2: secondary panels, deferred to idle time ---
  const fetchTier2 = useCallback(async () => {
    const results = await Promise.allSettled([
      api.executive.getExecutionFlow(),
      api.executive.getDecisionVelocity(),
      api.executive.getCongestion(),
      api.executive.getDepartmentHealth(),
    ]);
    if (!mountedRef.current) return;
    const [flowRes, velocityRes, congestionRes, deptRes] = results;
    setExecutionFlow(flowRes.status === 'fulfilled' ? flowRes.value.data : null);
    setDecisionVelocity(velocityRes.status === 'fulfilled' ? velocityRes.value.data : null);
    setCongestion(congestionRes.status === 'fulfilled' ? congestionRes.value.data : null);
    setDepartmentHealth(
      deptRes.status === 'fulfilled'
        ? deptRes.value.data
        : { departments: [], summary: { total: 0, good: 0, warning: 0, critical: 0 } }
    );
    setTier2Loading(false);
  }, []);

  // --- Tier 3: drill-down lists, fetched only when user opens them ---
  const ensureResubmission = useCallback(async () => {
    if (tier3Fetched.current.resubmission) return;
    tier3Fetched.current.resubmission = true;
    try {
      const res = await api.executive.getResubmissionTasks();
      if (mountedRef.current) setResubmissionTasks(res.data?.items || []);
    } catch { /* swallow */ }
  }, []);

  const ensureUnacknowledgedReminders = useCallback(async () => {
    if (tier3Fetched.current.reminders) return;
    tier3Fetched.current.reminders = true;
    try {
      const res = await api.executive.getUnacknowledgedReminders();
      if (mountedRef.current) {
        setUnacknowledgedReminders({
          items: res.data?.items || [],
          maxDaysSince: res.data?.maxDaysSince || 0,
        });
      }
    } catch { /* swallow */ }
  }, []);

  const ensureTasksNotTouched = useCallback(async () => {
    if (tier3Fetched.current.notTouched) return;
    tier3Fetched.current.notTouched = true;
    try {
      const res = await api.executive.getTasksNotTouched();
      if (mountedRef.current) setTasksNotTouched(res.data?.items || []);
    } catch { /* swallow */ }
  }, []);

  // Initial load: Tier 1 immediately, Tier 2 on idle
  useEffect(() => {
    mountedRef.current = true;
    fetchTier1();
    const idleHandle = requestIdle(() => {
      fetchTier2();
    }, 1500);

    // Smart auto-refresh: only Tier 1, pause when tab is hidden
    let intervalId: number | null = null;
    const startInterval = () => {
      if (intervalId != null) return;
      intervalId = window.setInterval(() => {
        if (document.visibilityState === 'visible') {
          fetchTier1();
        }
      }, TIER1_REFRESH_MS);
    };
    const stopInterval = () => {
      if (intervalId != null) {
        window.clearInterval(intervalId);
        intervalId = null;
      }
    };
    startInterval();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        startInterval();
      } else {
        stopInterval();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      mountedRef.current = false;
      cancelIdle(idleHandle);
      stopInterval();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [fetchTier1, fetchTier2]);

  // Intersection observer — load Momentum only when it's about to enter viewport
  useEffect(() => {
    if (!momentumRef.current || showMomentum) return;
    const target = momentumRef.current;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setShowMomentum(true);
            observer.disconnect();
          }
        });
      },
      { rootMargin: '200px' }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [showMomentum]);

  const handleManualRefresh = useCallback(() => {
    setTier1Loading(true);
    setTier2Loading(true);
    tier3Fetched.current = {};
    setResubmissionTasks(null);
    setUnacknowledgedReminders(null);
    setTasksNotTouched(null);
    fetchTier1();
    fetchTier2();
  }, [fetchTier1, fetchTier2]);

  const handleKpiClick = useCallback(async (type: string, _data: any) => {
    let drillDown: DrillDownData | null = null;

    switch (type) {
      case 'open':
        drillDown = { type: 'open', title: 'Tasks Open Beyond SLA', items: openBeyondSla?.tasks || [] };
        break;
      case 'overdue':
        drillDown = { type: 'overdue', title: 'Overdue Tasks', items: overdue?.tasks || [] };
        break;
      case 'approvals':
        drillDown = { type: 'approvals', title: 'Pending Approvals', items: pendingApprovals?.pendingWithWhom || [] };
        break;
      case 'docs':
        drillDown = { type: 'docs', title: 'Pending Documents', items: pendingDocs?.documents || [] };
        break;
      case 'resubmission':
        await ensureResubmission();
        drillDown = { type: 'resubmission', title: 'Tasks in Resubmission', items: resubmissionTasks || [] };
        break;
      case 'unacknowledged-reminders':
        await ensureUnacknowledgedReminders();
        drillDown = {
          type: 'unacknowledged-reminders',
          title: 'Unacknowledged Reminders',
          items: unacknowledgedReminders?.items || [],
        };
        break;
      case 'tasks-not-touched':
        await ensureTasksNotTouched();
        drillDown = {
          type: 'tasks-not-touched',
          title: 'Tasks Not Touched for More Than a Week',
          items: tasksNotTouched || [],
        };
        break;
    }

    if (drillDown) {
      setDrillDownData(drillDown);
      setShowDrillDown(true);
    }
  }, [
    openBeyondSla, overdue, pendingApprovals, pendingDocs,
    resubmissionTasks, unacknowledgedReminders, tasksNotTouched,
    ensureResubmission, ensureUnacknowledgedReminders, ensureTasksNotTouched,
  ]);

  const handleDepartmentClick = useCallback((dept: any) => {
    setDrillDownData({
      type: 'department',
      title: `${dept.name} - Department Details`,
      items: [dept],
      departmentId: dept.id,
    });
    setShowDrillDown(true);
  }, []);

  const handleMetricClick = useCallback(async (departmentId: string, metric: 'open' | 'overdue' | 'pendingApprovals', value: number) => {
    if (value === 0) return;
    const dept = departmentHealth?.departments.find((d) => d.id === departmentId);
    if (!dept) return;
    setDrillDownData({
      type: 'department',
      title: `${dept.name} - ${metric === 'open' ? 'Open Beyond SLA' : metric === 'overdue' ? 'Overdue Tasks' : 'Pending Approvals'}`,
      items: [dept],
      departmentId,
      metric,
    });
    setShowDrillDown(true);
  }, [departmentHealth]);

  // Eagerly kick off Tier 3 fetches when their KPI becomes visible (cheap, background)
  const unackCount = unacknowledgedReminders?.items?.length;
  const notTouchedCount = tasksNotTouched?.length;
  const resubmissionCount = slaSummary?.resubmissionCount;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-50 dark:from-slate-900 dark:via-slate-900 dark:to-slate-800">
      {/* Sticky header — renders immediately, no blocking loader */}
      <header className="sticky top-0 z-50 border-b border-slate-200/80 dark:border-slate-700/50 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl shadow-sm">
        <div className="mx-auto max-w-7xl px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Control Tower</h1>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Welcome back, {user?.name || 'Executive'}
                {lastRefresh && (
                  <> • Last updated: {lastRefresh.toLocaleTimeString()}</>
                )}
                {tier1Loading && <span className="ml-2 inline-flex items-center gap-1 text-xs text-indigo-600 dark:text-indigo-400">
                  <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-indigo-500" />
                  loading
                </span>}
              </p>
            </div>
            <button
              onClick={handleManualRefresh}
              disabled={tier1Loading}
              className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 transition-colors hover:bg-slate-50 dark:hover:bg-slate-700/50 disabled:opacity-50 shadow-sm"
            >
              <svg className={`h-4 w-4 ${tier1Loading ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                />
              </svg>
              Refresh
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        {/* Tier 1a — Org Health (hero) */}
        <div className="mb-8">
          {tier1Loading && !orgHealthSummary ? (
            <SkeletonBlock className="h-32 w-full" />
          ) : (
            <OrgHealthKpiStrip data={orgHealthSummary} loading={tier1Loading} />
          )}
        </div>

        {/* Tier 2 — Flow / Velocity / Congestion (deferred, lazy-loaded) */}
        <div className="mb-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {tier2Loading ? (
            <>
              <PanelSkeleton />
              <PanelSkeleton />
              <PanelSkeleton />
            </>
          ) : (
            <Suspense fallback={<><PanelSkeleton /><PanelSkeleton /><PanelSkeleton /></>}>
              <ExecutionFlowPanel data={executionFlow} loading={false} />
              <DecisionVelocityPanel data={decisionVelocity} loading={false} />
              <CongestionIntelligencePanel data={congestion} loading={false} />
            </Suspense>
          )}
        </div>

        {/* Tier 1b — Confidence header */}
        {slaSummary && (
          <div className="mb-8">
            <ConfidenceHeader data={slaSummary} />
          </div>
        )}

        {/* Tier 1c — SLA Risk KPI strip */}
        <div className="mb-8">
          {tier1Loading ? (
            <KpiStripSkeleton />
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
              <SlaKpiCard
                title="Open Tasks > 2 Days"
                value={openBeyondSla?.count || 0}
                subText="Open beyond SLA"
                color="red"
                onClick={() => handleKpiClick('open', openBeyondSla)}
                slaDays={openBeyondSla?.slaDays}
              />
              <SlaKpiCard
                title="Overdue Tasks > 3 Days"
                value={overdue?.count || 0}
                subText="Needs attention"
                color="red"
                onClick={() => handleKpiClick('overdue', overdue)}
                slaDays={overdue?.slaDays}
                severity={overdue?.tasks[0]?.severity}
              />
              <SlaKpiCard
                title="Pending Approvals"
                value={pendingApprovals?.total || 0}
                subText="Awaiting action"
                color="amber"
                onClick={() => handleKpiClick('approvals', pendingApprovals)}
                breakdown={pendingApprovals?.breakdown}
              />
              <SlaKpiCard
                title="Pending Documents"
                value={pendingDocs?.count || 0}
                subText="Awaiting approval"
                color="amber"
                onClick={() => handleKpiClick('docs', pendingDocs)}
              />
              <SlaKpiCard
                title="Tasks in Resubmission"
                value={resubmissionCount || 0}
                subText="Under control"
                color="green"
                onClick={() => handleKpiClick('resubmission', null)}
              />
              <SlaKpiCard
                title="Unacknowledged Reminders"
                value={unackCount ?? 0}
                subText={
                  unacknowledgedReminders?.maxDaysSince
                    ? `${unacknowledgedReminders.maxDaysSince} days since`
                    : unackCount === undefined
                      ? 'Tap to load'
                      : 'No reminders'
                }
                color="amber"
                onClick={async () => {
                  await ensureUnacknowledgedReminders();
                  handleKpiClick('unacknowledged-reminders', null);
                }}
              />
              <SlaKpiCard
                title="Tasks Not Touched > 1 Week"
                value={notTouchedCount ?? 0}
                subText={notTouchedCount === undefined ? 'Tap to load' : 'No activity for 7+ days'}
                color="red"
                onClick={async () => {
                  await ensureTasksNotTouched();
                  handleKpiClick('tasks-not-touched', null);
                }}
              />
            </div>
          )}
        </div>

        {/* Tier 2 — Dept Health + Risk Alerts (lazy) */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-6">
            {tier2Loading ? (
              <PanelSkeleton height="h-96" />
            ) : departmentHealth ? (
              <Suspense fallback={<PanelSkeleton height="h-96" />}>
                <DepartmentHealthMatrix
                  data={departmentHealth}
                  onDepartmentClick={handleDepartmentClick}
                  onMetricClick={handleMetricClick}
                />
              </Suspense>
            ) : null}
          </div>

          <div>
            {tier1Loading || tier2Loading ? (
              <PanelSkeleton height="h-96" />
            ) : (
              <Suspense fallback={<PanelSkeleton height="h-96" />}>
                <RiskAlertsPanel
                  openBeyondSla={openBeyondSla}
                  overdue={overdue}
                  pendingApprovals={pendingApprovals}
                  departmentHealth={departmentHealth}
                  onAlertClick={handleKpiClick}
                />
              </Suspense>
            )}
          </div>
        </div>

        {/* Below-fold: Momentum Panel — loaded only when scrolled near */}
        <div className="mt-8" ref={momentumRef}>
          {showMomentum ? (
            <Suspense fallback={<PanelSkeleton height="h-64" />}>
              <MomentumPanel />
            </Suspense>
          ) : (
            <PanelSkeleton height="h-64" />
          )}
        </div>
      </main>

      {/* Drill-down modal — code-split, mounted only when needed */}
      {showDrillDown && drillDownData && (
        <Suspense fallback={null}>
          <SlaDrillDownModal
            data={drillDownData}
            onClose={() => {
              setShowDrillDown(false);
              setDrillDownData(null);
            }}
          />
        </Suspense>
      )}
    </div>
  );
};

export default ExecutiveDashboard;
