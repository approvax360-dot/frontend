import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Area,
  ComposedChart,
} from 'recharts';

interface VelocityProps {
  dates: string[];
  daily: number[];
  rolling7d: number[];
}

const fmt = (d: string) => {
  try {
    return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  } catch {
    return d;
  }
};

const PersonalVelocityChart = ({ dates, daily, rolling7d }: VelocityProps) => {
  const data = dates.map((d, i) => ({
    date: fmt(d),
    fullDate: d,
    completed: daily[i] ?? 0,
    rolling: rolling7d[i] ?? 0,
  }));

  return (
    <div className="rounded-2xl border border-slate-200/60 dark:border-slate-700/50 bg-white/80 dark:bg-slate-800/40 backdrop-blur-sm p-6 shadow-sm">
      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
        Personal Velocity
      </h3>
      <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">
        Tasks completed per day with 7-day rolling average
      </p>
      <div className="mt-4 h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 10, fill: '#94a3b8' }}
              tickLine={false}
              interval="preserveStartEnd"
            />
            <YAxis
              tick={{ fontSize: 10, fill: '#94a3b8' }}
              tickLine={false}
              allowDecimals={false}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: 'rgba(15, 23, 42, 0.95)',
                border: '1px solid #334155',
                borderRadius: '8px',
                fontSize: 12,
              }}
              formatter={(value: number, name: string) => [
                value,
                name === 'completed' ? 'Completed' : '7d avg',
              ]}
              labelFormatter={(_, payload) => payload?.[0]?.payload?.fullDate}
            />
            <Area
              type="monotone"
              dataKey="completed"
              fill="#475569"
              fillOpacity={0.15}
              stroke="#64748b"
              strokeWidth={1}
              strokeDasharray="4 2"
              dot={false}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="rolling"
              stroke="#0ea5e9"
              strokeWidth={2.5}
              dot={false}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default PersonalVelocityChart;
