import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

interface CadenceProps {
  dates: string[];
  rolling7d: number[];
}

const fmt = (d: string) => {
  try {
    return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  } catch {
    return d;
  }
};

const ResponseCadenceChart = ({ dates, rolling7d }: CadenceProps) => {
  const data = dates.map((d, i) => ({
    date: fmt(d),
    fullDate: d,
    hours: rolling7d[i] ?? 0,
  }));

  return (
    <div className="rounded-2xl border border-slate-200/60 dark:border-slate-700/50 bg-white/80 dark:bg-slate-800/40 backdrop-blur-sm p-6 shadow-sm">
      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
        Response Cadence
      </h3>
      <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">
        Average response time, 7-day rolling average (lower is faster)
      </p>
      <div className="mt-4 h-48 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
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
              tickFormatter={(v) => `${v}h`}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: 'rgba(15, 23, 42, 0.95)',
                border: '1px solid #334155',
                borderRadius: '8px',
                fontSize: 12,
              }}
              formatter={(value: number) => [`${value}h`, 'Response time']}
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
    </div>
  );
};

export default ResponseCadenceChart;
