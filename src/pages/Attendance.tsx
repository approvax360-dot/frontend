import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../services/api';
import AttendanceSetup, { PlanPreview } from '../components/attendance/AttendanceSetup';
import AttendanceDrawer, { presenceLabel, segmentLabel, Session, StatusBadge } from '../components/attendance/AttendanceDrawer';
import { card, DayPlan, errorText, fmtDuration, fmtTime, input, link, primary, secondary, today, Visit } from '../components/attendance/shared';

const TABS = [
  { id: 'report', label: 'Daily attendance', path: '/attendance', admin: false },
  { id: 'locations', label: 'Locations', path: '/attendance/locations', admin: true },
  { id: 'groups', label: 'Groups', path: '/attendance/groups', admin: true },
  { id: 'plans', label: 'Visit plans', path: '/attendance/plans', admin: true },
] as const;

function visitSummary(visits?: Visit[] | null) {
  if (!visits?.length) return '—';
  const counted = visits.filter((v) => v.status !== 'optional');
  const done = counted.filter((v) => v.status === 'visited' || v.status === 'late').length;
  const issues = counted.filter((v) => ['late', 'short', 'missed', 'out_of_order'].includes(v.status)).length;
  return `${done}/${counted.length}${issues ? ` · ${issues} issue${issues > 1 ? 's' : ''}` : ''}`;
}

interface EmployeeDay {
  userId: string;
  userName: string;
  /** The session that represents this employee's day: the latest accepted one, else the latest attempt. */
  current: Session;
  accepted: Session[];
  rejected: Session[];
  insideSeconds: number;
  outsideSeconds: number;
  unknownSeconds: number;
}

/** One row per employee. A rejected attempt never overrides an accepted punch-in. */
function groupByEmployee(sessions: Session[]): EmployeeDay[] {
  const byUser = new Map<string, Session[]>();
  for (const s of sessions) {
    const list = byUser.get(s.userId);
    if (list) list.push(s);
    else byUser.set(s.userId, [s]);
  }
  const rows: EmployeeDay[] = [];
  for (const [userId, list] of byUser) {
    list.sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));
    const accepted = list.filter((s) => s.status !== 'rejected');
    const rejected = list.filter((s) => s.status === 'rejected');
    const current = accepted.find((s) => s.status === 'active') ?? accepted[accepted.length - 1] ?? rejected[rejected.length - 1];
    const sum = (k: 'insideSeconds' | 'outsideSeconds' | 'unknownSeconds') => accepted.reduce((n, s) => n + (s[k] || 0), 0);
    rows.push({
      userId,
      userName: current.userName,
      current,
      accepted,
      rejected,
      insideSeconds: sum('insideSeconds'),
      outsideSeconds: sum('outsideSeconds'),
      unknownSeconds: sum('unknownSeconds'),
    });
  }
  return rows.sort((a, b) => Date.parse(b.current.startedAt) - Date.parse(a.current.startedAt));
}

export default function Attendance() {
  const params = useParams();
  const navigate = useNavigate();
  const tab = TABS.find((t) => t.id === params.tab)?.id ?? 'report';
  const [day, setDay] = useState(today);
  const [team, setTeam] = useState(false);
  const [myPlan, setMyPlan] = useState<DayPlan | null>(null);
  const [canConfigure, setCanConfigure] = useState(false);
  const [canViewTeam, setCanViewTeam] = useState(false);
  const [sampleAvailable, setSampleAvailable] = useState(false);
  const [ready, setReady] = useState(false);
  const [version, setVersion] = useState(0);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [detail, setDetail] = useState<Session | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .get('/attendance/config')
      .then(({ data }) => {
        if (cancelled) return;
        setCanConfigure(!!data.canConfigure);
        setCanViewTeam(!!data.canViewTeam);
        setSampleAvailable(!!data.sampleSetupAvailable);
        setTeam(!!data.canViewTeam);
        setReady(true);
      })
      .catch((e) => {
        if (!cancelled) setError(errorText(e));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!ready || (tab !== 'report' && canConfigure)) return;
    let cancelled = false;
    api
      .get('/attendance/plan', { params: { day } })
      .then(({ data }) => !cancelled && setMyPlan(data.plan))
      .catch(() => !cancelled && setMyPlan(null));
    return () => {
      cancelled = true;
    };
  }, [day, ready, version, tab, canConfigure]);

  const loadSeq = useRef(0);
  const load = useCallback(async (silent = false) => {
    if (!ready) return;
    const seq = ++loadSeq.current;
    if (!silent) setLoading(true);
    try {
      const { data } = await api.get('/attendance/sessions', {
        params: { day, scope: team ? 'team' : 'me' },
      });
      if (seq !== loadSeq.current) return;
      setSessions(data.sessions || []);
      if (!silent) setError(null);
    } catch (e) {
      if (seq === loadSeq.current && !silent) setError(errorText(e));
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
  }, [day, team, ready]);

  useEffect(() => {
    setDetail(null);
    void load();
  }, [load]);

  // Keep today's table current as phones upload punches.
  const showingToday = (tab === 'report' || !canConfigure) && day === today();
  useEffect(() => {
    if (!ready || !showingToday) return;
    const refresh = () => {
      if (document.visibilityState === 'visible') void load(true);
    };
    const timer = window.setInterval(refresh, 60_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [ready, showingToday, load]);

  const rows = useMemo(() => groupByEmployee(sessions), [sessions]);
  const detailRow = detail ? rows.find((r) => r.userId === detail.userId) : undefined;

  const openDetail = async (s: Session) => {
    if (detail?.id === s.id) return;
    setDetail(s);
    try {
      const { data } = await api.get(`/attendance/sessions/${encodeURIComponent(s.id)}`);
      setDetail((current) => (current?.id === s.id ? data.session : current));
    } catch (e) {
      setDetail(null);
      setError(errorText(e));
    }
  };

  const closeSession = async (s: Session) => {
    if (!window.confirm(`Close ${s.userName}'s session at the last recorded time (${fmtTime(s.calculatedUntil)})?`)) {
      return;
    }
    try {
      await api.post(`/attendance/sessions/${encodeURIComponent(s.id)}/close`);
      setDetail(null);
      await load();
    } catch (e) {
      setDetail(null);
      setError(errorText(e));
    }
  };

  const sample = async (remove: boolean) => {
    if (!window.confirm(remove ? 'Remove the sample attendance setup?' : 'Create sample locations, a group and visit plans for your account?')) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      if (remove) {
        await api.delete('/attendance/sample-setup');
        setMessage('Sample setup removed.');
      } else {
        const pos = await new Promise<GeolocationPosition | null>((resolve) => {
          if (!navigator.geolocation) return resolve(null);
          navigator.geolocation.getCurrentPosition(resolve, () => resolve(null), { timeout: 5000 });
        });
        await api.post('/attendance/sample-setup', pos ? { latitude: pos.coords.latitude, longitude: pos.coords.longitude } : {});
        setMessage('Sample setup created. You are in the Sample Field Team with a weekly visit plan.');
      }
      setVersion((v) => v + 1);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const activeTab = canConfigure ? tab : 'report';

  return (
    <div className="min-h-screen bg-slate-50 p-4 text-slate-900 dark:bg-slate-900 dark:text-slate-100 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-6xl space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <Link to="/dashboard" className="text-sm text-indigo-600 hover:underline dark:text-indigo-400">
              ← Dashboard
            </Link>
            <h1 className="mt-2 text-2xl font-bold sm:text-3xl">Attendance</h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Employees punch in and out from the mobile app. All times are IST.
            </p>
          </div>
          {sampleAvailable && (
            <div className="flex flex-wrap gap-2">
              <button className={secondary} disabled={busy} onClick={() => void sample(false)}>
                {busy ? 'Working…' : 'Load sample setup'}
              </button>
              <button className={secondary} disabled={busy} onClick={() => void sample(true)}>Remove sample</button>
            </div>
          )}
        </div>

        {canConfigure && (
          <nav className="flex flex-wrap gap-2" aria-label="Attendance sections">
            {TABS.map((t) => (
              <button key={t.id} className={activeTab === t.id ? primary : secondary} onClick={() => navigate(t.path)}>
                {t.label}
              </button>
            ))}
          </nav>
        )}

        {error && (
          <div role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">
            {error}
          </div>
        )}
        {message && (
          <div className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
            {message}
          </div>
        )}

        {activeTab !== 'report' ? (
          <AttendanceSetup key={version} tab={activeTab} />
        ) : (
          <>
            {myPlan && (!team || myPlan.plans.length > 0) && (
              <div className={card}>
                <h2 className="mb-3 text-lg font-semibold">My schedule for {day}</h2>
                <PlanPreview plan={myPlan} />
              </div>
            )}

            <div className={card}>
              <h2 className="mb-3 text-lg font-semibold">{team ? 'Employee attendance' : 'My attendance'} for {day}</h2>
              <div className="mb-4 flex flex-wrap items-end gap-3">
                <label className="text-sm">
                  Date
                  <input className={input} type="date" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} />
                </label>
                {canViewTeam && (
                  <label className="text-sm">
                    Show
                    <select className={input} value={team ? 'team' : 'me'} onChange={(e) => setTeam(e.target.value === 'team')}>
                      <option value="team">Everyone in organization</option>
                      <option value="me">Only me</option>
                    </select>
                  </label>
                )}
                <button className={secondary} onClick={() => void load()} disabled={loading}>
                  {loading ? 'Loading…' : 'Refresh'}
                </button>
              </div>

              {sessions.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  {loading ? 'Loading attendance…' : 'No attendance recorded for this date.'}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[800px] text-left text-sm">
                    <thead className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-700 dark:text-slate-400">
                      <tr>
                        <th className="px-3 py-2">Employee</th>
                        <th className="px-3 py-2">Punch in</th>
                        <th className="px-3 py-2">Punch out</th>
                        <th className="px-3 py-2">Inside</th>
                        <th className="px-3 py-2">Outside</th>
                        <th className="px-3 py-2">Unknown</th>
                        <th className="px-3 py-2">Visits</th>
                        <th className="px-3 py-2">Status</th>
                        <th className="px-3 py-2" />
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => {
                        const s = r.current;
                        const ok = r.accepted.length > 0;
                        const last = s.segments?.[s.segments.length - 1];
                        return (
                          <tr key={r.userId} onClick={() => void openDetail(s)} className="cursor-pointer border-b border-slate-100 align-top hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-700/40">
                            <td className="px-3 py-3 font-medium">
                              {r.userName}
                              {r.accepted.length > 1 && (
                                <div className="text-xs font-normal text-slate-500 dark:text-slate-400">{r.accepted.length} sessions</div>
                              )}
                            </td>
                            <td className="px-3 py-3">{ok ? fmtTime(r.accepted[0].startedAt) : '—'}</td>
                            <td className="px-3 py-3">{!ok ? '—' : s.endedAt ? fmtTime(s.endedAt) : 'Ongoing'}</td>
                            <td className="px-3 py-3">{ok ? fmtDuration(r.insideSeconds) : '—'}</td>
                            <td className="px-3 py-3">{ok ? fmtDuration(r.outsideSeconds) : '—'}</td>
                            <td className="px-3 py-3">{ok ? fmtDuration(r.unknownSeconds) : '—'}</td>
                            <td className="px-3 py-3">{ok ? visitSummary(s.visits) : '—'}</td>
                            <td className="px-3 py-3">
                              <StatusBadge status={s.status} />
                              {s.status === 'active' && (
                                <div className="mt-1 text-xs">{last ? segmentLabel(last) : presenceLabel(s.presence)}</div>
                              )}
                              {!ok && (
                                <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                  Last attempt {fmtTime(s.startedAt)}
                                </div>
                              )}
                              {ok && (
                                <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Last upload {fmtTime(s.lastSyncedAt)}</div>
                              )}
                            </td>
                            <td className="px-3 py-3 text-right">
                              <button className={link} onClick={(e) => { e.stopPropagation(); void openDetail(s); }}>
                                Details
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {detail && (
              <AttendanceDrawer
                session={detail}
                attempts={detailRow ? [...detailRow.accepted, ...detailRow.rejected].sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt)) : []}
                canClose={canConfigure}
                onSelect={(a) => void openDetail(a)}
                onCloseSession={(a) => void closeSession(a)}
                onDismiss={() => setDetail(null)}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}
