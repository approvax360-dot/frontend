import { useEffect, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import api from '../../services/api';
import ConfidenceHeader from '../../components/executive/ConfidenceHeader';
import OrgHealthKpiStrip from '../../components/executive/OrgHealthKpiStrip';
import ExecutionFlowPanel from '../../components/executive/ExecutionFlowPanel';
import DecisionVelocityPanel from '../../components/executive/DecisionVelocityPanel';
import CongestionIntelligencePanel from '../../components/executive/CongestionIntelligencePanel';
import SlaKpiCard from '../../components/executive/SlaKpiCard';
import DepartmentHealthMatrix from '../../components/executive/DepartmentHealthMatrix';
import RiskAlertsPanel from '../../components/executive/RiskAlertsPanel';
import SlaDrillDownModal from '../../components/executive/SlaDrillDownModal';
import MomentumPanel from '../../components/momentum/MomentumPanel';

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
  resubmissionCount?: number; // Tasks requiring resubmission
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

const ExecutiveDashboard = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());
  const [slaSummary, setSlaSummary] = useState<SlaSummary | null>(null);
  const [openBeyondSla, setOpenBeyondSla] = useState<OpenBeyondSla | null>(null);
  const [overdue, setOverdue] = useState<Overdue | null>(null);
  const [pendingApprovals, setPendingApprovals] = useState<PendingApprovals | null>(null);
  const [pendingDocs, setPendingDocs] = useState<PendingDocs | null>(null);
  const [departmentHealth, setDepartmentHealth] = useState<DepartmentHealth | null>(null);
  const [resubmissionTasks, setResubmissionTasks] = useState<any[] | null>(null);
  const [unacknowledgedReminders, setUnacknowledgedReminders] = useState<{ items: any[]; maxDaysSince: number } | null>(null);
  const [tasksNotTouched, setTasksNotTouched] = useState<any[] | null>(null);
  const [orgHealthSummary, setOrgHealthSummary] = useState<any | null>(null);
  const [executionFlow, setExecutionFlow] = useState<any | null>(null);
  const [decisionVelocity, setDecisionVelocity] = useState<any | null>(null);
  const [congestion, setCongestion] = useState<any | null>(null);
  const [drillDownData, setDrillDownData] = useState<DrillDownData | null>(null);
  const [showDrillDown, setShowDrillDown] = useState(false);

  const fetchAllData = async () => {
    try {
      setLoading(true);
      const results = await Promise.allSettled([
        api.executive.getSlaSummary(),
        api.executive.getOrgHealthSummary(),
        api.executive.getExecutionFlow(),
        api.executive.getDecisionVelocity(),
        api.executive.getCongestion(),
        api.executive.getOpenBeyondSla(),
        api.executive.getOverdue(),
        api.executive.getPendingApprovals(),
        api.executive.getPendingDocs(),
        api.executive.getDepartmentHealth(),
        api.executive.getResubmissionTasks(),
        api.executive.getUnacknowledgedReminders(),
        api.executive.getTasksNotTouched(),
      ]);

      const [
        slaSummaryRes,
        orgHealthRes,
        executionFlowRes,
        decisionVelocityRes,
        congestionRes,
        openBeyondSlaRes,
        overdueRes,
        pendingApprovalsRes,
        pendingDocsRes,
        departmentHealthRes,
        resubmissionRes,
        unacknowledgedRes,
        notTouchedRes,
      ] = results;

      setSlaSummary(slaSummaryRes.status === 'fulfilled' ? slaSummaryRes.value.data : null);
      setOrgHealthSummary(orgHealthRes.status === 'fulfilled' ? orgHealthRes.value.data : null);
      setExecutionFlow(executionFlowRes.status === 'fulfilled' ? executionFlowRes.value.data : null);
      setDecisionVelocity(decisionVelocityRes.status === 'fulfilled' ? decisionVelocityRes.value.data : null);
      setCongestion(congestionRes.status === 'fulfilled' ? congestionRes.value.data : null);
      setOpenBeyondSla(openBeyondSlaRes.status === 'fulfilled' ? openBeyondSlaRes.value.data : null);
      setOverdue(overdueRes.status === 'fulfilled' ? overdueRes.value.data : null);
      setPendingApprovals(pendingApprovalsRes.status === 'fulfilled' ? pendingApprovalsRes.value.data : null);
      setPendingDocs(pendingDocsRes.status === 'fulfilled' ? pendingDocsRes.value.data : null);
      setDepartmentHealth(departmentHealthRes.status === 'fulfilled' ? departmentHealthRes.value.data : null);
      setResubmissionTasks(resubmissionRes.status === 'fulfilled' ? resubmissionRes.value.data?.items || [] : []);
      setUnacknowledgedReminders(
        unacknowledgedRes.status === 'fulfilled'
          ? { items: unacknowledgedRes.value.data?.items || [], maxDaysSince: unacknowledgedRes.value.data?.maxDaysSince || 0 }
          : { items: [], maxDaysSince: 0 }
      );
      setTasksNotTouched(notTouchedRes.status === 'fulfilled' ? notTouchedRes.value.data?.items || [] : []);
      setLastRefresh(new Date());
    } catch (error: any) {
      console.error('Failed to fetch executive dashboard:', error);
      // Set empty data on error to prevent crashes
      setDepartmentHealth({ departments: [], summary: { total: 0, good: 0, warning: 0, critical: 0 } });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData();
    // Auto-refresh every 60 seconds
    const interval = setInterval(fetchAllData, 60000);
    return () => clearInterval(interval);
  }, []);

  const handleKpiClick = (type: string, data: any) => {
    let drillDown: DrillDownData | null = null;

    switch (type) {
      case 'open':
        drillDown = {
          type: 'open',
          title: 'Tasks Open Beyond SLA',
          items: openBeyondSla?.tasks || [],
        };
        break;
      case 'overdue':
        drillDown = {
          type: 'overdue',
          title: 'Overdue Tasks',
          items: overdue?.tasks || [],
        };
        break;
      case 'approvals':
        drillDown = {
          type: 'approvals',
          title: 'Pending Approvals',
          items: pendingApprovals?.pendingWithWhom || [],
        };
        break;
      case 'docs':
        drillDown = {
          type: 'docs',
          title: 'Pending Documents',
          items: pendingDocs?.documents || [],
        };
        break;
      case 'resubmission':
        drillDown = {
          type: 'resubmission',
          title: 'Tasks in Resubmission',
          items: resubmissionTasks || [],
        };
        break;
      case 'unacknowledged-reminders':
        drillDown = {
          type: 'unacknowledged-reminders',
          title: 'Unacknowledged Reminders',
          items: unacknowledgedReminders?.items || [],
        };
        break;
      case 'tasks-not-touched':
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
  };

  const handleDepartmentClick = (dept: any) => {
    setDrillDownData({
      type: 'department',
      title: `${dept.name} - Department Details`,
      items: [dept],
      departmentId: dept.id,
    });
    setShowDrillDown(true);
  };

  const handleMetricClick = async (departmentId: string, metric: 'open' | 'overdue' | 'pendingApprovals', value: number) => {
    if (value === 0) return;

    // Find the department data
    const dept = departmentHealth?.departments.find(d => d.id === departmentId);
    if (!dept) return;

    setDrillDownData({
      type: 'department',
      title: `${dept.name} - ${metric === 'open' ? 'Open Beyond SLA' : metric === 'overdue' ? 'Overdue Tasks' : 'Pending Approvals'}`,
      items: [dept],
      departmentId: departmentId,
      metric: metric,
    });
    setShowDrillDown(true);
  };


  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-50 dark:from-slate-900 dark:via-slate-900 dark:to-slate-800">
        <div className="flex h-screen items-center justify-center">
          <div className="flex flex-col items-center gap-4">
            <div className="h-12 w-12 animate-spin rounded-full border-4 border-indigo-500 dark:border-indigo-400 border-t-transparent" />
            <p className="text-slate-600 dark:text-slate-400">Loading executive dashboard...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-50 dark:from-slate-900 dark:via-slate-900 dark:to-slate-800">
      {/* Modern Header with Glassmorphism */}
      <header className="sticky top-0 z-50 border-b border-slate-200/80 dark:border-slate-700/50 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl shadow-sm">
        <div className="mx-auto max-w-7xl px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Executive Dashboard</h1>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Welcome back, {user?.name || 'Executive'} • Last updated:{' '}
                {lastRefresh.toLocaleTimeString()}
              </p>
            </div>
            <button
              onClick={fetchAllData}
              className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 transition-colors hover:bg-slate-50 dark:hover:bg-slate-700/50 shadow-sm"
            >
              <svg
                className="h-4 w-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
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

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-6 py-8">
        {/* Momentum Field — Executive KPI Strip + OMI */}
        <div className="mb-8">
          <OrgHealthKpiStrip data={orgHealthSummary} loading={loading} />
        </div>

        {/* Execution Flow + Decision Velocity + Congestion */}
        <div className="mb-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
          <ExecutionFlowPanel data={executionFlow} loading={loading} />
          <DecisionVelocityPanel data={decisionVelocity} loading={loading} />
          <CongestionIntelligencePanel data={congestion} loading={loading} />
        </div>

        {/* Executive Confidence Header */}
        {slaSummary && (
          <div className="mb-8">
            <ConfidenceHeader data={slaSummary} />
          </div>
        )}

        {/* SLA Risk KPI Cards */}
        <div className="mb-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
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

        {/* Main Dashboard Grid */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Left Column - Department Health */}
          <div className="lg:col-span-2 space-y-6">
            {departmentHealth && (
              <DepartmentHealthMatrix
                data={departmentHealth}
                onDepartmentClick={handleDepartmentClick}
                onMetricClick={handleMetricClick}
              />
            )}
          </div>

          {/* Right Column - Risk Alerts */}
          <div>
            <RiskAlertsPanel
              openBeyondSla={openBeyondSla}
              overdue={overdue}
              pendingApprovals={pendingApprovals}
              departmentHealth={departmentHealth}
              onAlertClick={handleKpiClick}
            />
          </div>
        </div>

        {/* Momentum Panel - Below Control Tower */}
        <div className="mt-8">
          <MomentumPanel />
        </div>
      </main>

      {/* Drill-down Modal */}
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

export default ExecutiveDashboard;

