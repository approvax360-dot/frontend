interface DepartmentHealthMatrixProps {
  data: {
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
  } | null;
  onDepartmentClick: (dept: any) => void;
}

const DepartmentHealthMatrix = ({ data, onDepartmentClick }: DepartmentHealthMatrixProps) => {
  // Safety check for null/undefined data
  if (!data || !data.departments) {
    return (
      <div className="rounded-2xl border border-slate-200/60 dark:border-slate-700/50 bg-white/80 dark:bg-slate-800/40 backdrop-blur-xl shadow-sm overflow-hidden">
        <div className="border-b border-slate-100 dark:border-slate-700/50 bg-gradient-to-r from-slate-50/80 to-white/80 dark:from-slate-800/40 dark:to-slate-900/40 backdrop-blur-sm px-6 py-4">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Department SLA Health</h3>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Heatmap view of department performance</p>
        </div>
        <div className="px-6 py-12 text-center">
          <p className="text-slate-500 dark:text-slate-400">Loading...</p>
        </div>
      </div>
    );
  }
  const getStatusBadge = (status: 'good' | 'warning' | 'critical', label: string) => {
    const statusConfig = {
      critical: {
        bg: 'bg-gradient-to-r from-red-50 to-red-100 dark:from-red-900/40 dark:to-red-800/40',
        text: 'text-red-700 dark:text-red-300',
        icon: '🔴',
      },
      warning: {
        bg: 'bg-gradient-to-r from-amber-50 to-amber-100 dark:from-amber-900/40 dark:to-amber-800/40',
        text: 'text-amber-700 dark:text-amber-300',
        icon: '🟡',
      },
      good: {
        bg: 'bg-gradient-to-r from-emerald-50 to-emerald-100 dark:from-emerald-900/40 dark:to-emerald-800/40',
        text: 'text-emerald-700 dark:text-emerald-300',
        icon: '🟢',
      },
    };

    const config = statusConfig[status];

    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium ${config.bg} ${config.text}`}
      >
        {config.icon}
        {label}
      </span>
    );
  };

  return (
    <div className="rounded-2xl border border-slate-200/60 dark:border-slate-700/50 bg-white/80 dark:bg-slate-800/40 backdrop-blur-xl shadow-sm overflow-hidden">
      <div className="border-b border-slate-100 dark:border-slate-700/50 bg-gradient-to-r from-slate-50/80 to-white/80 dark:from-slate-800/40 dark:to-slate-900/40 backdrop-blur-sm px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Department SLA Health</h3>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Heatmap view of department performance</p>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <div className="text-right">
              <p className="font-semibold text-slate-900 dark:text-slate-100">{data.summary.total}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">Total</p>
            </div>
            <div className="text-right">
              <p className="font-semibold text-emerald-600 dark:text-emerald-400">{data.summary.good}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">Good</p>
            </div>
            <div className="text-right">
              <p className="font-semibold text-amber-600 dark:text-amber-400">{data.summary.warning}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">Warning</p>
            </div>
            <div className="text-right">
              <p className="font-semibold text-red-600 dark:text-red-400">{data.summary.critical}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">Critical</p>
            </div>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gradient-to-r from-slate-50/80 to-white/80 dark:from-slate-800/40 dark:to-slate-900/40 backdrop-blur-sm border-b border-slate-200 dark:border-slate-700/50">
            <tr>
              <th className="px-6 py-4 text-left text-sm font-semibold text-slate-700 dark:text-slate-300">Department</th>
              <th className="px-6 py-4 text-center text-sm font-semibold text-slate-700 dark:text-slate-300">Open &gt;2d</th>
              <th className="px-6 py-4 text-center text-sm font-semibold text-slate-700 dark:text-slate-300">Overdue &gt;3d</th>
              <th className="px-6 py-4 text-center text-sm font-semibold text-slate-700 dark:text-slate-300">Pending Approval</th>
              <th className="px-6 py-4 text-center text-sm font-semibold text-slate-700 dark:text-slate-300">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
            {data.departments.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-12 text-center text-slate-500 dark:text-slate-400">
                  No departments found
                </td>
              </tr>
            ) : (
              data.departments.map((dept) => (
                <tr
                  key={dept.id}
                  className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-700/30 cursor-pointer"
                  onClick={() => onDepartmentClick(dept)}
                >
                  <td className="px-6 py-4">
                    <p className="font-medium text-slate-900 dark:text-slate-100">{dept.name}</p>
                  </td>
                  <td className="px-6 py-4 text-center">
                    <span className="inline-flex items-center rounded-full px-3 py-1 text-sm font-medium bg-slate-100 dark:bg-slate-700/50 text-slate-700 dark:text-slate-300">
                      {dept.openBeyondSla}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-center">
                    <span className="inline-flex items-center rounded-full px-3 py-1 text-sm font-medium bg-slate-100 dark:bg-slate-700/50 text-slate-700 dark:text-slate-300">
                      {dept.overdueBeyondSla}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-center">
                    <span className="inline-flex items-center rounded-full px-3 py-1 text-sm font-medium bg-slate-100 dark:bg-slate-700/50 text-slate-700 dark:text-slate-300">
                      {dept.pendingApprovals}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-center">
                    {getStatusBadge(dept.status, dept.statusLabel)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default DepartmentHealthMatrix;

