import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
} from 'recharts';

interface DecisionVelocityData {
  scope: string;
  period: number;
  dates: string[];
  approvalTurnaroundTrend: number[];
  approvalDepthDistribution: Array<{ label: string; count: number }>;
  dataAsOf?: string;
}

interface DecisionVelocityPanelProps {
  data: DecisionVelocityData | null;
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

const DecisionVelocityPanel = ({ data, loading }: DecisionVelocityPanelProps) => {
  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200/60 dark:border-slate-700/50 bg-white/60 dark:bg-slate-800/40 p-6">
        <div className="h-64 animate-pulse rounded-lg bg-slate-200/60 dark:bg-slate-700/40" />
        <div className="mt-6 h-40 animate-pulse rounded-lg bg-slate-200/60 dark:bg-slate-700/40" />
      </div>
    );
  }

  if (!data) return null;

  const chartData = data.dates.map((d, i) => ({
    date: formatDate(d),
    fullDate: d,
    hours: Math.round((data.approvalTurnaroundTrend[i] ?? 0) * 10) / 10,
  }));

  return (
    <div className="rounded-2xl border border-slate-200/60 dark:border-slate-700/50 bg-white/80 dark:bg-slate-800/40 backdrop-blur-sm p-6 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
        Decision Velocity
      </h2>
      <p className="mt-1 mb-4 text-sm text-slate-500 dark:text-slate-400">
        Approval turnaround and process complexity
      </p>

      <div className="mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
        Approval turnaround (7-day rolling avg, hours)
      </div>
      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.3} />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 11, fill: '#94a3b8' }}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 11, fill: '#94a3b8' }}
              tickLine={false}
              tickFormatter={(v) => `${v}h`}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: 'rgba(15, 23, 42, 0.95)',
                border: '1px solid #334155',
                borderRadius: '8px',
              }}
              formatter={(value: number) => [`${value}h`, 'Turnaround']}
              labelFormatter={(_, payload) => payload?.[0]?.payload?.fullDate}
            />
            <Line
              type="monotone"
              dataKey="hours"
              stroke="#0ea5e9"
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-8">
        <div className="mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
          Approval depth distribution
        </div>
        <div className="h-40 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data.approvalDepthDistribution}
              layout="vertical"
              margin={{ top: 5, right: 20, left: 80, bottom: 5 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#334155"
                opacity={0.3}
                horizontal={false}
              />
              <XAxis type="number" tick={{ fontSize: 11, fill: '#94a3b8' }} tickLine={false} />
              <YAxis
                type="category"
                dataKey="label"
                width={75}
                tick={{ fontSize: 11, fill: '#94a3b8' }}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'rgba(15, 23, 42, 0.95)',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                }}
              />
              <Bar dataKey="count" fill="#475569" radius={[0, 4, 4, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default DecisionVelocityPanel;
