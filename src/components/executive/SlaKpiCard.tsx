interface SlaKpiCardProps {
  title: string;
  value: number;
  subText: string;
  color: 'red' | 'amber' | 'green' | 'indigo';
  onClick?: () => void;
  slaDays?: number;
  severity?: 'critical' | 'high' | 'medium';
  breakdown?: {
    lessThan1Day: number;
    oneToThreeDays: number;
    moreThan3Days: number;
  };
}

const colorClasses = {
  red: {
    bg: 'bg-red-50 dark:bg-red-900/20',
    border: 'border-red-200 dark:border-red-800/50',
    text: 'text-red-600 dark:text-red-400',
    iconBg: 'bg-gradient-to-br from-red-500 to-red-600 dark:from-red-600 dark:to-red-700',
  },
  amber: {
    bg: 'bg-amber-50 dark:bg-amber-900/20',
    border: 'border-amber-200 dark:border-amber-800/50',
    text: 'text-amber-600 dark:text-amber-400',
    iconBg: 'bg-gradient-to-br from-amber-500 to-amber-600 dark:from-amber-600 dark:to-amber-700',
  },
  green: {
    bg: 'bg-emerald-50 dark:bg-emerald-900/20',
    border: 'border-emerald-200 dark:border-emerald-800/50',
    text: 'text-emerald-600 dark:text-emerald-400',
    iconBg: 'bg-gradient-to-br from-emerald-500 to-emerald-600 dark:from-emerald-600 dark:to-emerald-700',
  },
  indigo: {
    bg: 'bg-indigo-50 dark:bg-indigo-900/20',
    border: 'border-indigo-200 dark:border-indigo-800/50',
    text: 'text-indigo-600 dark:text-indigo-400',
    iconBg: 'bg-gradient-to-br from-indigo-500 to-indigo-600 dark:from-indigo-600 dark:to-indigo-700',
  },
};

const SlaKpiCard = ({
  title,
  value,
  subText,
  color,
  onClick,
  slaDays,
  severity,
  breakdown,
}: SlaKpiCardProps) => {
  const colors = colorClasses[color];
  const isClickable = onClick !== undefined;

  return (
    <div
      className={`group relative overflow-hidden rounded-2xl border ${colors.border} bg-white/80 dark:bg-slate-800/40 backdrop-blur-xl p-6 shadow-sm dark:shadow-slate-900/50 transition-all duration-300 ${
        isClickable
          ? 'hover:shadow-xl hover:-translate-y-1 cursor-pointer'
          : ''
      }`}
      onClick={onClick}
    >
      {/* Glassmorphism gradient overlay on hover */}
      {isClickable && (
        <div className="absolute inset-0 bg-gradient-to-br from-indigo-50/0 to-indigo-50/0 dark:from-indigo-900/0 dark:to-indigo-900/0 group-hover:from-indigo-50/50 dark:group-hover:from-indigo-900/30 group-hover:to-transparent transition-all duration-300" />
      )}

      <div className="relative">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{title}</p>
            <p className={`mt-2 text-4xl font-bold ${colors.text}`}>{value}</p>
            <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">{subText}</p>
            {slaDays && (
              <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">SLA: {slaDays} days</p>
            )}
            {breakdown && (
              <div className="mt-2 space-y-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  &lt; 1d: {breakdown.lessThan1Day} • 1-3d: {breakdown.oneToThreeDays} • 3+d:{' '}
                  {breakdown.moreThan3Days}
                </p>
              </div>
            )}
          </div>
          <div className={`rounded-xl ${colors.iconBg} p-3 shadow-lg`}>
            <svg
              className="h-6 w-6 text-white"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          </div>
        </div>

        {/* Status indicator */}
        {value === 0 && (
          <div className="mt-4 flex items-center gap-2 rounded-lg bg-emerald-50 dark:bg-emerald-900/30 px-3 py-2">
            <svg
              className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 13l4 4L19 7"
              />
            </svg>
            <span className="text-sm font-medium text-emerald-700 dark:text-emerald-300">Under Control</span>
          </div>
        )}

        {severity && value > 0 && (
          <div
            className={`mt-4 flex items-center gap-2 rounded-lg px-3 py-2 ${
              severity === 'critical'
                ? 'bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-300'
                : severity === 'high'
                ? 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300'
                : 'bg-slate-50 dark:bg-slate-800/50 text-slate-700 dark:text-slate-300'
            }`}
          >
            <span className="text-sm font-medium">
              {severity === 'critical' ? '🔴 Critical' : severity === 'high' ? '🟠 High' : '🟡 Medium'}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

export default SlaKpiCard;

