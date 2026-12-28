import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../services/api';
import AttendanceSetup, { PlanPreview } from '../components/attendance/AttendanceSetup';
import GeoMap, { fitView } from '../components/attendance/GeoMap';
import {
  card, DayPlan, errorText, fmtDuration, fmtTime, input, link, Location, modeLabels, primary, secondary,
  today, Visit, visitLabels, windowText,
} from '../components/attendance/shared';

interface Segment {
  state: 'inside' | 'outside' | 'unknown';
  from: string;
  to: string;
  durationSeconds: number;
  locationName?: string;
  travel?: boolean;
}

interface TrackRecord {
  id: string;
  from: number;
  to: number;
  latitude: number;
  longitude: number;
  accuracy: number;
  movement: 'moving' | 'stationary';
  isMocked: boolean;
}

interface Session {
  id: string;
  userId: string;
  userName: string;
  startedAt: string;
  endedAt: string | null;
  status: 'active' | 'completed' | 'rejected';
  presence: 'inside' | 'outside' | 'unknown';
  rejectionReason?: string | null;
  segments: Segment[];
  records?: TrackRecord[];
  site?: Location;
  plan?: DayPlan | null;
  visits?: Visit[] | null;
  insideSeconds: number;
  outsideSeconds: number;
  unknownSeconds: number;
  calculatedUntil: string;
  lastSyncedAt: string;
  hasPhoto: boolean;
  flags: string[];
}

const presenceLabel = (p: string) =>
  p === 'inside' ? 'Inside site' : p === 'outside' ? 'Outside site' : 'Unknown';

const segmentLabel = (s: Segment) =>
  s.state === 'inside' && s.locationName ? s.locationName : s.travel ? 'Travelling' : presenceLabel(s.state);

const flagLabels: Record<string, string> = {
  clock_corrected: 'Phone clock differed',
  low_accuracy_punch_in: 'Low GPS accuracy at punch-in',
  mock_location: 'Mock location detected',
  invalid_timestamps: 'Invalid timestamps ignored',
  record_limit: 'Location record limit reached',
  max_duration: 'Stopped after 16 hours',
  closed_by_admin: 'Closed by admin',
  closed_by_new_session: 'Closed when a new session started',
};

const TABS = [
  { id: 'report', label: 'Report', path: '/attendance', admin: false },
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
  const [photo, setPhoto] = useState<string | null>(null);
  const detailRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (detail?.id) detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [detail?.id]);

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

  const load = useCallback(async () => {
    if (!ready) return;
    setLoading(true);
    try {
      const { data } = await api.get('/attendance/sessions', {
        params: { day, scope: team ? 'team' : 'me' },
      });
      setSessions(data.sessions || []);
      setError(null);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setLoading(false);
    }
  }, [day, team, ready]);

  useEffect(() => {
    setDetail(null);
    void load();
  }, [load]);

  useEffect(() => {
    setPhoto(null);
    if (!detail?.hasPhoto) return;
    let cancelled = false;
    let url: string | null = null;
    api
      .get(`/attendance/sessions/${encodeURIComponent(detail.id)}/photo`, { responseType: 'blob' })
      .then(({ data }) => {
        if (cancelled) return;
        url = URL.createObjectURL(data);
        setPhoto(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [detail?.id, detail?.hasPhoto]);

  const openDetail = async (s: Session) => {
    if (detail?.id === s.id) {
      setDetail(null);
      return;
    }
    try {
      const { data } = await api.get(`/attendance/sessions/${encodeURIComponent(s.id)}`);
      setDetail(data.session);
    } catch (e) {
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

  const detailLocations = useMemo<Location[]>(() => {
    if (!detail) return [];
    if (detail.plan?.locations?.length) return detail.plan.locations;
    return detail.site?.name ? [{ ...detail.site, id: detail.site.id ?? 'site' }] : [];
  }, [detail]);
  const detailView = useMemo(() => fitView([...detailLocations, ...(detail?.records ?? [])]), [detailLocations, detail]);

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
                      {sessions.map((s) => {
                        const last = s.segments?.[s.segments.length - 1];
                        return (
                          <tr key={s.id} className="border-b border-slate-100 align-top dark:border-slate-700">
                            <td className="px-3 py-3 font-medium">{s.userName}</td>
                            <td className="px-3 py-3">{fmtTime(s.startedAt)}</td>
                            <td className="px-3 py-3">
                              {s.status === 'rejected' ? '—' : s.endedAt ? fmtTime(s.endedAt) : 'Ongoing'}
                            </td>
                            <td className="px-3 py-3">{fmtDuration(s.insideSeconds)}</td>
                            <td className="px-3 py-3">{fmtDuration(s.outsideSeconds)}</td>
                            <td className="px-3 py-3">{fmtDuration(s.unknownSeconds)}</td>
                            <td className="px-3 py-3">{visitSummary(s.visits)}</td>
                            <td className="px-3 py-3">
                              {s.status === 'rejected' ? (
                                <span className="text-red-600 dark:text-red-400">Rejected</span>
                              ) : s.status === 'active' ? (
                                last ? segmentLabel(last) : presenceLabel(s.presence)
                              ) : (
                                'Completed'
                              )}
                              <div className="text-xs text-slate-500 dark:text-slate-400">Last upload {fmtTime(s.lastSyncedAt)}</div>
                            </td>
                            <td className="px-3 py-3 text-right">
                              <button className={link} onClick={() => void openDetail(s)}>
                                {detail?.id === s.id ? 'Hide' : 'Details'}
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
              <div ref={detailRef} className={card}>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-lg font-semibold">
                    {detail.userName} · {fmtTime(detail.startedAt)}
                  </h2>
                  <div className="flex gap-2">
                    {canConfigure && detail.status === 'active' && (
                      <button className={secondary} onClick={() => void closeSession(detail)}>Close session</button>
                    )}
                    <button className={secondary} onClick={() => setDetail(null)}>Hide details</button>
                  </div>
                </div>

                {detail.rejectionReason && (
                  <p className="mb-3 text-sm text-red-600 dark:text-red-400">{detail.rejectionReason}</p>
                )}
                {detail.flags?.length > 0 && (
                  <div className="mb-4 flex flex-wrap gap-2">
                    {detail.flags.map((f) => (
                      <span key={f} className="rounded-full bg-amber-100 px-2.5 py-1 text-xs text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
                        {flagLabels[f] || f}
                      </span>
                    ))}
                  </div>
                )}

                {!!detail.visits?.length && (
                  <div className="mb-6">
                    <h3 className="mb-2 font-semibold">Planned visits</h3>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[640px] text-left text-sm">
                        <thead className="text-xs uppercase text-slate-500 dark:text-slate-400">
                          <tr>
                            <th className="px-3 py-2">Location</th>
                            <th className="px-3 py-2">Planned</th>
                            <th className="px-3 py-2">Actual</th>
                            <th className="px-3 py-2">Stayed</th>
                            <th className="px-3 py-2">Result</th>
                          </tr>
                        </thead>
                        <tbody>
                          {detail.visits.map((v) => {
                            const [label, cls] = visitLabels[v.status] ?? [v.status, ''];
                            return (
                              <tr key={`${v.planId}-${v.order}`} className="border-t border-slate-100 dark:border-slate-700">
                                <td className="px-3 py-2">
                                  <div className="font-medium">{v.mode === 'sequence' ? `${v.order}. ` : ''}{v.locationName}</div>
                                  <div className="text-xs text-slate-500" title={modeLabels[v.mode]}>{v.planName}</div>
                                </td>
                                <td className="px-3 py-2">
                                  {windowText(v)}
                                  {v.minStayMinutes > 0 && <div className="text-xs text-slate-500">Min {v.minStayMinutes} min</div>}
                                </td>
                                <td className="px-3 py-2">{v.arrivedAt ? `${fmtTime(v.arrivedAt)} – ${fmtTime(v.leftAt)}` : '—'}</td>
                                <td className="px-3 py-2">{fmtDuration(v.stayedSeconds)}</td>
                                <td className="px-3 py-2"><span className={`rounded-full px-2.5 py-1 text-xs ${cls}`}>{label}</span></td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                <div className="grid gap-6 md:grid-cols-[180px_1fr]">
                  <div>
                    {photo ? (
                      <img src={photo} alt={`Punch-in selfie of ${detail.userName}`} className="w-44 rounded-lg object-cover" />
                    ) : (
                      <div className="flex h-32 w-44 items-center justify-center rounded-lg bg-slate-100 text-xs text-slate-500 dark:bg-slate-700 dark:text-slate-400">
                        {detail.hasPhoto ? 'Loading photo…' : 'No photo'}
                      </div>
                    )}
                  </div>
                  <div>
                    <h3 className="mb-2 font-semibold">Timeline</h3>
                    <p className="mb-2 text-xs text-slate-500 dark:text-slate-400">Calculated up to {fmtTime(detail.calculatedUntil)}</p>
                    {detail.segments.length === 0 ? (
                      <p className="text-sm text-slate-500">No time recorded yet.</p>
                    ) : (
                      <ul className="max-h-72 divide-y divide-slate-100 overflow-y-auto text-sm dark:divide-slate-700">
                        {detail.segments.map((seg, i) => (
                          <li key={i} className="flex justify-between gap-3 py-2">
                            <span
                              className={
                                seg.state === 'inside'
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : seg.travel
                                    ? 'text-sky-700 dark:text-sky-400'
                                    : seg.state === 'outside'
                                      ? 'text-red-600 dark:text-red-400'
                                      : 'text-slate-500 dark:text-slate-400'
                              }
                            >
                              {segmentLabel(seg)}
                            </span>
                            <span>{fmtTime(seg.from)} – {fmtTime(seg.to)}</span>
                            <span>{fmtDuration(seg.durationSeconds)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                <h3 className="mb-2 mt-6 font-semibold">Recorded path</h3>
                {!detail.records?.length ? (
                  <p className="text-sm text-slate-500">No location records.</p>
                ) : (
                  <>
                    <div className="mb-4">
                      <GeoMap center={detailView.center} zoom={detailView.zoom} locations={detailLocations} path={detail.records} />
                    </div>
                    <div className="max-h-96 overflow-auto">
                      <table className="w-full min-w-[600px] text-left text-sm">
                        <thead className="sticky top-0 bg-white text-xs uppercase text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                          <tr>
                            <th className="px-3 py-2">Time</th>
                            <th className="px-3 py-2">Movement</th>
                            <th className="px-3 py-2">Coordinates</th>
                            <th className="px-3 py-2">Accuracy</th>
                          </tr>
                        </thead>
                        <tbody>
                          {detail.records.map((r) => (
                            <tr key={r.id} className="border-t border-slate-100 dark:border-slate-700">
                              <td className="px-3 py-2">
                                {fmtTime(r.from)}
                                {r.to > r.from ? ` – ${fmtTime(r.to)}` : ''}
                              </td>
                              <td className="px-3 py-2">
                                {r.movement === 'moving' ? 'Moving' : 'Stationary'}
                                {r.isMocked ? ' · Mock location' : ''}
                              </td>
                              <td className="px-3 py-2">
                                <a className={link} target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${r.latitude},${r.longitude}`}>
                                  {r.latitude.toFixed(5)}, {r.longitude.toFixed(5)}
                                </a>
                              </td>
                              <td className="px-3 py-2">±{Math.round(r.accuracy)} m</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
