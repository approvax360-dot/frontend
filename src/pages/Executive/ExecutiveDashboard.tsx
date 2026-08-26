import { useEffect, useState, useCallback, useRef, lazy, Suspense } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import api from '../../services/api';
import OrgHealthKpiStrip from '../../components/executive/OrgHealthKpiStrip';
import ConfidenceHeader from '../../components/executive/ConfidenceHeader';
import SlaKpiCard from '../../components/executive/SlaKpiCard';
import InsightsAccordion from '../../components/executive/InsightsAccordion';
import {
  getPrefetchedControlTowerSnapshot,
  setPrefetchedControlTowerSnapshot,
} from '../../utils/controlTowerPrefetch';

// Code-split heavy panels so they're not in the initial JS bundle.
const ExecutionFlowPanel = lazy(() => import('../../components/executive/ExecutionFlowPanel'));
const DecisionVelocityPanel = lazy(() => import('../../components/executive/DecisionVelocityPanel'));
const CongestionIntelligencePanel = lazy(() => import('../../components/executive/CongestionIntelligencePanel'));
const DepartmentHealthMatrix = lazy(() => import('../../components/executive/DepartmentHealthMatrix'));
const RiskAlertsPanel = lazy(() => import('../../components/executive/RiskAlertsPanel'));
const SlaDrillDownModal = lazy(() => import('../../components/executive/SlaDrillDownModal'));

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
  topSeverity?: 'critical' | 'high' | 'medium';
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

const KpiStripSkeleton = ({ count = 4 }: { count?: number }) => (
  <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
    {Array.from({ length: count }).map((_, i) => (
      <SkeletonBlock key={i} className="h-28" />
    ))}
  </div>
);

const PanelSkeleton = ({ height = 'h-64' }: { height?: string }) => (
  <SkeletonBlock className={`${height} w-full`} />
);

const SectionHeader = ({ title, subtitle }: { title: string; subtitle?: string }) => (
  <div className="mb-4">
    <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{title}</h2>
    {subtitle && <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>}
  </div>
);

const ACTION_CENTER_REFRESH_MS = 3 * 60 * 1000; // 3 minutes

const ExecutiveDashboard = () => {
  const { user } = useAuth();
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);

  // Layer 1 — Requires Attention (eager on mount)
  const [openBeyondSla, setOpenBeyondSla] = useState<OpenBeyondSla | null>(null);
  const [overdue, setOverdue] = useState<Overdue | null>(null);
  const [pendingApprovals, setPendingApprovals] = useState<PendingApprovals | null>(null);
  const [pendingDocs, setPendingDocs] = useState<PendingDocs | null>(null);
  const [departmentHealth, setDepartmentHealth] = useState<DepartmentHealth | null>(null);
  const [countsLoading, setCountsLoading] = useState(true);
  const [countsRefreshing, setCountsRefreshing] = useState(false);
  const [departmentLoading, setDepartmentLoading] = useState(true);
  const [departmentRefreshing, setDepartmentRefreshing] = useState(false);

  // Layer 2 — Executive Insights (lazy on first accordion expand)
  const [slaSummary, setSlaSummary] = useState<SlaSummary | null>(null);
  const [orgHealthSummary, setOrgHealthSummary] = useState<any | null>(null);
  const [executionFlow, setExecutionFlow] = useState<any | null>(null);
  const [decisionVelocity, setDecisionVelocity] = useState<any | null>(null);
  const [congestion, setCongestion] = useState<any | null>(null);
  const [insightsLoading, setInsightsLoading] = useState(false);
  const [insightsExpanded, setInsightsExpanded] = useState(false);
  const insightsFetched = useRef(false);

  // Tap-to-load drill-down lists
  const [resubmissionTasks, setResubmissionTasks] = useState<any[] | null>(null);
  const [unacknowledgedReminders, setUnacknowledgedReminders] = useState<{ items: any[]; maxDaysSince: number } | null>(null);
  const [tasksNotTouched, setTasksNotTouched] = useState<any[] | null>(null);
  const tier3Fetched = useRef<{ [k: string]: boolean }>({});

  // Drill-down modal
  const [drillDownData, setDrillDownData] = useState<DrillDownData | null>(null);
  const [showDrillDown, setShowDrillDown] = useState(false);

  const mountedRef = useRef(true);
  const hasCountsRef = useRef(false);
  const hasDepartmentRef = useRef(false);

  // --- Fast KPI counts (single snapshot API) ---
  const applySnapshot = useCallback((snap: any) => {
    setPendingApprovals((prev) => ({
      total: snap.pendingApprovals?.total ?? 0,
      breakdown: snap.pendingApprovals?.breakdown ?? {
        lessThan1Day: 0,
        oneToThreeDays: 0,
        moreThan3Days: 0,
      },
      pendingWithWhom: prev?.pendingWithWhom ?? [],
    }));
    setOverdue({
      count: snap.overdue?.count ?? 0,
      slaDays: snap.overdue?.slaDays ?? 3,
      topSeverity: snap.overdue?.topSeverity,
      tasks: [],
    });
    setPendingDocs({
      count: snap.pendingDocs?.count ?? 0,
      documents: [],
    });
    setOpenBeyondSla({
      count: snap.criticalSla?.count ?? 0,
      slaDays: snap.criticalSla?.slaDays ?? 2,
      tasks: [],
    });
    setLastRefresh(new Date());
    hasCountsRef.current = true;
    setCountsLoading(false);
    setCountsRefreshing(false);
    if (user?.id && snap) {
      setPrefetchedControlTowerSnapshot(user.id, snap);
    }
  }, [user?.id]);

  const fetchSnapshot = useCallback(async (opts?: { soft?: boolean }) => {
    const soft = Boolean(opts?.soft && hasCountsRef.current);
    if (soft) {
      setCountsRefreshing(true);
    } else if (!hasCountsRef.current) {
      setCountsLoading(true);
    } else {
      setCountsRefreshing(true);
    }
    try {
      const res = await api.executive.getSnapshot();
      if (mountedRef.current) applySnapshot(res.data);
    } catch {
      if (mountedRef.current) {
        setCountsLoading(false);
        setCountsRefreshing(false);
      }
    }
  }, [applySnapshot]);

  // --- Department health (independent, non-blocking) ---
  const fetchDepartmentHealth = useCallback(async (opts?: { soft?: boolean }) => {
    const soft = Boolean(opts?.soft && hasDepartmentRef.current);
    if (soft) {
      setDepartmentRefreshing(true);
    } else if (!hasDepartmentRef.current) {
      setDepartmentLoading(true);
    } else {
      setDepartmentRefreshing(true);
    }
    try {
      const res = await api.executive.getDepartmentHealth();
      if (mountedRef.current) {
        setDepartmentHealth(
          res.data ?? { departments: [], summary: { total: 0, good: 0, warning: 0, critical: 0 } }
        );
        hasDepartmentRef.current = true;
      }
    } catch {
      if (mountedRef.current && !hasDepartmentRef.current) {
        setDepartmentHealth({ departments: [], summary: { total: 0, good: 0, warning: 0, critical: 0 } });
        hasDepartmentRef.current = true;
      }
    } finally {
      if (mountedRef.current) {
        setDepartmentLoading(false);
        setDepartmentRefreshing(false);
      }
    }
  }, []);

  // --- Risk alerts: enrich pendingWithWhom in background (non-blocking) ---
  const fetchRiskContext = useCallback(async () => {
    try {
      const res = await api.executive.getPendingApprovals();
      if (!mountedRef.current) return;
      setPendingApprovals((prev) =>
        prev
          ? {
              ...prev,
              total: res.data?.total ?? prev.total,
              breakdown: res.data?.breakdown ?? prev.breakdown,
              pendingWithWhom: res.data?.pendingWithWhom ?? [],
            }
          : res.data
      );
    } catch { /* swallow */ }
  }, []);

  // --- Layer 2: Executive Insights (5 calls, on first expand) ---
  const fetchInsights = useCallback(async () => {
    setInsightsLoading(true);
    const results = await Promise.allSettled([
      api.executive.getOrgHealthSummary(),
      api.executive.getSlaSummary(),
      api.executive.getExecutionFlow(),
      api.executive.getDecisionVelocity(),
      api.executive.getCongestion(),
    ]);
    if (!mountedRef.current) return;
    const [orgRes, slaRes, flowRes, velocityRes, congestionRes] = results;
    setOrgHealthSummary(orgRes.status === 'fulfilled' ? orgRes.value.data : null);
    setSlaSummary(slaRes.status === 'fulfilled' ? slaRes.value.data : null);
    setExecutionFlow(flowRes.status === 'fulfilled' ? flowRes.value.data : null);
    setDecisionVelocity(velocityRes.status === 'fulfilled' ? velocityRes.value.data : null);
    setCongestion(congestionRes.status === 'fulfilled' ? congestionRes.value.data : null);
    insightsFetched.current = true;
    setInsightsLoading(false);
  }, []);

  const ensureInsights = useCallback(() => {
    if (!insightsFetched.current) {
      fetchInsights();
    }
  }, [fetchInsights]);

  const handleInsightsToggle = useCallback(() => {
    setInsightsExpanded((prev) => {
      const next = !prev;
      if (next) ensureInsights();
      return next;
    });
  }, [ensureInsights]);

  // --- Tap-to-load drill-down lists ---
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

  // Initial load: hydrate from background prefetch when available, then soft-refresh
  useEffect(() => {
    mountedRef.current = true;

    const prefetched = user?.id ? getPrefetchedControlTowerSnapshot(user.id) : null;
    if (prefetched) {
      applySnapshot(prefetched);
      fetchSnapshot({ soft: true });
    } else {
      fetchSnapshot();
    }
    fetchDepartmentHealth();

    let intervalId: number | null = null;
    const startInterval = () => {
      if (intervalId != null) return;
      intervalId = window.setInterval(() => {
        if (document.visibilityState === 'visible') {
          fetchSnapshot({ soft: true });
          fetchDepartmentHealth({ soft: true });
          fetchRiskContext();
          if (insightsFetched.current) fetchInsights();
        }
      }, ACTION_CENTER_REFRESH_MS);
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
      stopInterval();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [fetchSnapshot, fetchDepartmentHealth, fetchInsights, fetchRiskContext, applySnapshot, user?.id]);

  // Enrich risk alerts after KPI counts paint (non-blocking)
  useEffect(() => {
    if (!countsLoading) {
      fetchRiskContext();
    }
  }, [countsLoading, fetchRiskContext]);

  const handleManualRefresh = useCallback(() => {
    tier3Fetched.current = {};
    setResubmissionTasks(null);
    setUnacknowledgedReminders(null);
    setTasksNotTouched(null);
    fetchSnapshot({ soft: true });
    fetchDepartmentHealth({ soft: true });
    fetchRiskContext();
    if (insightsFetched.current) {
      fetchInsights();
    }
  }, [fetchSnapshot, fetchDepartmentHealth, fetchRiskContext, fetchInsights]);

  const handleKpiClick = useCallback(async (type: string, _data: any) => {
    let drillDown: DrillDownData | null = null;

    switch (type) {
      case 'open': {
        let items = openBeyondSla?.tasks || [];
        if (items.length === 0 && (openBeyondSla?.count ?? 0) > 0) {
          const res = await api.executive.getOpenBeyondSla();
          if (mountedRef.current) {
            setOpenBeyondSla(res.data);
            items = res.data?.tasks || [];
          }
        }
        drillDown = { type: 'open', title: 'Critical SLA Breaches', items };
        break;
      }
      case 'overdue': {
        let items = overdue?.tasks || [];
        if (items.length === 0 && (overdue?.count ?? 0) > 0) {
          const res = await api.executive.getOverdue();
          if (mountedRef.current) {
            setOverdue(res.data);
            items = res.data?.tasks || [];
          }
        }
        drillDown = { type: 'overdue', title: 'Overdue Tasks', items };
        break;
      }
      case 'approvals': {
        let items = pendingApprovals?.pendingWithWhom || [];
        if (items.length === 0 && (pendingApprovals?.total ?? 0) > 0) {
          const res = await api.executive.getPendingApprovals();
          if (mountedRef.current) {
            setPendingApprovals(res.data);
            items = res.data?.pendingWithWhom || [];
          }
        }
        drillDown = { type: 'approvals', title: 'Pending Approvals', items };
        break;
      }
      case 'docs': {
        let items = pendingDocs?.documents || [];
        if (items.length === 0 && (pendingDocs?.count ?? 0) > 0) {
          const res = await api.executive.getPendingDocs();
          if (mountedRef.current) {
            setPendingDocs(res.data);
            items = res.data?.documents || [];
          }
        }
        drillDown = { type: 'docs', title: 'Documents Waiting', items };
        break;
      }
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

  const unackCount = unacknowledgedReminders?.items?.length;
  const notTouchedCount = tasksNotTouched?.length;
  const resubmissionCount = resubmissionTasks?.length;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-50 dark:from-slate-900 dark:via-slate-900 dark:to-slate-800">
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
                {(countsLoading || countsRefreshing || departmentRefreshing) && (
                  <span className="ml-2 inline-flex items-center gap-1 text-xs text-indigo-600 dark:text-indigo-400">
                    <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-indigo-500" />
                    {countsLoading ? 'loading' : 'updating'}
                  </span>
                )}
              </p>
            </div>
            <button
              onClick={handleManualRefresh}
              disabled={countsLoading || countsRefreshing}
              className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 transition-colors hover:bg-slate-50 dark:hover:bg-slate-700/50 disabled:opacity-50 shadow-sm"
            >
              <svg className={`h-4 w-4 ${countsLoading || countsRefreshing ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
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

      <main className="mx-auto max-w-7xl space-y-10 px-6 py-8">
        {/* Layer 1 — Requires Attention */}
        <section>
          <SectionHeader title="Requires Attention" subtitle="Items that need your decision or intervention" />
          {countsLoading ? (
            <KpiStripSkeleton count={4} />
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              <SlaKpiCard
                title="Pending Approvals"
                value={pendingApprovals?.total || 0}
                subText="Awaiting action"
                color="amber"
                onClick={() => handleKpiClick('approvals', pendingApprovals)}
                breakdown={pendingApprovals?.breakdown}
              />
              <SlaKpiCard
                title="Overdue Tasks"
                value={overdue?.count || 0}
                subText="Needs attention"
                color="red"
                onClick={() => handleKpiClick('overdue', overdue)}
                slaDays={overdue?.slaDays}
                severity={overdue?.tasks?.[0]?.severity ?? overdue?.topSeverity}
              />
              <SlaKpiCard
                title="Documents Waiting"
                value={pendingDocs?.count || 0}
                subText="Awaiting approval"
                color="amber"
                onClick={() => handleKpiClick('docs', pendingDocs)}
              />
              <SlaKpiCard
                title="Critical SLA Breaches"
                value={openBeyondSla?.count || 0}
                subText="Open beyond SLA"
                color="red"
                onClick={() => handleKpiClick('open', openBeyondSla)}
                slaDays={openBeyondSla?.slaDays}
              />
            </div>
          )}

          {/* Secondary operational tiles */}
          <div className="mt-6">
            {countsLoading ? (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <SkeletonBlock key={i} className="h-28" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
                <SlaKpiCard
                  title="Tasks in Resubmission"
                  value={resubmissionCount ?? 0}
                  subText={resubmissionCount === undefined ? 'Tap to load' : 'Under control'}
                  color="green"
                  onClick={async () => {
                    await ensureResubmission();
                    handleKpiClick('resubmission', null);
                  }}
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
        </section>

        {/* Department Health */}
        <section>
          <SectionHeader title="Department Health" subtitle="Which departments need intervention" />
          {departmentLoading ? (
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
        </section>

        {/* Risk Alerts — paint with KPIs; do not wait on department health */}
        <section>
          <SectionHeader title="Risk Alerts" subtitle="Exceptions that need immediate review" />
          {!countsLoading ? (
            <Suspense fallback={<PanelSkeleton height="h-64" />}>
              <RiskAlertsPanel
                openBeyondSla={openBeyondSla}
                overdue={overdue}
                pendingApprovals={pendingApprovals}
                departmentHealth={departmentHealth}
                onAlertClick={handleKpiClick}
              />
            </Suspense>
          ) : (
            <PanelSkeleton height="h-64" />
          )}
        </section>

        {/* Layer 2 — Executive Insights (collapsed by default) */}
        <section>
          <InsightsAccordion
            expanded={insightsExpanded}
            onToggle={handleInsightsToggle}
            loading={insightsLoading}
          >
            <div className="space-y-8">
              {orgHealthSummary && (
                <OrgHealthKpiStrip data={orgHealthSummary} loading={false} />
              )}
              {slaSummary && <ConfidenceHeader data={slaSummary} />}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                <Suspense fallback={<><PanelSkeleton /><PanelSkeleton /><PanelSkeleton /></>}>
                  <ExecutionFlowPanel data={executionFlow} loading={false} />
                  <DecisionVelocityPanel data={decisionVelocity} loading={false} />
                  <CongestionIntelligencePanel data={congestion} loading={false} />
                </Suspense>
              </div>
            </div>
          </InsightsAccordion>
        </section>
      </main>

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
