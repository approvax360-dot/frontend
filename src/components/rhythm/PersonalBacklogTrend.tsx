import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

interface BacklogTrendProps {
  dates: string[];
  backlog: (number | null)[];
}

const fmt = (d: string) => {
  try {
    return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  } catch {
    return d;
  }
};

const PersonalBacklogTrend = ({ dates, backlog }: BacklogTrendProps) => {
  const data = dates.map((d, i) => ({
    date: fmt(d),
    fullDate: d,
    open: backlog[i] ?? null,
  }));

  const latest = data.filter(d => d.open !== null);
  const current = latest.length > 0 ? latest[latest.length - 1].open : 0;

  return (
    <div className="rounded-2xl border border-slate-200/60 dark:border-slate-700/50 bg-white/80 dark:bg-slate-800/40 backdrop-blur-sm p-6 shadow-sm">
      <div className="flex items-start justify-between">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Backlog
          </h3>
          <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">
            Your open tasks over time
          </p>
        </div>
        <div className="text-right">
          <div className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
            {current ?? 0}
          </div>
          <div className="text-xs text-slate-400 dark:text-slate-500">open now</div>
        </div>
      </div>
      <div className="mt-4 h-40 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
            <defs>
              <linearGradient id="backlogGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#475569" stopOpacity={0.2} />
                <stop offset="95%" stopColor="#475569" stopOpacity={0} />
              </linearGradient>
            </defs>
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
              formatter={(value: number) => [value, 'Open tasks']}
              labelFormatter={(_, payload) => payload?.[0]?.payload?.fullDate}
            />
            <Area
              type="monotone"
              dataKey="open"
              stroke="#475569"
              strokeWidth={2}
              fill="url(#backlogGrad)"
              dot={false}
              connectNulls
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default PersonalBacklogTrend;
