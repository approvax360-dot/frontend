type MomentumSummary = {
  windowDays: number;
  totalSignals: number;
  signalsByType: Record<string, number>;
  badges: Array<{
    badgeKey: string;
    badgeName: string;
    earnedAt: string;
  }>;
};

const signalLabels: Record<string, string> = {
  task_created: 'Task created',
  clear_creation: 'Clear creation',
  task_completed: 'Task completed',
  comment_added: 'Comment added',
  fast_ack: 'Fast acknowledgment',
  task_forwarded: 'Task forwarded',
  task_resubmitted: 'Task resubmitted',
  due_date_requested: 'Due date requested',
  due_date_approved: 'Due date approved',
};

const formatSignalLabel = (signalType: string) =>
  signalLabels[signalType] || signalType.replace(/_/g, ' ');

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

const MomentumPanel = ({
  summary,
  loading,
}: {
  summary: MomentumSummary | null;
  loading?: boolean;
}) => {
  const signalsByType = summary?.signalsByType ?? {};
  const topSignals = Object.entries(signalsByType)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);

  return (
    <div className="rounded-2xl border border-slate-200/60 dark:border-slate-700/50 bg-white/80 dark:bg-slate-800/40 backdrop-blur-xl shadow-lg shadow-slate-200/40 dark:shadow-slate-900/50 p-6">
      <div className="flex items-start justify-between gap-6">
        <div>
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Momentum</h3>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Private behavioral signals, last {summary?.windowDays ?? 30} days
          </p>
        </div>
        <div className="rounded-xl bg-gradient-to-br from-slate-900 to-slate-700 px-3 py-2 text-white shadow-md dark:from-slate-700 dark:to-slate-600">
          <span className="text-xs uppercase tracking-wide text-slate-200">Signals</span>
          <div className="text-2xl font-semibold">{summary?.totalSignals ?? 0}</div>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200/60 dark:border-slate-700/50 bg-slate-50/80 dark:bg-slate-900/40 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Top signals
          </p>
          {loading ? (
            <div className="mt-3 space-y-2 text-sm text-slate-400">Loading momentum…</div>
          ) : topSignals.length > 0 ? (
            <div className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-300">
              {topSignals.map(([type, count]) => (
                <div key={type} className="flex items-center justify-between">
                  <span>{formatSignalLabel(type)}</span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">{count}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
              No signals captured yet.
            </p>
          )}
        </div>

        <div className="rounded-xl border border-slate-200/60 dark:border-slate-700/50 bg-slate-50/80 dark:bg-slate-900/40 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Badges
          </p>
          {loading ? (
            <div className="mt-3 text-sm text-slate-400">Loading badges…</div>
          ) : summary?.badges?.length ? (
            <div className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-300">
              {summary.badges.slice(0, 2).map((badge) => (
                <div key={badge.badgeKey} className="flex items-center justify-between">
                  <span>{badge.badgeName}</span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {formatDate(badge.earnedAt)}
                  </span>
                </div>
              ))}
              {summary.badges.length > 2 && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  +{summary.badges.length - 2} more
                </p>
              )}
            </div>
          ) : (
            <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">Badges appear quietly over time.</p>
          )}
        </div>
      </div>
    </div>
  );
};

export default MomentumPanel;
