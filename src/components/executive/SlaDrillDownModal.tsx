interface SlaDrillDownModalProps {
  data: {
    type: 'open' | 'overdue' | 'approvals' | 'docs' | 'department';
    title: string;
    items: any[];
  };
  onClose: () => void;
}

const SlaDrillDownModal = ({ data, onClose }: SlaDrillDownModalProps) => {
  const renderItem = (item: any, index: number) => {
    switch (data.type) {
      case 'open':
        return (
          <tr key={item.id} className="border-b border-slate-100 dark:border-slate-700/50 hover:bg-slate-50/80 dark:hover:bg-slate-700/30">
            <td className="px-6 py-4 text-sm text-slate-900 dark:text-slate-100">{item.title}</td>
            <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">{item.department}</td>
            <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">{item.currentOwner}</td>
            <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">{item.openSince} days</td>
          </tr>
        );
      case 'overdue':
        return (
          <tr key={item.id} className="border-b border-slate-100 dark:border-slate-700/50 hover:bg-slate-50/80 dark:hover:bg-slate-700/30">
            <td className="px-6 py-4 text-sm text-slate-900 dark:text-slate-100">{item.title}</td>
            <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">{item.assignedTo}</td>
            <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">
              {item.dueDate ? new Date(item.dueDate).toLocaleDateString() : 'No due date'}
            </td>
            <td className="px-6 py-4">
              <span
                className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-medium ${
                  item.severity === 'critical'
                    ? 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300'
                    : item.severity === 'high'
                    ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300'
                    : 'bg-slate-100 dark:bg-slate-700/50 text-slate-700 dark:text-slate-300'
                }`}
              >
                {item.overdueBy} days
              </span>
            </td>
          </tr>
        );
      case 'approvals':
        if (data.items[0]?.approverName) {
          // Pending with whom format
          return (
            <tr key={item.approverId || index} className="border-b border-slate-100 dark:border-slate-700/50 hover:bg-slate-50/80 dark:hover:bg-slate-700/30">
              <td className="px-6 py-4 text-sm text-slate-900 dark:text-slate-100">{item.approverName}</td>
              <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">{item.approverRole}</td>
              <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">{item.pendingCount} items</td>
              <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">{item.longestPending} days</td>
            </tr>
          );
        } else {
          // Task items format
          return (
            <tr key={item.id || index} className="border-b border-slate-100 dark:border-slate-700/50 hover:bg-slate-50/80 dark:hover:bg-slate-700/30">
              <td className="px-6 py-4 text-sm text-slate-900 dark:text-slate-100">{item.taskTitle || item.title}</td>
              <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">{item.pendingWith || 'N/A'}</td>
              <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">
                {item.pendingSince
                  ? new Date(item.pendingSince).toLocaleDateString()
                  : 'N/A'}
              </td>
              <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">{item.daysPending || 0} days</td>
            </tr>
          );
        }
      case 'docs':
        return (
          <tr key={item.id} className="border-b border-slate-100 dark:border-slate-700/50 hover:bg-slate-50/80 dark:hover:bg-slate-700/30">
            <td className="px-6 py-4 text-sm text-slate-900 dark:text-slate-100">{item.documentName}</td>
            <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">{item.pendingWith}</td>
            <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">
              {item.pendingSince
                ? new Date(item.pendingSince).toLocaleDateString()
                : 'N/A'}
            </td>
            <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">{item.daysPending} days</td>
          </tr>
        );
      case 'department':
        return (
          <div className="p-6">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Open Beyond SLA</p>
                <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">{item.openBeyondSla}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Overdue Beyond SLA</p>
                <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">{item.overdueBeyondSla}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Pending Approvals</p>
                <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">{item.pendingApprovals}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Status</p>
                <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">{item.statusLabel}</p>
              </div>
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  const getColumns = () => {
    switch (data.type) {
      case 'open':
        return ['Task Name', 'Department', 'Current Owner', 'Open Since (days)'];
      case 'overdue':
        return ['Task', 'Assigned To', 'Due Date', 'Overdue By'];
      case 'approvals':
        if (data.items[0]?.approverName) {
          return ['Approver', 'Role', 'Pending Items', 'Longest Pending'];
        }
        return ['Task/Doc', 'Pending With', 'Since', 'SLA Breach'];
      case 'docs':
        return ['Document Name', 'Pending With', 'Pending Since', 'Days Pending'];
      default:
        return [];
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 dark:bg-black/70 backdrop-blur-sm">
      <div className="w-full max-w-4xl max-h-[90vh] rounded-2xl border border-slate-200/60 dark:border-slate-700/50 bg-white/80 dark:bg-slate-800/40 backdrop-blur-xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="border-b border-slate-200 dark:border-slate-700/50 bg-gradient-to-r from-slate-50/80 to-white/80 dark:from-slate-800/40 dark:to-slate-900/40 backdrop-blur-sm px-6 py-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{data.title}</h3>
            <button
              onClick={onClose}
              className="rounded-lg p-2 text-slate-400 dark:text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700/50 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
            >
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="overflow-y-auto max-h-[calc(90vh-80px)]">
          {data.type === 'department' ? (
            renderItem(data.items[0], 0)
          ) : (
            <table className="w-full">
              <thead className="bg-slate-50/80 dark:bg-slate-800/40 backdrop-blur-sm border-b border-slate-200 dark:border-slate-700/50 sticky top-0">
                <tr>
                  {getColumns().map((col) => (
                    <th key={col} className="px-6 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                {data.items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={getColumns().length}
                      className="px-6 py-12 text-center text-slate-500 dark:text-slate-400"
                    >
                      No items found
                    </td>
                  </tr>
                ) : (
                  data.items.map((item, index) => renderItem(item, index))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};

export default SlaDrillDownModal;

