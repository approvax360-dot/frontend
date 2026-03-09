import { useState } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
} from 'recharts';

interface ExecutionFlowData {
  scope: string;
  period: number;
  dates: string[];
  dailyCreation: number[];
  dailyCompletion: number[];
  completionRatioOverlay: number[];
  weeklyBacklog: Array<{ weekLabel: string; delta: number }>;
  dataAsOf?: string;
}

interface ExecutionFlowPanelProps {
  data: ExecutionFlowData | null;
  loading?: boolean;
}

const formatDate = (d: string) => {
  try {
    const date = new Date(d);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  } catch {
    return d;
  }
};

const ExecutionFlowPanel = ({ data, loading }: ExecutionFlowPanelProps) => {
  const [showCompletionRatio, setShowCompletionRatio] = useState(false);

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200/60 dark:border-slate-700/50 bg-white/60 dark:bg-slate-800/40 p-6">
        <div className="h-64 animate-pulse rounded-lg bg-slate-200/60 dark:bg-slate-700/40" />
        <div className="mt-4 h-40 animate-pulse rounded-lg bg-slate-200/60 dark:bg-slate-700/40" />
      </div>
    );
  }

  if (!data) return null;

  const chartData = data.dates.map((d, i) => ({
    date: formatDate(d),
    fullDate: d,
    creation: data.dailyCreation[i] ?? 0,
    completion: data.dailyCompletion[i] ?? 0,
    ratio: data.completionRatioOverlay[i] ?? 0,
  }));

  return (
    <div className="rounded-2xl border border-slate-200/60 dark:border-slate-700/50 bg-white/80 dark:bg-slate-800/40 backdrop-blur-sm p-6 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          Execution Flow
        </h2>
        <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
          <input
            type="checkbox"
            checked={showCompletionRatio}
            onChange={(e) => setShowCompletionRatio(e.target.checked)}
            className="rounded border-slate-300 text-slate-700 focus:ring-slate-500"
          />
          Completion ratio overlay
        </label>
      </div>

      <p className="mb-4 text-sm text-slate-500 dark:text-slate-400">
        Task creation vs completion — detect backlog formation
      </p>

      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.3} />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 11, fill: '#94a3b8' }}
              tickLine={false}
            />
            <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} tickLine={false} />
            {showCompletionRatio && (
              <YAxis yAxisId={1} orientation="right" tick={{ fontSize: 11, fill: '#94a3b8' }} tickLine={false} />
            )}
            <Tooltip
              contentStyle={{
                backgroundColor: 'rgba(15, 23, 42, 0.95)',
                border: '1px solid #334155',
                borderRadius: '8px',
              }}
              labelStyle={{ color: '#94a3b8' }}
              formatter={(value: number, name: string) => [value, name]}
              labelFormatter={(_, payload) => payload?.[0]?.payload?.fullDate}
            />
            <Legend
              wrapperStyle={{ fontSize: 12 }}
              formatter={(value) =>
                value === 'creation'
                  ? 'Created'
                  : value === 'completion'
                  ? 'Completed'
                  : 'Completion %'
              }
            />
            <Line
              type="monotone"
              dataKey="creation"
              stroke="#475569"
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
              name="creation"
            />
            <Line
              type="monotone"
              dataKey="completion"
              stroke="#0ea5e9"
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
              name="completion"
            />
            {showCompletionRatio && (
              <Line
                type="monotone"
                dataKey="ratio"
                stroke="#f59e0b"
                strokeWidth={1.5}
                strokeDasharray="4 4"
                dot={false}
                isAnimationActive={false}
                name="ratio"
                yAxisId={1}
              />
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-8">
        <p className="mb-3 text-sm font-medium text-slate-700 dark:text-slate-300">
          Net open tasks change (weekly)
        </p>
        <div className="h-48 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data.weeklyBacklog}
              layout="vertical"
              margin={{ top: 5, right: 20, left: 60, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.3} horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 11, fill: '#94a3b8' }} tickLine={false} />
              <YAxis
                type="category"
                dataKey="weekLabel"
                width={55}
                tick={{ fontSize: 10, fill: '#94a3b8' }}
                tickLine={false}
                tickFormatter={(v) => {
                  const parts = v.split(' – ');
                  if (parts.length === 2) return parts[0];
                  return v;
                }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'rgba(15, 23, 42, 0.95)',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                }}
              />
              <Bar dataKey="delta" radius={[0, 4, 4, 0]} isAnimationActive={false}>
                {data.weeklyBacklog.map((entry, index) => {
                  const color =
                    entry.delta < 0
                      ? '#22c55e'
                      : entry.delta === 0
                      ? '#64748b'
                      : '#f59e0b';
                  return <Cell key={`cell-${index}`} fill={color} />;
                })}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
          Green = reducing • Grey = stable • Amber = increasing
        </p>
      </div>
    </div>
  );
};

export default ExecutionFlowPanel;
