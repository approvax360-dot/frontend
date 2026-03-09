import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';

interface SignalCompositionProps {
  composition: Record<string, number>;
}

const SIGNAL_LABELS: Record<string, string> = {
  task_created: 'Tasks Created',
  task_completed: 'Tasks Completed',
  clear_creation: 'Clear Creation',
  comment_added: 'Comments',
  fast_ack: 'Fast Ack',
  task_forwarded: 'Forwarded',
  task_resubmitted: 'Resubmitted',
  due_date_requested: 'Due Date Requested',
  due_date_approved: 'Due Date Approved',
};

const PALETTE = [
  '#0ea5e9', // sky
  '#475569', // slate
  '#64748b', // slate-lighter
  '#0284c7', // sky-darker
  '#94a3b8', // slate-light
  '#334155', // slate-dark
  '#7dd3fc', // sky-light
  '#1e293b', // slate-deepdark
  '#38bdf8', // sky-med
];

const SignalCompositionChart = ({ composition }: SignalCompositionProps) => {
  const entries = Object.entries(composition)
    .map(([type, count]) => ({
      name: SIGNAL_LABELS[type] || type.replace(/_/g, ' '),
      value: Math.round(count),
      type,
    }))
    .sort((a, b) => b.value - a.value);

  const total = entries.reduce((s, e) => s + e.value, 0);

  if (total === 0) {
    return (
      <div className="rounded-2xl border border-slate-200/60 dark:border-slate-700/50 bg-white/80 dark:bg-slate-800/40 backdrop-blur-sm p-6 shadow-sm">
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Signal Composition
        </h3>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          No signals recorded in the last 30 days.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200/60 dark:border-slate-700/50 bg-white/80 dark:bg-slate-800/40 backdrop-blur-sm p-6 shadow-sm">
      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
        Signal Composition
      </h3>
      <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">
        What your activity looks like, last 30 days
      </p>
      <div className="mt-4 flex items-center gap-6">
        <div className="h-44 w-44 flex-shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={entries}
                cx="50%"
                cy="50%"
                innerRadius={45}
                outerRadius={72}
                paddingAngle={2}
                dataKey="value"
                isAnimationActive={false}
              >
                {entries.map((_, idx) => (
                  <Cell key={idx} fill={PALETTE[idx % PALETTE.length]} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  backgroundColor: 'rgba(15, 23, 42, 0.95)',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  fontSize: 12,
                }}
                formatter={(value: number) => [value, 'signals']}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="flex-1 space-y-1.5">
          {entries.slice(0, 5).map((entry, idx) => (
            <div key={entry.type} className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-2">
                <div
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: PALETTE[idx % PALETTE.length] }}
                />
                <span className="text-slate-600 dark:text-slate-400">{entry.name}</span>
              </div>
              <span className="font-medium text-slate-900 dark:text-slate-200">
                {Math.round((entry.value / total) * 100)}%
              </span>
            </div>
          ))}
          {entries.length > 5 && (
            <div className="text-xs text-slate-400 dark:text-slate-500">
              +{entries.length - 5} more types
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SignalCompositionChart;
