interface LoopClosureProps {
  rate: number;
}

const LoopClosureRate = ({ rate }: LoopClosureProps) => {
  const clamp = Math.min(100, Math.max(0, rate));
  const circumference = 2 * Math.PI * 40;
  const offset = circumference - (clamp / 100) * circumference;

  return (
    <div className="rounded-2xl border border-slate-200/60 dark:border-slate-700/50 bg-white/80 dark:bg-slate-800/40 backdrop-blur-sm p-6 shadow-sm">
      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
        Loop Closure
      </h3>
      <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">
        Tasks you touched that reached resolution, last 30 days
      </p>
      <div className="mt-4 flex items-center justify-center">
        <div className="relative h-28 w-28">
          <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
            <circle
              cx="50"
              cy="50"
              r="40"
              fill="none"
              stroke="currentColor"
              strokeWidth="6"
              className="text-slate-200 dark:text-slate-700/50"
            />
            <circle
              cx="50"
              cy="50"
              r="40"
              fill="none"
              stroke="currentColor"
              strokeWidth="6"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              strokeLinecap="round"
              className="text-slate-500 dark:text-slate-400"
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
              {clamp}%
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoopClosureRate;
