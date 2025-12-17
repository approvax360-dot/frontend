interface PendingWithWhomPanelProps {
  data: {
    items: Array<{
      approverId: string;
      name: string;
      role: string;
      email: string;
      pendingItems: number;
      longestPending: number;
      taskCount: number;
      docCount: number;
    }>;
  } | null;
  onItemClick: (item: any) => void;
}

const PendingWithWhomPanel = ({ data, onItemClick }: PendingWithWhomPanelProps) => {
  // Safety check for null/undefined data
  if (!data || !data.items) {
    return (
      <div className="rounded-2xl border border-slate-200/60 dark:border-slate-700/50 bg-white/80 dark:bg-slate-800/40 backdrop-blur-xl shadow-sm overflow-hidden">
        <div className="border-b border-slate-100 dark:border-slate-700/50 bg-gradient-to-r from-slate-50/80 to-white/80 dark:from-slate-800/40 dark:to-slate-900/40 backdrop-blur-sm px-6 py-4">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Pending With Whom</h3>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Accountability panel - ranked by longest pending</p>
        </div>
        <div className="px-6 py-12 text-center">
          <p className="text-slate-500 dark:text-slate-400">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200/60 dark:border-slate-700/50 bg-white/80 dark:bg-slate-800/40 backdrop-blur-xl shadow-sm overflow-hidden">
      <div className="border-b border-slate-100 dark:border-slate-700/50 bg-gradient-to-r from-slate-50/80 to-white/80 dark:from-slate-800/40 dark:to-slate-900/40 backdrop-blur-sm px-6 py-4">
        <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Pending With Whom</h3>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Accountability panel - ranked by longest pending</p>
      </div>

      <div className="divide-y divide-slate-100 dark:divide-slate-700/50">
        {data.items.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-slate-500 dark:text-slate-400">No pending items</p>
          </div>
        ) : (
          data.items.map((item, index) => {
            const statusColor =
              item.longestPending > 5
                ? 'bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-300'
                : item.longestPending > 3
                ? 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300'
                : 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300';

            return (
              <div
                key={item.approverId}
                className="group px-6 py-4 transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-700/30 cursor-pointer"
                onClick={() => onItemClick(item)}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    {/* Rank badge */}
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-indigo-600 dark:from-indigo-600 dark:to-indigo-700 text-xs font-bold text-white shadow-md">
                      {index + 1}
                    </div>

                    <div>
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{item.name}</p>
                      <p className="text-sm text-slate-500 dark:text-slate-400">{item.role}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-6">
                    <div className="text-right">
                      <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">{item.pendingItems}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Pending Items</p>
                      <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                        {item.taskCount} tasks • {item.docCount} docs
                      </p>
                    </div>

                    {/* Color-coded SLA badge */}
                    <div className={`rounded-lg px-3 py-1.5 ${statusColor}`}>
                      <p className="text-sm font-medium">{item.longestPending} days</p>
                      <p className="text-xs opacity-80">Longest</p>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default PendingWithWhomPanel;

