import { detailPage } from '../detail/styles';
import SectionLabel from '../detail/SectionLabel';

export type MomentumSummary = {
  windowDays: number;
  totalSignals: number;
  signalsByType: Record<string, number>;
  badges: Array<{
    badgeKey: string;
    badgeName: string;
    earnedAt: string;
  }>;
  private?: true;
  scoringActive?: boolean;
  enabled?: boolean;
  engineVersion?: 'legacy' | 'v2';
  scores?: {
    today: number;
    week: number;
    window: number;
  };
  categories?: {
    delivery: number;
    timeliness: number;
    collaboration: number;
    decisions: number;
  };
  trend?: {
    dates: string[];
    scores: number[];
  };
  teamInsights?: null | {
    enabled: true;
    orgAvgWeek: number;
    memberCount: number;
  };
  recentSignals?: Array<{
    id: string;
    signalType: string;
    weight?: number;
    createdAt: string;
  }>;
};

const CATEGORY_LABELS: Array<{
  key: keyof NonNullable<MomentumSummary['categories']>;
  label: string;
}> = [
  { key: 'delivery', label: 'Delivery' },
  { key: 'timeliness', label: 'Timeliness' },
  { key: 'collaboration', label: 'Collaboration' },
  { key: 'decisions', label: 'Decisions' },
];

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });

const formatScore = (n: number | undefined) => {
  const v = n ?? 0;
  return v > 0 ? `+${v}` : String(v);
};

function MiniTrend({ dates, scores }: { dates: string[]; scores: number[] }) {
  if (!scores.length) {
    return <p className="text-sm text-slate-500">No trend data yet.</p>;
  }
  const max = Math.max(...scores.map(Math.abs), 1);
  const width = 280;
  const height = 56;
  const step = scores.length > 1 ? width / (scores.length - 1) : width;
  const points = scores
    .map((s, i) => {
      const x = i * step;
      const y = height / 2 - (s / max) * (height / 2 - 4);
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} className="h-14 w-full text-indigo-600">
        <polyline
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
          points={points}
        />
      </svg>
      <div className="mt-1 flex justify-between text-[10px] uppercase tracking-wider text-slate-400">
        <span>{dates[0] ? formatDate(dates[0]) : ''}</span>
        <span>{dates[dates.length - 1] ? formatDate(dates[dates.length - 1]) : ''}</span>
      </div>
    </div>
  );
}

const MomentumPanel = ({
  summary,
  loading,
}: {
  summary: MomentumSummary | null;
  loading?: boolean;
}) => {
  const scores = summary?.scores ?? { today: 0, week: 0, window: 0 };
  const categories = summary?.categories ?? {
    delivery: 0,
    timeliness: 0,
    collaboration: 0,
    decisions: 0,
  };
  const inactive = summary && summary.scoringActive === false;

  return (
    <section className="border border-slate-200/70 bg-white dark:border-slate-700/50 dark:bg-slate-800/40">
      <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-700/60">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Momentum OS™
            </h3>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              Private execution score — quality of outcomes, not busywork
            </p>
          </div>
          <span className="rounded-md bg-slate-100 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:bg-slate-700/60 dark:text-slate-300">
            Private to you
          </span>
        </div>
        {inactive && (
          <p className="mt-3 text-xs text-amber-700 dark:text-amber-300">
            Scoring engine is not active for your organization yet. Historical signals may still
            appear. Ask an admin to enable Momentum v2 when ready.
          </p>
        )}
      </div>

      <div className="px-5 py-5">
        {loading ? (
          <p className="text-sm text-slate-400">Loading momentum…</p>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <p className={detailPage.fieldLabel}>Today</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {formatScore(scores.today)}
                </p>
              </div>
              <div>
                <p className={detailPage.fieldLabel}>This week</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {formatScore(scores.week)}
                </p>
              </div>
              <div>
                <p className={detailPage.fieldLabel}>{summary?.windowDays ?? 30}d</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {formatScore(scores.window)}
                </p>
              </div>
            </div>

            <div className="mt-6 border-t border-slate-100 pt-5 dark:border-slate-700/60">
              <SectionLabel>Category breakdown</SectionLabel>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {CATEGORY_LABELS.map((c) => (
                  <div key={c.key}>
                    <p className="text-[11px] uppercase tracking-wider text-slate-400">{c.label}</p>
                    <p className="mt-1 text-lg font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                      {formatScore(categories[c.key])}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 border-t border-slate-100 pt-5 dark:border-slate-700/60">
              <SectionLabel>Personal trend</SectionLabel>
              <MiniTrend
                dates={summary?.trend?.dates ?? []}
                scores={summary?.trend?.scores ?? []}
              />
            </div>

            <div className="mt-6 grid gap-6 border-t border-slate-100 pt-5 dark:border-slate-700/60 md:grid-cols-2">
              <div>
                <SectionLabel>Badges</SectionLabel>
                {summary?.badges?.length ? (
                  <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
                    {summary.badges.slice(0, 4).map((badge) => (
                      <li key={badge.badgeKey} className="flex items-center justify-between gap-3">
                        <span className="font-medium text-slate-800 dark:text-slate-100">
                          {badge.badgeName}
                        </span>
                        <span className="text-xs text-slate-400">{formatDate(badge.earnedAt)}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-slate-500">
                    Outcome badges appear as reliable delivery patterns form.
                  </p>
                )}
              </div>

              <div>
                <SectionLabel>Org insight</SectionLabel>
                {summary?.teamInsights?.enabled ? (
                  <div className="text-sm text-slate-600 dark:text-slate-300">
                    <p>
                      Org week average:{' '}
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {formatScore(summary.teamInsights.orgAvgWeek)}
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Across {summary.teamInsights.memberCount} active members · aggregate only
                    </p>
                  </div>
                ) : (
                  <p className="text-sm text-slate-500">
                    Team visibility is off. Your score stays private unless an administrator enables
                    org aggregates.
                  </p>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
};

export default MomentumPanel;
