import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useEventStream } from '../../contexts/EventStreamContext';
import api from '../../services/api';
import ConfidenceHeader from '../../components/executive/ConfidenceHeader';
import SlaKpiCard from '../../components/executive/SlaKpiCard';
import RiskAlertsPanel from '../../components/executive/RiskAlertsPanel';
import SlaDrillDownModal from '../../components/executive/SlaDrillDownModal';
import ReflectionCard from '../../components/rhythm/ReflectionCard';
import PersonalVelocityChart from '../../components/rhythm/PersonalVelocityChart';
import ResponseCadenceChart from '../../components/rhythm/ResponseCadenceChart';
import MomentumTrendLine from '../../components/rhythm/MomentumTrendLine';
import SignalCompositionChart from '../../components/rhythm/SignalCompositionChart';
import ConsistencyIndicator from '../../components/rhythm/ConsistencyIndicator';
import PersonalBacklogTrend from '../../components/rhythm/PersonalBacklogTrend';
import LoopClosureRate from '../../components/rhythm/LoopClosureRate';
import MomentumPanel, { MomentumSummary } from '../../components/momentum/MomentumPanel';
import ExecutionActivityPanel from '../../components/momentum/ExecutionActivityPanel';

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

interface DrillDownData {
  type: 'open' | 'overdue' | 'approvals' | 'docs' | 'resubmission' | 'unacknowledged-reminders' | 'tasks-not-touched';
  title: string;
  items: any[];
}

interface RhythmData {
  dates: string[];
  reflection: {
    weekLoopsClosed: number;
    completionDeltaPct: number;
    cadenceDirection: 'improving' | 'stable' | 'slowing';
    backlogDirection: 'clearing' | 'stable' | 'accumulating';
    incomingLoad: { thisWeek: number; weeklyAvg: number };
  };
  velocity: { daily: number[]; rolling7d: number[] };
  cadence: { daily: (number | null)[]; rolling7d: number[] };
  momentumTrend: number[];
  signalComposition: Record<string, number>;
  consistency: {
    activeDays: number;
    totalDays: number;
    activityMap: Array<{ date: string; active: boolean }>;
  };
  backlogTrend: (number | null)[];
  loopClosureRate: number;
  badges: Array<{ badgeKey: string; badgeName: string; earnedAt: string }>;
  live: {
    todayCreated: number;
    todayCompleted: number;
    openTasks: number;
    todayApprovals: number;
    todaySignals: number;
  };
  dataAsOf: string;
}

const UserDashboard = () => {
  const { user } = useAuth();
  const { isConnected: sseConnected, subscribe } = useEventStream();
  const refreshTimerRef = useRef<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());
  const [slaSummary, setSlaSummary] = useState<SlaSummary | null>(null);
  const [openBeyondSla, setOpenBeyondSla] = useState<OpenBeyondSla | null>(null);
  const [overdue, setOverdue] = useState<Overdue | null>(null);
  const [pendingApprovals, setPendingApprovals] = useState<PendingApprovals | null>(null);
  const [pendingDocs, setPendingDocs] = useState<PendingDocs | null>(null);
  const [resubmissionTasks, setResubmissionTasks] = useState<any[] | null>(null);
  const [unacknowledgedReminders, setUnacknowledgedReminders] = useState<{ items: any[]; maxDaysSince: number } | null>(null);
  const [tasksNotTouched, setTasksNotTouched] = useState<any[] | null>(null);
  const [rhythm, setRhythm] = useState<RhythmData | null>(null);
  const [momentum, setMomentum] = useState<MomentumSummary | null>(null);
  const [momentumLoading, setMomentumLoading] = useState(true);
  const [drillDownData, setDrillDownData] = useState<DrillDownData | null>(null);
  const [showDrillDown, setShowDrillDown] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  const fetchAllData = async () => {
    try {
      setLoading(true);
      setMomentumLoading(true);

      const results = await Promise.allSettled([
        api.myRhythm.getDashboard(),
        api.userDashboard.getSlaSummary(),
        api.userDashboard.getOpenBeyondSla(),
        api.userDashboard.getOverdue(),
        api.userDashboard.getPendingApprovals(),
        api.userDashboard.getPendingDocs(),
        api.userDashboard.getResubmissionTasks(),
        api.userDashboard.getUnacknowledgedReminders(),
        api.userDashboard.getTasksNotTouched(),
        api.momentum.getSummary(),
      ]);

      const [
        rhythmRes,
        slaSummaryRes,
        openBeyondSlaRes,
        overdueRes,
        pendingApprovalsRes,
        pendingDocsRes,
        resubmissionRes,
        unacknowledgedRes,
        notTouchedRes,
        momentumRes,
      ] = results;

      setRhythm(rhythmRes.status === 'fulfilled' ? rhythmRes.value.data : null);
      setSlaSummary(slaSummaryRes.status === 'fulfilled' ? slaSummaryRes.value.data : null);
      setOpenBeyondSla(openBeyondSlaRes.status === 'fulfilled' ? openBeyondSlaRes.value.data : null);
      setOverdue(overdueRes.status === 'fulfilled' ? overdueRes.value.data : null);
      setPendingApprovals(pendingApprovalsRes.status === 'fulfilled' ? pendingApprovalsRes.value.data : null);
      setPendingDocs(pendingDocsRes.status === 'fulfilled' ? pendingDocsRes.value.data : null);
      setResubmissionTasks(resubmissionRes.status === 'fulfilled' ? resubmissionRes.value.data?.items || [] : []);
      setUnacknowledgedReminders(
        unacknowledgedRes.status === 'fulfilled'
          ? { items: unacknowledgedRes.value.data?.items || [], maxDaysSince: unacknowledgedRes.value.data?.maxDaysSince || 0 }
          : { items: [], maxDaysSince: 0 }
      );
      setTasksNotTouched(notTouchedRes.status === 'fulfilled' ? notTouchedRes.value.data?.items || [] : []);
      setMomentum(momentumRes.status === 'fulfilled' ? momentumRes.value.data : null);
      setLastRefresh(new Date());
    } catch (error: any) {
      console.error('Failed to fetch dashboard:', error);
    } finally {
      setLoading(false);
      setMomentumLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData();
    const unsubscribe = subscribe((evt) => {
      if (
        evt.type === 'dashboard.refresh' ||
        evt.type.startsWith('task.') ||
        evt.type.startsWith('approval.') ||
        evt.type === 'reminder.updated'
      ) {
        if (!refreshTimerRef.current) {
          refreshTimerRef.current = window.setTimeout(() => {
            refreshTimerRef.current = null;
            fetchAllData();
          }, 10_000);
        }
      }
    });
    // Slow 5-minute safety fallback only when SSE is disconnected
    const interval = sseConnected ? null : setInterval(fetchAllData, 300_000);
    return () => {
      unsubscribe();
      if (refreshTimerRef.current) {
        window.clearTimeout(refreshTimerRef.current);
        refreshTimerRef.current = null;
      }
      if (interval) clearInterval(interval);
    };
  }, [sseConnected, subscribe]);

  const handleKpiClick = (type: string, _data: any) => {
    let drillDown: DrillDownData | null = null;
    switch (type) {
      case 'open':
        drillDown = { type: 'open', title: 'My Tasks Open Beyond SLA', items: openBeyondSla?.tasks || [] };
        break;
      case 'overdue':
        drillDown = { type: 'overdue', title: 'My Overdue Tasks', items: overdue?.tasks || [] };
        break;
      case 'approvals':
        drillDown = { type: 'approvals', title: 'My Pending Approvals', items: pendingApprovals?.pendingWithWhom || [] };
        break;
      case 'docs':
        drillDown = { type: 'docs', title: 'My Pending Documents', items: pendingDocs?.documents || [] };
        break;
      case 'resubmission':
        drillDown = { type: 'resubmission', title: 'My Tasks in Resubmission', items: resubmissionTasks || [] };
        break;
      case 'unacknowledged-reminders':
        drillDown = { type: 'unacknowledged-reminders', title: 'My Unacknowledged Reminders', items: unacknowledgedReminders?.items || [] };
        break;
      case 'tasks-not-touched':
        drillDown = { type: 'tasks-not-touched', title: 'My Tasks Not Touched for More Than a Week', items: tasksNotTouched || [] };
        break;
    }
    if (drillDown) {
      setDrillDownData(drillDown);
      setShowDrillDown(true);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-50 dark:from-slate-900 dark:via-slate-900 dark:to-slate-800">
        <div className="flex h-screen items-center justify-center">
          <div className="flex flex-col items-center gap-4">
            <div className="h-12 w-12 animate-spin rounded-full border-4 border-slate-400 dark:border-slate-500 border-t-transparent" />
            <p className="text-slate-500 dark:text-slate-400">Loading your rhythm...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-50 dark:from-slate-900 dark:via-slate-900 dark:to-slate-800">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-slate-200/80 dark:border-slate-700/50 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl shadow-sm">
        <div className="mx-auto max-w-7xl px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">My Rhythm</h1>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {user?.name || 'User'} — last 30 days, private to you
              </p>
            </div>
            <div className="flex items-center gap-3">
              {rhythm?.live && (
                <div className="hidden sm:flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400 mr-4">
                  <span>Today: {rhythm.live.todayCompleted} completed</span>
                  <span className="text-slate-300 dark:text-slate-600">|</span>
                  <span>{rhythm.live.openTasks} open</span>
                </div>
              )}
              <button
                onClick={fetchAllData}
                className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 transition-colors hover:bg-slate-50 dark:hover:bg-slate-700/50 shadow-sm"
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                Refresh
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        {/* ─── Reflection Layer ─────────────────────────── */}
        <div className="mb-8">
          <ReflectionCard data={rhythm?.reflection ?? null} />
        </div>

        {/* ─── Momentum OS (private execution intelligence) ─ */}
        <div className="mb-8 space-y-6">
          <MomentumPanel summary={momentum} loading={momentumLoading && !momentum} />
          <ExecutionActivityPanel
            defaultScope="me"
            title="My execution activity"
            subtitle="Created, commented, completed, approved — with every positive and negative point in the period"
          />
        </div>

        {/* ─── Rhythm Layer ─────────────────────────────── */}
        {rhythm && (
          <>
            {/* Primary: Velocity + Cadence */}
            <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
              <PersonalVelocityChart
                dates={rhythm.dates}
                daily={rhythm.velocity.daily}
                rolling7d={rhythm.velocity.rolling7d}
              />
              <ResponseCadenceChart
                dates={rhythm.dates}
                rolling7d={rhythm.cadence.rolling7d}
              />
            </div>

            {/* Secondary: Momentum + Signal Composition */}
            <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
              <MomentumTrendLine
                dates={rhythm.dates}
                scores={rhythm.momentumTrend}
              />
              <SignalCompositionChart
                composition={rhythm.signalComposition}
              />
            </div>

            {/* Tertiary: Consistency + Backlog + Loop Closure */}
            <div className="mb-8 grid grid-cols-1 gap-6 md:grid-cols-3">
              <ConsistencyIndicator
                activeDays={rhythm.consistency.activeDays}
                totalDays={rhythm.consistency.totalDays}
                activityMap={rhythm.consistency.activityMap}
              />
              <PersonalBacklogTrend
                dates={rhythm.dates}
                backlog={rhythm.backlogTrend}
              />
              <LoopClosureRate rate={rhythm.loopClosureRate} />
            </div>
          </>
        )}

        {/* ─── Operational Details (collapsible) ────────── */}
        <div className="border-t border-slate-200/60 dark:border-slate-700/40 pt-6">
          <button
            onClick={() => setShowDetails(!showDetails)}
            className="flex items-center gap-2 text-sm font-medium text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300 transition-colors"
          >
            <svg
              className={`h-4 w-4 transition-transform ${showDetails ? 'rotate-90' : ''}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
            Operational Details
          </button>

          {showDetails && (
            <div className="mt-6 space-y-8">
              {slaSummary && (
                <ConfidenceHeader data={slaSummary} />
              )}

              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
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
                  value={slaSummary?.resubmissionCount || 0}
                  subText="Under control"
                  color="green"
                  onClick={() => handleKpiClick('resubmission', { items: resubmissionTasks || [] })}
                />
                <SlaKpiCard
                  title="Unacknowledged Reminders"
                  value={unacknowledgedReminders?.items?.length || 0}
                  subText={unacknowledgedReminders?.maxDaysSince ? `${unacknowledgedReminders.maxDaysSince} days since` : 'No reminders'}
                  color="amber"
                  onClick={() => handleKpiClick('unacknowledged-reminders', { items: unacknowledgedReminders?.items || [] })}
                />
                <SlaKpiCard
                  title="Tasks Not Touched > 1 Week"
                  value={tasksNotTouched?.length || 0}
                  subText="No activity for 7+ days"
                  color="red"
                  onClick={() => handleKpiClick('tasks-not-touched', { items: tasksNotTouched || [] })}
                />
              </div>

              <RiskAlertsPanel
                openBeyondSla={openBeyondSla}
                overdue={overdue}
                pendingApprovals={pendingApprovals}
                departmentHealth={null}
                onAlertClick={handleKpiClick}
              />
            </div>
          )}
        </div>
      </main>

      {showDrillDown && drillDownData && (
        <SlaDrillDownModal
          data={drillDownData}
          onClose={() => {
            setShowDrillDown(false);
            setDrillDownData(null);
          }}
        />
      )}
    </div>
  );
};

export default UserDashboard;
