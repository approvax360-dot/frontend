interface ReflectionData {
  weekLoopsClosed: number;
  completionDeltaPct: number;
  cadenceDirection: 'improving' | 'stable' | 'slowing';
  backlogDirection: 'clearing' | 'stable' | 'accumulating';
  incomingLoad: { thisWeek: number; weeklyAvg: number };
}

const cadenceText = {
  improving: 'Your response cadence improved this week.',
  stable: 'Your response cadence held steady.',
  slowing: 'Your response cadence slowed slightly this week.',
};

const backlogText = {
  clearing: 'Your backlog is clearing.',
  stable: 'Your backlog is stable.',
  accumulating: 'Your backlog grew slightly — incoming load may be higher than usual.',
};

const ReflectionCard = ({ data }: { data: ReflectionData | null }) => {
  if (!data) return null;

  const deltaPhrase = data.completionDeltaPct > 0
    ? `${data.completionDeltaPct}% higher than your usual rhythm`
    : data.completionDeltaPct < 0
    ? `${Math.abs(data.completionDeltaPct)}% below your usual rhythm`
    : 'in line with your usual rhythm';

  const loadContext =
    data.incomingLoad.thisWeek > data.incomingLoad.weeklyAvg * 1.3
      ? `You received ${data.incomingLoad.thisWeek} new assignments this week — above your usual ${data.incomingLoad.weeklyAvg}.`
      : null;

  return (
    <div className="rounded-2xl border border-slate-200/60 dark:border-slate-700/50 bg-white/80 dark:bg-slate-800/40 backdrop-blur-sm p-6 shadow-sm">
      <div className="mb-1 text-xs font-medium uppercase tracking-wider text-slate-400 dark:text-slate-500">
        This Week's Reflection
      </div>
      <div className="mt-3 space-y-2 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
        <p>
          You closed <span className="font-semibold text-slate-900 dark:text-slate-100">{data.weekLoopsClosed}</span> loop{data.weekLoopsClosed !== 1 ? 's' : ''} this week.{' '}
          That's {deltaPhrase}.
        </p>
        <p>{cadenceText[data.cadenceDirection]}</p>
        <p>{backlogText[data.backlogDirection]}</p>
        {loadContext && (
          <p className="text-slate-500 dark:text-slate-400 text-sm">{loadContext}</p>
        )}
      </div>
    </div>
  );
};

export default ReflectionCard;
