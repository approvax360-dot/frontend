interface RiskAlertsPanelProps {
  openBeyondSla: any;
  overdue: any;
  pendingApprovals: any;
  departmentHealth: any;
  onAlertClick: (type: string, data: any) => void;
}

const RiskAlertsPanel = ({
  openBeyondSla,
  overdue,
  pendingApprovals,
  departmentHealth,
  onAlertClick,
}: RiskAlertsPanelProps) => {
  const alerts: Array<{
    id: string;
    title: string;
    message: string;
    severity: 'critical' | 'warning';
    type: string;
    data: any;
  }> = [];

  // Alert 1: Overdue tasks > 5 days
  const criticalOverdueFromTasks = overdue?.tasks?.filter((t: any) => t.overdueBy > 5) ?? [];
  const hasCriticalOverdue =
    criticalOverdueFromTasks.length > 0 ||
    (overdue?.count > 0 && overdue?.topSeverity === 'critical');
  if (hasCriticalOverdue) {
    const criticalCount =
      criticalOverdueFromTasks.length > 0 ? criticalOverdueFromTasks.length : overdue.count;
    alerts.push({
      id: 'overdue-critical',
      title: `${criticalCount} tasks overdue by more than 5 days`,
      message: 'These tasks require immediate attention',
      severity: 'critical',
      type: 'overdue',
      data: overdue,
    });
  }

  // Alert 2: Department crossed SLA threshold
  if (departmentHealth?.summary?.critical > 0) {
    alerts.push({
      id: 'dept-critical',
      title: `${departmentHealth.summary.critical} department(s) crossed SLA threshold`,
      message: 'Critical departments need immediate review',
      severity: 'critical',
      type: 'department',
      data: departmentHealth,
    });
  }

  // Alert 3: Multiple approvals pending with same approver > 4 days
  if (pendingApprovals?.pendingWithWhom) {
    const longPending = pendingApprovals.pendingWithWhom.filter(
      (p: any) => p.longestPending > 4 && p.pendingCount > 1
    );
    if (longPending.length > 0) {
      alerts.push({
        id: 'approver-bottleneck',
        title: `${longPending.length} approver(s) with multiple items pending > 4 days`,
        message: 'Approval bottlenecks detected',
        severity: 'warning',
        type: 'approvals',
        data: pendingApprovals,
      });
    }
  }

  // Alert 4: Open tasks beyond SLA
  if (openBeyondSla?.count > 5) {
    alerts.push({
      id: 'open-sla',
      title: `${openBeyondSla.count} tasks open beyond SLA`,
      message: 'Multiple tasks stuck in open status',
      severity: 'warning',
      type: 'open',
      data: openBeyondSla,
    });
  }

  if (alerts.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200/60 dark:border-slate-700/50 bg-white/80 dark:bg-slate-800/40 backdrop-blur-xl shadow-sm p-6">
        <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">Risk Alerts</h3>
        <div className="text-center py-8">
          <div className="inline-flex items-center justify-center h-12 w-12 rounded-full bg-emerald-100 dark:bg-emerald-900/30 mb-3">
            <svg
              className="h-6 w-6 text-emerald-600 dark:text-emerald-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 13l4 4L19 7"
              />
            </svg>
          </div>
          <p className="text-sm font-medium text-slate-900 dark:text-slate-100">All Clear</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">No critical alerts</p>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200/60 dark:border-slate-700/50 bg-white/80 dark:bg-slate-800/40 backdrop-blur-xl shadow-sm p-6">
      <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">Risk Alerts</h3>
      <div className="space-y-3">
        {alerts.map((alert) => (
          <div
            key={alert.id}
            className={`group rounded-xl border p-4 shadow-sm transition-all hover:shadow-md cursor-pointer backdrop-blur-sm ${
              alert.severity === 'critical'
                ? 'border-red-200/60 dark:border-red-800/50 bg-gradient-to-r from-red-50/80 to-white/80 dark:from-red-900/30 dark:to-slate-800/40'
                : 'border-amber-200/60 dark:border-amber-800/50 bg-gradient-to-r from-amber-50/80 to-white/80 dark:from-amber-900/30 dark:to-slate-800/40'
            }`}
            onClick={() => onAlertClick(alert.type, alert.data)}
          >
            <div className="flex items-start gap-3">
              <div
                className={`flex-shrink-0 rounded-lg p-2 ${
                  alert.severity === 'critical' ? 'bg-red-100 dark:bg-red-900/40' : 'bg-amber-100 dark:bg-amber-900/40'
                }`}
              >
                <svg
                  className={`h-5 w-5 ${
                    alert.severity === 'critical' ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-400'
                  }`}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                  />
                </svg>
              </div>
              <div className="flex-1">
                <p className="font-semibold text-slate-900 dark:text-slate-100">{alert.title}</p>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{alert.message}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default RiskAlertsPanel;

