import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

interface MomentumTrendProps {
  dates: string[];
  scores: number[];
}

const fmt = (d: string) => {
  try {
    return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  } catch {
    return d;
  }
};

const MomentumTrendLine = ({ dates, scores }: MomentumTrendProps) => {
  const data = dates.map((d, i) => ({
    date: fmt(d),
    fullDate: d,
    score: scores[i] ?? 0,
  }));

  const current = scores[scores.length - 1] ?? 0;
  const weekAgo = scores.length >= 7 ? scores[scores.length - 7] ?? 0 : 0;
  const direction = current > weekAgo ? 'rising' : current < weekAgo ? 'easing' : 'steady';

  return (
    <div className="rounded-2xl border border-slate-200/60 dark:border-slate-700/50 bg-white/80 dark:bg-slate-800/40 backdrop-blur-sm p-6 shadow-sm">
      <div className="flex items-start justify-between">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Momentum Trend
          </h3>
          <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">
            Daily momentum score, private to you
          </p>
        </div>
        <div className="text-right">
          <div className="text-xs text-slate-400 dark:text-slate-500">Direction</div>
          <div className="text-sm font-medium text-slate-700 dark:text-slate-300">
            {direction === 'rising' && '↗ gradually rising'}
            {direction === 'easing' && '↘ easing'}
            {direction === 'steady' && '→ steady'}
          </div>
        </div>
      </div>
      <div className="mt-4 h-44 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
            <defs>
              <linearGradient id="momentumGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.2} />
                <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0} />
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
              formatter={(value: number) => [value, 'Momentum']}
              labelFormatter={(_, payload) => payload?.[0]?.payload?.fullDate}
            />
            <Area
              type="monotone"
              dataKey="score"
              stroke="#0ea5e9"
              strokeWidth={2}
              fill="url(#momentumGrad)"
              dot={false}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default MomentumTrendLine;
