import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import api from '../../services/api';
import GeoMap, { fitView } from './GeoMap';
import { DayPlan, fmtDuration, fmtTime, link, Location, modeLabels, primary, secondary, Visit, visitLabels, windowText } from './shared';

export interface Segment {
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

export interface Session {
  id: string;
  userId: string;
  userName: string;
  day?: string;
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
  hasEndPhoto?: boolean | null;
  endLocation?: { locationName?: string; accuracy?: number } | null;
  flags: string[];
}

export const presenceLabel = (p: string) =>
  p === 'inside' ? 'Inside site' : p === 'outside' ? 'Outside site' : 'Unknown';

export const segmentLabel = (s: Segment) =>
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
  closed_by_logout: 'Closed on sign-out',
  unverified_punch_out: 'Punch-out location not verified',
};

const statusBadges: Record<Session['status'], [string, string]> = {
  active: ['Punched in', 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200'],
  completed: ['Punched out', 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200'],
  rejected: ['Punch-in rejected', 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-200'],
};

export function StatusBadge({ status }: { status: Session['status'] }) {
  const [label, cls] = statusBadges[status] ?? [status, ''];
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${cls}`}>{label}</span>;
}

const muted = 'text-slate-500 dark:text-slate-400';
const section = 'rounded-xl border border-slate-200 p-4 dark:border-slate-700';

function Selfie({ session, kind }: { session: Session; kind: 'in' | 'out' }) {
  const available = kind === 'in' ? session.hasPhoto : !!session.hasEndPhoto;
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const label = kind === 'in' ? 'Punch-in selfie' : 'Punch-out selfie';

  useEffect(() => {
    setUrl(null);
    setError(null);
    if (!available) return;
    let cancelled = false;
    let objectUrl: string | null = null;
    api
      .get(`/attendance/sessions/${encodeURIComponent(session.id)}/photo`, {
        responseType: 'blob',
        params: kind === 'out' ? { kind: 'out' } : undefined,
      })
      .then(({ data }) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(data);
        setUrl(objectUrl);
      })
      .catch((e) => {
        if (cancelled) return;
        const status = e?.response?.status;
        setError(status === 410 || status === 404 ? 'Removed after 7 days' : 'Could not load photo');
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [session.id, available, kind]);

  const expired = Date.now() - Date.parse(session.startedAt) > 7 * 24 * 60 * 60 * 1000;
  return (
    <figure className="w-36 shrink-0">
      {url ? (
        <a href={url} target="_blank" rel="noreferrer" title="Open full photo">
          <img src={url} alt={`${label} of ${session.userName}`} className="w-36 rounded-lg object-cover" />
        </a>
      ) : (
        <div className={`flex h-28 w-36 items-center justify-center rounded-lg bg-slate-100 p-2 text-center text-xs dark:bg-slate-700 ${muted}`}>
          {error ?? (available ? 'Loading photo…' : expired ? 'Selfies are kept for 7 days' : 'No photo')}
        </div>
      )}
      <figcaption className={`mt-1 text-xs ${muted}`}>{label}</figcaption>
    </figure>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className={section}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-semibold">{title}</h3>
        {hint && <span className={`text-xs ${muted}`}>{hint}</span>}
      </div>
      {children}
    </section>
  );
}

interface Props {
  session: Session;
  attempts: Session[];
  canClose: boolean;
  onSelect: (s: Session) => void;
  onCloseSession: (s: Session) => void;
  onDismiss: () => void;
}

export default function AttendanceDrawer({ session: d, attempts, canClose, onSelect, onCloseSession, onDismiss }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const [showPoints, setShowPoints] = useState(false);
  const dismiss = useRef(onDismiss);
  dismiss.current = onDismiss;

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismiss.current();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, []);

  const locations = useMemo<Location[]>(() => {
    if (d.plan?.locations?.length) return d.plan.locations;
    return d.site?.name ? [{ ...d.site, id: d.site.id ?? 'site' }] : [];
  }, [d]);
  const view = useMemo(() => fitView([...locations, ...(d.records ?? [])]), [locations, d]);
  const rejected = d.status === 'rejected';

  return createPortal(
    <div className="fixed inset-0 z-[9999] text-slate-900 dark:text-slate-100">
      <div className="absolute inset-0 bg-slate-900/50" onClick={onDismiss} aria-hidden />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={`Attendance details for ${d.userName}`}
        tabIndex={-1}
        className="absolute inset-y-0 right-0 flex w-full max-w-2xl flex-col bg-white shadow-2xl outline-none dark:bg-slate-800"
      >
        <header className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-700">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-semibold">{d.userName}</h2>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <StatusBadge status={d.status} />
              {d.day && <span className={`text-xs ${muted}`}>{d.day}</span>}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {canClose && d.status === 'active' && (
              <button className={secondary} onClick={() => onCloseSession(d)}>Close session</button>
            )}
            <button
              aria-label="Close details"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-xl hover:bg-slate-100 dark:hover:bg-slate-700"
              onClick={onDismiss}
            >
              ×
            </button>
          </div>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {attempts.length > 1 && (
            <div className="flex flex-wrap gap-2" aria-label="Punch attempts">
              {attempts.map((a) => (
                <button key={a.id} className={a.id === d.id ? primary : secondary} onClick={() => onSelect(a)}>
                  {a.status === 'rejected'
                    ? `Rejected attempt ${fmtTime(a.startedAt)}`
                    : `${fmtTime(a.startedAt)} – ${a.endedAt ? fmtTime(a.endedAt) : 'Ongoing'}`}
                </button>
              ))}
            </div>
          )}

          {d.rejectionReason && (
            <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">{d.rejectionReason}</p>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className={section}>
              <div className={`text-xs uppercase ${muted}`}>{rejected ? 'Attempted' : 'Punch in'}</div>
              <div className="mt-1 text-xl font-semibold">{fmtTime(d.startedAt)}</div>
              <div className={`text-sm ${muted}`}>{d.site?.name || '—'}</div>
            </div>
            {!rejected && (
              <div className={section}>
                <div className={`text-xs uppercase ${muted}`}>Punch out</div>
                <div className="mt-1 text-xl font-semibold">{d.endedAt ? fmtTime(d.endedAt) : 'Ongoing'}</div>
                <div className={`text-sm ${muted}`}>{d.endLocation?.locationName || (d.endedAt ? '—' : 'Still punched in')}</div>
              </div>
            )}
          </div>

          {!rejected && (
            <div className="grid grid-cols-3 gap-3">
              {([
                ['Inside', d.insideSeconds, 'text-emerald-700 dark:text-emerald-400'],
                ['Outside', d.outsideSeconds, 'text-red-600 dark:text-red-400'],
                ['Unknown', d.unknownSeconds, muted],
              ] as const).map(([label, value, cls]) => (
                <div key={label} className={section}>
                  <div className={`text-lg font-semibold ${cls}`}>{fmtDuration(value)}</div>
                  <div className={`text-xs ${muted}`}>{label}</div>
                </div>
              ))}
            </div>
          )}

          {d.flags?.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {d.flags.map((f) => (
                <span key={f} className="rounded-full bg-amber-100 px-2.5 py-1 text-xs text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
                  {flagLabels[f] || f}
                </span>
              ))}
            </div>
          )}

          <Section title="Selfies" hint="Kept for 7 days">
            <div className="flex flex-wrap gap-4">
              <Selfie session={d} kind="in" />
              {d.hasEndPhoto && <Selfie session={d} kind="out" />}
            </div>
          </Section>

          {!!d.visits?.length && (
            <Section title="Planned visits">
              <ul className="divide-y divide-slate-100 dark:divide-slate-700">
                {d.visits.map((v) => {
                  const [label, cls] = visitLabels[v.status] ?? [v.status, ''];
                  return (
                    <li key={`${v.planId}-${v.order}`} className="flex items-start justify-between gap-3 py-2.5 text-sm">
                      <div className="min-w-0">
                        <div className="font-medium">{v.mode === 'sequence' ? `${v.order}. ` : ''}{v.locationName}</div>
                        <div className={`text-xs ${muted}`} title={modeLabels[v.mode]}>
                          {v.planName} · {windowText(v)}{v.minStayMinutes > 0 ? ` · min ${v.minStayMinutes} min` : ''}
                        </div>
                        {v.arrivedAt && (
                          <div className="text-xs">
                            {fmtTime(v.arrivedAt)} – {fmtTime(v.leftAt)} · stayed {fmtDuration(v.stayedSeconds)}
                          </div>
                        )}
                      </div>
                      <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs ${cls}`}>{label}</span>
                    </li>
                  );
                })}
              </ul>
            </Section>
          )}

          {!rejected && (
            <Section title="Timeline" hint={`Calculated up to ${fmtTime(d.calculatedUntil)}`}>
              {d.segments.length === 0 ? (
                <p className={`text-sm ${muted}`}>No time recorded yet.</p>
              ) : (
                <ol className="space-y-3">
                  {d.segments.map((seg, i) => {
                    const dot = seg.state === 'inside' ? 'bg-emerald-500' : seg.travel ? 'bg-sky-500' : seg.state === 'outside' ? 'bg-red-500' : 'bg-slate-400';
                    return (
                      <li key={i} className="flex items-center gap-3 text-sm">
                        <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${dot}`} />
                        <span className="min-w-0 flex-1 truncate font-medium">{segmentLabel(seg)}</span>
                        <span className={muted}>{fmtTime(seg.from)} – {fmtTime(seg.to)}</span>
                        <span className="w-16 text-right">{fmtDuration(seg.durationSeconds)}</span>
                      </li>
                    );
                  })}
                </ol>
              )}
            </Section>
          )}

          {!!d.records?.length && (
            <Section title="Recorded path" hint={`${d.records.length} location records`}>
              <GeoMap center={view.center} zoom={view.zoom} locations={locations} path={d.records} height={300} />
              <button className={`${link} mt-3`} onClick={() => setShowPoints((v) => !v)}>
                {showPoints ? 'Hide location records' : 'Show location records'}
              </button>
              {showPoints && (
                <div className="mt-2 max-h-80 overflow-auto">
                  <table className="w-full min-w-[480px] text-left text-sm">
                    <thead className={`sticky top-0 bg-white text-xs uppercase dark:bg-slate-800 ${muted}`}>
                      <tr>
                        <th className="px-2 py-2">Time</th>
                        <th className="px-2 py-2">Movement</th>
                        <th className="px-2 py-2">Coordinates</th>
                        <th className="px-2 py-2">Accuracy</th>
                      </tr>
                    </thead>
                    <tbody>
                      {d.records.map((r) => (
                        <tr key={r.id} className="border-t border-slate-100 dark:border-slate-700">
                          <td className="px-2 py-2">{fmtTime(r.from)}{r.to > r.from ? ` – ${fmtTime(r.to)}` : ''}</td>
                          <td className="px-2 py-2">{r.movement === 'moving' ? 'Moving' : 'Stationary'}{r.isMocked ? ' · Mock' : ''}</td>
                          <td className="px-2 py-2">
                            <a className={link} target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${r.latitude},${r.longitude}`}>
                              {r.latitude.toFixed(5)}, {r.longitude.toFixed(5)}
                            </a>
                          </td>
                          <td className="px-2 py-2">±{Math.round(r.accuracy)} m</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Section>
          )}

          <p className={`text-xs ${muted}`}>Last upload {fmtTime(d.lastSyncedAt)} · All times are IST</p>
        </div>
      </div>
    </div>,
    document.body,
  );
}
