interface ConsistencyProps {
  activeDays: number;
  totalDays: number;
  activityMap: Array<{ date: string; active: boolean }>;
}

const ConsistencyIndicator = ({ activeDays, totalDays, activityMap }: ConsistencyProps) => {
  const pct = totalDays > 0 ? Math.round((activeDays / totalDays) * 100) : 0;

  return (
    <div className="rounded-2xl border border-slate-200/60 dark:border-slate-700/50 bg-white/80 dark:bg-slate-800/40 backdrop-blur-sm p-6 shadow-sm">
      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
        Consistency
      </h3>
      <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">
        Days with activity in the last {totalDays} days
      </p>

      <div className="mt-4 flex items-end gap-6">
        <div>
          <div className="text-3xl font-semibold text-slate-900 dark:text-slate-100">
            {activeDays}
            <span className="text-lg font-normal text-slate-400 dark:text-slate-500">
              /{totalDays}
            </span>
          </div>
          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {pct}% active days
          </div>
        </div>

        <div className="flex flex-1 flex-wrap gap-[3px] justify-end">
          {activityMap.map((day) => (
            <div
              key={day.date}
              title={day.date}
              className={`h-3 w-3 rounded-[3px] transition-colors ${
                day.active
                  ? 'bg-slate-500/70 dark:bg-slate-400/50'
                  : 'bg-slate-100 dark:bg-slate-700/30'
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export default ConsistencyIndicator;
