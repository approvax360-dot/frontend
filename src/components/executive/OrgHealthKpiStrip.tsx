import { LineChart, Line, ResponsiveContainer } from 'recharts';

interface MetricData {
  value: number;
  unit?: string;
  trend: number[];
  change: number;
  label: string;
}

interface OrgHealthKpiStripProps {
  data: {
    omi: MetricData & { label: string };
    completionRatio: MetricData;
    avgApprovalTime: MetricData;
    netBacklogDelta: MetricData;
    loopIntegrity: MetricData;
    dataAsOf?: string;
    periodDays?: number;
  } | null;
  loading?: boolean;
}

const formatValue = (v: number, unit?: string) => {
  if (unit === '%') return `${v}%`;
  if (unit === 'h') return `${v}h`;
  return String(v);
};

const TrendArrow = ({ change, invert }: { change: number; invert?: boolean }) => {
  const dir = change > 0 ? (invert ? 'down' : 'up') : change < 0 ? (invert ? 'up' : 'down') : 'flat';
  const color =
    dir === 'flat'
      ? 'text-slate-400'
      : dir === 'up' && !invert
      ? 'text-emerald-600 dark:text-emerald-400'
      : dir === 'down' && invert
      ? 'text-emerald-600 dark:text-emerald-400'
      : 'text-amber-600 dark:text-amber-400';
  if (dir === 'flat') return <span className={`text-xs ${color}`}>—</span>;
  return (
    <span className={`text-xs font-medium ${color}`}>
      {dir === 'up' ? '↑' : '↓'} {Math.abs(change)}
      {change !== Math.floor(change) ? '' : ''}
    </span>
  );
};

const Sparkline = ({ data, color = '#64748b' }: { data: number[]; color?: string }) => {
  const clean = data.map((v) => (v != null && !Number.isNaN(v) ? v : 0));
  if (clean.length === 0) return null;
  const chartData = clean.map((v, i) => ({ i, v }));
  return (
    <div className="h-10 w-full min-w-[80px]">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chartData} margin={{ top: 2, right: 2, bottom: 2, left: 2 }}>
          <Line
            type="monotone"
            dataKey="v"
            stroke={color}
            strokeWidth={1.2}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};

const MetricBlock = ({
  label,
  value,
  unit,
  trend,
  change,
  invert = false,
}: {
  label: string;
  value: number;
  unit?: string;
  trend: number[];
  change: number;
  invert?: boolean;
}) => (
  <div className="rounded-xl border border-slate-200/80 dark:border-slate-700/50 bg-white/60 dark:bg-slate-800/40 p-4 backdrop-blur-sm">
    <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</p>
    <div className="mt-1 flex items-end justify-between gap-2">
      <p className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
        {formatValue(value, unit)}
      </p>
      <TrendArrow change={change} invert={invert} />
    </div>
    <div className="mt-2">
      <Sparkline data={trend} color="#64748b" />
    </div>
    <p className="mt-1 text-[10px] text-slate-400 dark:text-slate-500">30-day trend</p>
  </div>
);

const OrgHealthKpiStrip = ({ data, loading }: OrgHealthKpiStripProps) => {
  if (loading || !data) {
    return (
      <div className="rounded-2xl border border-slate-200/60 dark:border-slate-700/50 bg-slate-50/80 dark:bg-slate-800/40 p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl bg-slate-200/60 dark:bg-slate-700/40" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200/60 dark:border-slate-700/50 bg-gradient-to-br from-slate-50/90 to-white/80 dark:from-slate-900/60 dark:to-slate-800/40 backdrop-blur-xl p-6 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          Momentum Field — Execution Health
        </h2>
        {data.dataAsOf && (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Data as of {new Date(data.dataAsOf).toLocaleString()}
          </p>
        )}
      </div>

      {/* OMI Headline */}
      <div className="mb-6 flex items-center justify-between rounded-xl border border-slate-200/80 dark:border-slate-700/50 bg-slate-900/5 dark:bg-slate-800/50 px-6 py-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {data.omi.label}
          </p>
          <p className="mt-1 text-4xl font-bold text-slate-900 dark:text-slate-100">
            {data.omi.value}
            <span className="ml-1 text-xl font-normal text-slate-500 dark:text-slate-400">/ 100</span>
          </p>
        </div>
        <div className="flex items-center gap-4">
          <TrendArrow change={data.omi.change} invert={false} />
          <div className="h-12 w-32">
            <Sparkline data={data.omi.trend.map((v) => (v != null ? v : 0))} color="#475569" />
          </div>
        </div>
      </div>

      {/* Four KPI Blocks */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricBlock
          label={data.completionRatio.label}
          value={data.completionRatio.value}
          unit={data.completionRatio.unit}
          trend={data.completionRatio.trend}
          change={data.completionRatio.change}
          invert={false}
        />
        <MetricBlock
          label={data.avgApprovalTime.label}
          value={data.avgApprovalTime.value}
          unit={data.avgApprovalTime.unit}
          trend={data.avgApprovalTime.trend}
          change={data.avgApprovalTime.change}
          invert={true}
        />
        <MetricBlock
          label={data.netBacklogDelta.label}
          value={data.netBacklogDelta.value}
          unit={data.netBacklogDelta.unit}
          trend={data.netBacklogDelta.trend}
          change={data.netBacklogDelta.change}
          invert={true}
        />
        <MetricBlock
          label={data.loopIntegrity.label}
          value={data.loopIntegrity.value}
          unit={data.loopIntegrity.unit}
          trend={data.loopIntegrity.trend}
          change={data.loopIntegrity.change}
          invert={false}
        />
      </div>
    </div>
  );
};

export default OrgHealthKpiStrip;
