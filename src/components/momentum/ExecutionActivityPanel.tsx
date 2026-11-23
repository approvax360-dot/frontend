import { useCallback, useEffect, useMemo, useState } from 'react';
import api from '../../services/api';
import { detailPage } from '../detail/styles';
import SectionLabel from '../detail/SectionLabel';

type ActivityRow = {
  key: string;
  label: string;
  count: number;
  scoredCount?: number;
  points: number;
  polarity: 'positive' | 'negative' | 'mixed' | 'neutral';
  note?: string | null;
};

type SignalTypeRow = {
  signalType: string;
  label: string;
  count: number;
  points: number;
  legacyExcluded?: boolean;
};

type ActivityEvent = {
  id: string;
  signalType: string;
  label: string;
  weight: number;
  createdAt: string;
};

type MemberRow = {
  userId: string;
  name: string;
  email: string;
  counts: {
    created: number;
    commented: number;
    completed: number;
    approved: number;
    scoredCompleted?: number;
  };
  points: {
    total: number;
    positive: number;
    negative: number;
  };
};

type ActivityReport = {
  from: string;
  to: string;
  scope: 'me' | 'org' | 'user';
  userId: string | null;
  userName: string | null;
  scoringActive?: boolean;
  engineVersion?: 'legacy' | 'v2';
  totals: {
    eventCount: number;
    scoredEventCount?: number;
    points: number;
    positivePoints: number;
    negativePoints: number;
  };
  activities: ActivityRow[];
  bySignalType: SignalTypeRow[];
  events: ActivityEvent[];
  members: MemberRow[] | null;
  footnotes?: string[];
};

function toInputDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatPoints(n: number): string {
  if (n > 0) return `+${n}`;
  return String(n);
}

function pointsClass(n: number): string {
  if (n > 0) return 'text-emerald-700 dark:text-emerald-400';
  if (n < 0) return 'text-rose-700 dark:text-rose-400';
  return 'text-slate-600 dark:text-slate-300';
}

type Props = {
  /** Default scope for this instance */
  defaultScope?: 'me' | 'org';
  /** Allow admin to switch to org view */
  allowOrgScope?: boolean;
  title?: string;
  subtitle?: string;
};

export default function ExecutionActivityPanel({
  defaultScope = 'me',
  allowOrgScope = false,
  title = 'Execution activity',
  subtitle = 'Counts and all points — positive and negative — for the selected period',
}: Props) {
  const today = useMemo(() => new Date(), []);
  const weekAgo = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 6);
    return d;
  }, []);

  const [from, setFrom] = useState(toInputDate(weekAgo));
  const [to, setTo] = useState(toInputDate(today));
  const [scope, setScope] = useState<'me' | 'org'>(defaultScope);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [report, setReport] = useState<ActivityReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params: {
        from: string;
        to: string;
        scope: 'me' | 'org' | 'user';
        userId?: string;
      } = { from, to, scope };
      if (selectedUserId && scope === 'org') {
        params.scope = 'user';
        params.userId = selectedUserId;
      }
      const res = await api.momentum.getActivity(params);
      setReport(res.data as ActivityReport);
    } catch (err: any) {
      setReport(null);
      setError(err.response?.data?.error || 'Failed to load activity');
    } finally {
      setLoading(false);
    }
  }, [from, to, scope, selectedUserId]);

  useEffect(() => {
    load();
  }, [load]);

  const applyPreset = (days: number) => {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - (days - 1));
    setFrom(toInputDate(start));
    setTo(toInputDate(end));
    setSelectedUserId(null);
  };

  const primaryActivities =
    report?.activities.filter((a) =>
      ['created', 'commented', 'completed', 'approved'].includes(a.key)
    ) ?? [];
  const penaltyActivities =
    report?.activities.filter((a) =>
      ['completed_late', 'overdue'].includes(a.key)
    ) ?? [];
  const bonusActivities =
    report?.activities.filter((a) =>
      ['completed_early', 'completed_on_time', 'fast_ack'].includes(a.key)
    ) ?? [];

  return (
    <section className="border border-slate-200/70 bg-white dark:border-slate-700/50 dark:bg-slate-800/40">
      <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-700/60">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>
          </div>
          {allowOrgScope && (
            <div className="flex gap-1 rounded-lg border border-slate-200 p-0.5 dark:border-slate-600">
              <button
                type="button"
                className={`rounded-md px-3 py-1 text-xs font-medium ${
                  scope === 'me' && !selectedUserId
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
                onClick={() => {
                  setScope('me');
                  setSelectedUserId(null);
                }}
              >
                My activity
              </button>
              <button
                type="button"
                className={`rounded-md px-3 py-1 text-xs font-medium ${
                  scope === 'org'
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
                onClick={() => {
                  setScope('org');
                  setSelectedUserId(null);
                }}
              >
                Team
              </button>
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-end gap-3">
          <div>
            <label className={detailPage.fieldLabel}>From</label>
            <input
              type="date"
              className={`mt-1 ${detailPage.fieldInput}`}
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </div>
          <div>
            <label className={detailPage.fieldLabel}>To</label>
            <input
              type="date"
              className={`mt-1 ${detailPage.fieldInput}`}
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap gap-2 pb-0.5">
            <button type="button" className={detailPage.btnGhost} onClick={() => applyPreset(1)}>
              Today
            </button>
            <button type="button" className={detailPage.btnGhost} onClick={() => applyPreset(7)}>
              7d
            </button>
            <button type="button" className={detailPage.btnGhost} onClick={() => applyPreset(30)}>
              30d
            </button>
            <button type="button" className={detailPage.btnSecondary} onClick={load} disabled={loading}>
              {loading ? 'Loading…' : 'Apply'}
            </button>
          </div>
        </div>
      </div>

      <div className="px-5 py-5">
        {error && (
          <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-200">
            {error}
          </div>
        )}

        {loading && !report ? (
          <p className="text-sm text-slate-400">Loading activity…</p>
        ) : report ? (
          <>
            {selectedUserId && report.userName && (
              <div className="mb-4 flex items-center justify-between gap-3 text-sm">
                <p className="text-slate-600 dark:text-slate-300">
                  Viewing <span className="font-semibold text-slate-900 dark:text-slate-100">{report.userName}</span>
                </p>
                <button
                  type="button"
                  className={detailPage.btnGhost}
                  onClick={() => setSelectedUserId(null)}
                >
                  Back to team
                </button>
              </div>
            )}

            {report.engineVersion && (
              <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
                Engine: <span className="font-medium text-slate-700 dark:text-slate-200">{report.engineVersion}</span>
                {report.scoringActive ? ' · v2 scoring active' : ' · legacy / inactive (completion often credits approver)'}
              </p>
            )}

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div>
                <p className={detailPage.fieldLabel}>Net points</p>
                <p className={`mt-1 text-2xl font-semibold tabular-nums ${pointsClass(report.totals.points)}`}>
                  {formatPoints(report.totals.points)}
                </p>
              </div>
              <div>
                <p className={detailPage.fieldLabel}>Positive</p>
                <p className={`mt-1 text-2xl font-semibold tabular-nums ${pointsClass(report.totals.positivePoints)}`}>
                  {formatPoints(report.totals.positivePoints)}
                </p>
              </div>
              <div>
                <p className={detailPage.fieldLabel}>Negative</p>
                <p className={`mt-1 text-2xl font-semibold tabular-nums ${pointsClass(report.totals.negativePoints)}`}>
                  {formatPoints(report.totals.negativePoints)}
                </p>
              </div>
              <div>
                <p className={detailPage.fieldLabel}>Scored events</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {report.totals.scoredEventCount ?? report.totals.eventCount}
                </p>
                {report.totals.scoredEventCount != null &&
                  report.totals.scoredEventCount !== report.totals.eventCount && (
                    <p className="text-[11px] text-slate-400">
                      of {report.totals.eventCount} raw signals
                    </p>
                  )}
              </div>
            </div>

            {report.footnotes && report.footnotes.length > 0 && (
              <ul className="mt-4 space-y-1.5 rounded-lg border border-amber-200/70 bg-amber-50/80 px-3 py-2 text-xs text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-200">
                {report.footnotes.map((n) => (
                  <li key={n.slice(0, 48)}>{n}</li>
                ))}
              </ul>
            )}

            <div className="mt-6 border-t border-slate-100 pt-5 dark:border-slate-700/60">
              <SectionLabel>Work in period</SectionLabel>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {primaryActivities.map((row) => (
                  <div key={row.key} className="rounded-lg border border-slate-100 px-3 py-3 dark:border-slate-700/50">
                    <p className="text-[11px] uppercase tracking-wider text-slate-400">{row.label}</p>
                    <p className="mt-1 text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {row.count}
                    </p>
                    <p className={`mt-0.5 text-sm font-medium tabular-nums ${pointsClass(row.points)}`}>
                      {formatPoints(row.points)} pts
                    </p>
                    {row.scoredCount != null && row.scoredCount !== row.count && (
                      <p className="mt-1 text-[10px] leading-snug text-slate-400">
                        {row.scoredCount} scored
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 grid gap-6 border-t border-slate-100 pt-5 dark:border-slate-700/60 md:grid-cols-2">
              <div>
                <SectionLabel>Positive pointing</SectionLabel>
                <ul className="space-y-2 text-sm">
                  {bonusActivities.map((row) => (
                    <li key={row.key} className="flex items-center justify-between gap-3">
                      <span className="text-slate-600 dark:text-slate-300">
                        {row.label}{' '}
                        <span className="text-slate-400">×{row.count}</span>
                      </span>
                      <span className={`font-semibold tabular-nums ${pointsClass(row.points)}`}>
                        {formatPoints(row.points)}
                      </span>
                    </li>
                  ))}
                  {bonusActivities.every((r) => r.count === 0) && (
                    <li className="text-slate-500">No positive bonuses in this period.</li>
                  )}
                </ul>
              </div>
              <div>
                <SectionLabel>Negative pointing</SectionLabel>
                <ul className="space-y-2 text-sm">
                  {penaltyActivities.map((row) => (
                    <li key={row.key} className="flex items-center justify-between gap-3">
                      <span className="text-slate-600 dark:text-slate-300">
                        {row.label}{' '}
                        <span className="text-slate-400">×{row.count}</span>
                      </span>
                      <span className={`font-semibold tabular-nums ${pointsClass(row.points)}`}>
                        {formatPoints(row.points)}
                      </span>
                    </li>
                  ))}
                  {penaltyActivities.every((r) => r.count === 0) && (
                    <li className="text-slate-500">No penalties in this period.</li>
                  )}
                </ul>
              </div>
            </div>

            {report.bySignalType.length > 0 && (
              <div className="mt-6 border-t border-slate-100 pt-5 dark:border-slate-700/60">
                <SectionLabel>Full point bifurcation</SectionLabel>
                <div className="overflow-x-auto">
                  <table className="min-w-full text-left text-sm">
                    <thead>
                      <tr className="text-[11px] uppercase tracking-wider text-slate-400">
                        <th className="py-2 pr-4 font-medium">Activity</th>
                        <th className="py-2 pr-4 font-medium">Count</th>
                        <th className="py-2 font-medium">Points</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.bySignalType.map((row) => (
                        <tr
                          key={row.signalType}
                          className={`border-t border-slate-50 dark:border-slate-800 ${
                            row.legacyExcluded ? 'opacity-60' : ''
                          }`}
                        >
                          <td className="py-2 pr-4 text-slate-700 dark:text-slate-200">
                            {row.label}
                            {row.legacyExcluded && (
                              <span className="ml-2 text-[10px] uppercase tracking-wider text-slate-400">
                                excluded from net
                              </span>
                            )}
                          </td>
                          <td className="py-2 pr-4 tabular-nums text-slate-600 dark:text-slate-300">
                            {row.count}
                          </td>
                          <td className={`py-2 font-semibold tabular-nums ${pointsClass(row.points)}`}>
                            {formatPoints(row.points)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {scope === 'org' && !selectedUserId && report.members && report.members.length > 0 && (
              <div className="mt-6 border-t border-slate-100 pt-5 dark:border-slate-700/60">
                <SectionLabel>Team members</SectionLabel>
                <div className="overflow-x-auto">
                  <table className="min-w-full text-left text-sm">
                    <thead>
                      <tr className="text-[11px] uppercase tracking-wider text-slate-400">
                        <th className="py-2 pr-3 font-medium">Person</th>
                        <th className="py-2 pr-3 font-medium">Created</th>
                        <th className="py-2 pr-3 font-medium">Comments</th>
                        <th className="py-2 pr-3 font-medium">Completed</th>
                        <th className="py-2 pr-3 font-medium">Scored</th>
                        <th className="py-2 pr-3 font-medium">Approved</th>
                        <th className="py-2 pr-3 font-medium">+</th>
                        <th className="py-2 pr-3 font-medium">−</th>
                        <th className="py-2 font-medium">Net</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.members.map((m) => (
                        <tr key={m.userId} className="border-t border-slate-50 dark:border-slate-800">
                          <td className="py-2 pr-3">
                            <button
                              type="button"
                              className="text-left font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                              onClick={() => setSelectedUserId(m.userId)}
                            >
                              {m.name}
                            </button>
                          </td>
                          <td className="py-2 pr-3 tabular-nums">{m.counts.created}</td>
                          <td className="py-2 pr-3 tabular-nums">{m.counts.commented}</td>
                          <td className="py-2 pr-3 tabular-nums">{m.counts.completed}</td>
                          <td className="py-2 pr-3 tabular-nums text-slate-500">
                            {m.counts.scoredCompleted ?? '—'}
                          </td>
                          <td className="py-2 pr-3 tabular-nums">{m.counts.approved}</td>
                          <td className={`py-2 pr-3 tabular-nums ${pointsClass(m.points.positive)}`}>
                            {formatPoints(m.points.positive)}
                          </td>
                          <td className={`py-2 pr-3 tabular-nums ${pointsClass(m.points.negative)}`}>
                            {formatPoints(m.points.negative)}
                          </td>
                          <td className={`py-2 font-semibold tabular-nums ${pointsClass(m.points.total)}`}>
                            {formatPoints(m.points.total)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {report.events.length > 0 && (
              <div className="mt-6 border-t border-slate-100 pt-5 dark:border-slate-700/60">
                <SectionLabel>Recent scored events</SectionLabel>
                <ul className="space-y-2 text-sm">
                  {report.events.slice(0, 12).map((ev) => (
                    <li key={ev.id} className="flex items-center justify-between gap-3">
                      <span className="text-slate-600 dark:text-slate-300">
                        {ev.label}
                        <span className="ml-2 text-xs text-slate-400">
                          {new Date(ev.createdAt).toLocaleString()}
                        </span>
                      </span>
                      <span className={`font-semibold tabular-nums ${pointsClass(ev.weight)}`}>
                        {formatPoints(ev.weight)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        ) : null}
      </div>
    </section>
  );
}
