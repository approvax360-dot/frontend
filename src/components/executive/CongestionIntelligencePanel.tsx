interface CongestionData {
  agingMatrix: Array<{
    departmentId: string;
    departmentName: string;
    bucket0_24h: number;
    bucket24_48h: number;
    bucket3_5d: number;
    bucket5plus: number;
  }>;
  bottleneckNodes: Array<{
    role: string;
    approverName: string;
    avgDelayHours: number;
    agingLoadPct: number;
    dependencyWeight: number;
    riskIndicator: 'Low' | 'Moderate' | 'Elevated';
  }>;
  dataAsOf?: string;
}

interface CongestionIntelligencePanelProps {
  data: CongestionData | null;
  loading?: boolean;
}

const BUCKET_LABELS = ['0–24h', '24–48h', '3–5d', '5+d'];

const getHeatColor = (value: number, maxVal: number) => {
  if (maxVal === 0) return 'bg-slate-100 dark:bg-slate-700/40';
  const pct = maxVal > 0 ? value / maxVal : 0;
  if (pct <= 0) return 'bg-slate-100 dark:bg-slate-700/40';
  if (pct <= 0.33) return 'bg-amber-200/70 dark:bg-amber-500/20';
  if (pct <= 0.66) return 'bg-amber-300/80 dark:bg-amber-600/35';
  return 'bg-amber-400/90 dark:bg-amber-700/50';
};

const getRiskStyle = (risk: 'Low' | 'Moderate' | 'Elevated') => {
  switch (risk) {
    case 'Low':
      return 'text-slate-600 dark:text-slate-400';
    case 'Moderate':
      return 'text-amber-600 dark:text-amber-500';
    case 'Elevated':
      return 'text-amber-700 dark:text-amber-400 font-medium';
    default:
      return '';
  }
};

const CongestionIntelligencePanel = ({ data, loading }: CongestionIntelligencePanelProps) => {
  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200/60 dark:border-slate-700/50 bg-white/60 dark:bg-slate-800/40 p-6">
        <div className="h-48 animate-pulse rounded-lg bg-slate-200/60 dark:bg-slate-700/40" />
        <div className="mt-6 h-40 animate-pulse rounded-lg bg-slate-200/60 dark:bg-slate-700/40" />
      </div>
    );
  }

  if (!data) return null;

  const maxVal = data.agingMatrix.reduce(
    (m, r) =>
      Math.max(m, r.bucket0_24h, r.bucket24_48h, r.bucket3_5d, r.bucket5plus),
    0
  );

  return (
    <div className="rounded-2xl border border-slate-200/60 dark:border-slate-700/50 bg-white/80 dark:bg-slate-800/40 backdrop-blur-sm p-6 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
        Congestion Intelligence
      </h2>
      <p className="mt-1 mb-4 text-sm text-slate-500 dark:text-slate-400">
        Aging matrix and approval bottlenecks
      </p>

      <div className="mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
        Aging matrix (tasks by department × age bucket)
      </div>
      <div className="overflow-x-auto rounded-lg border border-slate-200/60 dark:border-slate-700/50">
        <table className="w-full min-w-[320px] text-sm">
          <thead>
            <tr className="border-b border-slate-200/60 dark:border-slate-700/50 bg-slate-50/80 dark:bg-slate-800/60">
              <th className="px-3 py-2 text-left font-medium text-slate-600 dark:text-slate-400">
                Department
              </th>
              {BUCKET_LABELS.map((label) => (
                <th
                  key={label}
                  className="px-3 py-2 text-center font-medium text-slate-600 dark:text-slate-400"
                >
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.agingMatrix.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-3 py-8 text-center text-slate-500 dark:text-slate-400"
                >
                  No aging data
                </td>
              </tr>
            ) : (
              data.agingMatrix.map((row) => (
                <tr
                  key={row.departmentId}
                  className="border-b border-slate-100 dark:border-slate-700/40 last:border-0"
                >
                  <td className="px-3 py-2 font-medium text-slate-700 dark:text-slate-300">
                    {row.departmentName}
                  </td>
                  <td
                    className={`px-3 py-2 text-center ${getHeatColor(
                      row.bucket0_24h,
                      maxVal
                    )}`}
                  >
                    {row.bucket0_24h}
                  </td>
                  <td
                    className={`px-3 py-2 text-center ${getHeatColor(
                      row.bucket24_48h,
                      maxVal
                    )}`}
                  >
                    {row.bucket24_48h}
                  </td>
                  <td
                    className={`px-3 py-2 text-center ${getHeatColor(
                      row.bucket3_5d,
                      maxVal
                    )}`}
                  >
                    {row.bucket3_5d}
                  </td>
                  <td
                    className={`px-3 py-2 text-center ${getHeatColor(
                      row.bucket5plus,
                      maxVal
                    )}`}
                  >
                    {row.bucket5plus}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-6">
        <div className="mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
          Bottleneck nodes
        </div>
        <div className="overflow-x-auto rounded-lg border border-slate-200/60 dark:border-slate-700/50">
          <table className="w-full min-w-[360px] text-sm">
            <thead>
              <tr className="border-b border-slate-200/60 dark:border-slate-700/50 bg-slate-50/80 dark:bg-slate-800/60">
                <th className="px-3 py-2 text-left font-medium text-slate-600 dark:text-slate-400">
                  Role
                </th>
                <th className="px-3 py-2 text-left font-medium text-slate-600 dark:text-slate-400">
                  Approver
                </th>
                <th className="px-3 py-2 text-right font-medium text-slate-600 dark:text-slate-400">
                  Avg Delay
                </th>
                <th className="px-3 py-2 text-right font-medium text-slate-600 dark:text-slate-400">
                  Aging %
                </th>
                <th className="px-3 py-2 text-right font-medium text-slate-600 dark:text-slate-400">
                  Dep. Weight
                </th>
                <th className="px-3 py-2 text-center font-medium text-slate-600 dark:text-slate-400">
                  Risk
                </th>
              </tr>
            </thead>
            <tbody>
              {data.bottleneckNodes.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-3 py-6 text-center text-slate-500 dark:text-slate-400"
                  >
                    No bottlenecks detected
                  </td>
                </tr>
              ) : (
                data.bottleneckNodes.map((node, idx) => (
                  <tr
                    key={`${node.approverName}-${idx}`}
                    className="border-b border-slate-100 dark:border-slate-700/40 last:border-0"
                  >
                    <td className="px-3 py-2 text-slate-700 dark:text-slate-300">
                      {node.role}
                    </td>
                    <td className="px-3 py-2 text-slate-700 dark:text-slate-300">
                      {node.approverName}
                    </td>
                    <td className="px-3 py-2 text-right text-slate-600 dark:text-slate-400">
                      {node.avgDelayHours}h
                    </td>
                    <td className="px-3 py-2 text-right text-slate-600 dark:text-slate-400">
                      {node.agingLoadPct}%
                    </td>
                    <td className="px-3 py-2 text-right text-slate-600 dark:text-slate-400">
                      {node.dependencyWeight}
                    </td>
                    <td className={`px-3 py-2 text-center ${getRiskStyle(node.riskIndicator)}`}>
                      {node.riskIndicator}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default CongestionIntelligencePanel;
