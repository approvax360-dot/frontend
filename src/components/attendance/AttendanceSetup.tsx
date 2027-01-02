import { useCallback, useEffect, useMemo, useState } from 'react';
import api from '../../services/api';
import GeoMap, { fitView } from './GeoMap';
import {
  card, danger, DayPlan, errorText, GeoPoint, Group, input, link, Location, modeLabels, Plan, PlanMode,
  primary, secondary, Setup, SetupUser, Stop, today, windowText,
} from './shared';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function PlanPreview({ plan }: { plan: DayPlan }) {
  if (!plan.plans.length) {
    return <p className="text-sm text-slate-500 dark:text-slate-400">No locations are assigned for {plan.day}.</p>;
  }
  return (
    <div className="space-y-3">
      {plan.plans.map((p) => (
        <div key={p.id} className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
          <div className="font-medium">{p.name}</div>
          <div className="mb-2 text-xs text-slate-500 dark:text-slate-400">
            {modeLabels[p.mode]} · {p.source === 'default' ? 'Default' : `Assigned via ${p.source}`}
          </div>
          <ol className="space-y-1 text-sm">
            {p.stops.map((s, i) => (
              <li key={i} className="flex flex-wrap justify-between gap-2">
                <span>{p.mode === 'sequence' ? `${i + 1}. ` : ''}{s.locationName}</span>
                <span className="text-slate-500 dark:text-slate-400">
                  {windowText(s)}{s.minStayMinutes ? ` · at least ${s.minStayMinutes} min` : ''}
                </span>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </div>
  );
}

function UserPicker({ users, value, onChange, label }: { users: SetupUser[]; value: string[]; onChange: (v: string[]) => void; label: string }) {
  const [q, setQ] = useState('');
  const shown = users.filter((u) => `${u.name} ${u.email}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <fieldset className="text-sm">
      <legend>{label} ({value.length} selected)</legend>
      <input className={input} placeholder="Search users" aria-label={`Search ${label}`} value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="mt-2 max-h-48 overflow-y-auto rounded-lg border border-slate-200 p-2 dark:border-slate-700">
        {shown.map((u) => (
          <label key={u.id} className="flex items-center gap-2 py-1">
            <input
              type="checkbox"
              checked={value.includes(u.id)}
              onChange={(e) => onChange(e.target.checked ? [...value, u.id] : value.filter((x) => x !== u.id))}
            />
            <span>{u.name}</span>
            <span className="truncate text-xs text-slate-500">{u.email}</span>
          </label>
        ))}
        {!shown.length && <p className="text-xs text-slate-500">No users found.</p>}
      </div>
    </fieldset>
  );
}

type LocForm = {
  id?: string;
  name: string;
  shape: 'circle' | 'polygon';
  latitude: string;
  longitude: string;
  radiusMeters: string;
  exitBufferMeters: string;
  polygon: GeoPoint[];
  enabled: boolean;
  photoRequired: boolean;
  punchOutPhotoRequired: boolean;
  isDefault: boolean;
};

const emptyLoc: LocForm = {
  name: '', shape: 'circle', latitude: '', longitude: '', radiusMeters: '100', exitBufferMeters: '30',
  polygon: [], enabled: true, photoRequired: true, punchOutPhotoRequired: false, isDefault: false,
};

function squareAround(center: GeoPoint, half: number): GeoPoint[] {
  const dLat = half / 111320;
  const dLng = half / (111320 * Math.cos((center.latitude * Math.PI) / 180));
  return [
    { latitude: center.latitude - dLat, longitude: center.longitude - dLng },
    { latitude: center.latitude - dLat, longitude: center.longitude + dLng },
    { latitude: center.latitude + dLat, longitude: center.longitude + dLng },
    { latitude: center.latitude + dLat, longitude: center.longitude - dLng },
  ];
}

/** Adds a corner on the closest edge so an existing outline keeps its order. */
function insertCorner(polygon: GeoPoint[], p: GeoPoint): GeoPoint[] {
  if (polygon.length < 3) return [...polygon, p];
  const k = Math.cos((p.latitude * Math.PI) / 180);
  let best = 0;
  let bestDist = Infinity;
  polygon.forEach((a, i) => {
    const b = polygon[(i + 1) % polygon.length];
    const ax = (a.longitude - p.longitude) * k, ay = a.latitude - p.latitude;
    const dx = (b.longitude - a.longitude) * k, dy = b.latitude - a.latitude;
    const len = dx * dx + dy * dy;
    const t = len ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len)) : 0;
    const d = Math.hypot(ax + t * dx, ay + t * dy);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  });
  return [...polygon.slice(0, best + 1), p, ...polygon.slice(best + 1)];
}

function LocationsTab({ setup, run }: { setup: Setup; run: Run }) {
  const [form, setForm] = useState<LocForm | null>(null);
  const [focus, setFocus] = useState<GeoPoint>({ latitude: 18.5204, longitude: 73.8567 });
  const overview = useMemo(() => fitView(setup.locations), [setup.locations]);
  const [locating, setLocating] = useState(false);
  const [fix, setFix] = useState<{ accuracy?: number; error?: string } | null>(null);
  const [history, setHistory] = useState<GeoPoint[][]>([]);

  const open = (l?: Location) => {
    setFix(null);
    setHistory([]);
    if (l) {
      setForm({
        id: l.id, name: l.name, shape: l.shape ?? 'circle', latitude: String(l.latitude), longitude: String(l.longitude),
        radiusMeters: String(l.shape === 'polygon' ? Math.round(Math.min(10000, Math.max(20, l.radiusMeters))) : l.radiusMeters), exitBufferMeters: String(l.exitBufferMeters),
        polygon: l.polygon ?? [], enabled: l.enabled !== false, photoRequired: l.photoRequired !== false,
        punchOutPhotoRequired: !!l.punchOutPhotoRequired, isDefault: !!l.isDefault,
      });
      setFocus({ latitude: l.latitude, longitude: l.longitude });
    } else {
      setForm({ ...emptyLoc, isDefault: setup.locations.length === 0 });
      setFocus(overview.center);
    }
  };

  const locate = () => {
    if (!navigator.geolocation) {
      setFix({ error: 'This browser cannot share its location.' });
      return;
    }
    setLocating(true);
    setFix(null);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setLocating(false);
        const pt = { latitude: p.coords.latitude, longitude: p.coords.longitude };
        setFocus(pt);
        setFix({ accuracy: Math.round(p.coords.accuracy) });
        setForm((f) => (f && f.shape === 'circle' ? { ...f, latitude: pt.latitude.toFixed(6), longitude: pt.longitude.toFixed(6) } : f));
      },
      (e) => {
        setLocating(false);
        setFix({ error: e.code === e.PERMISSION_DENIED ? 'Location access is blocked in this browser.' : 'Could not get your location. Try again or pick it on the map.' });
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  };

  const setShape = (shape: LocForm['shape']) => {
    const f = form;
    if (!f || f.shape === shape) return;
    setHistory([]);
    if (shape === 'polygon' && !f.polygon.length && f.latitude !== '' && f.longitude !== '') {
      const center = { latitude: Number(f.latitude), longitude: Number(f.longitude) };
      setFocus(center);
      setForm({ ...f, shape, polygon: squareAround(center, Number(f.radiusMeters) || 100) });
    } else if (shape === 'circle' && f.polygon.length >= 3) {
      const lat = f.polygon.reduce((n, p) => n + p.latitude, 0) / f.polygon.length;
      const lng = f.polygon.reduce((n, p) => n + p.longitude, 0) / f.polygon.length;
      setForm({ ...f, shape, latitude: lat.toFixed(6), longitude: lng.toFixed(6) });
    } else {
      setForm({ ...f, shape });
    }
  };

  const pick = (p: GeoPoint) => {
    if (form?.shape === 'polygon') setHistory((h) => [...h, form.polygon]);
    setForm((f) => {
      if (!f) return f;
      if (f.shape === 'polygon') return { ...f, polygon: insertCorner(f.polygon, p) };
      return { ...f, latitude: p.latitude.toFixed(6), longitude: p.longitude.toFixed(6) };
    });
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const body = {
      name: form.name.trim(),
      shape: form.shape,
      latitude: Number(form.latitude),
      longitude: Number(form.longitude),
      radiusMeters: Number(form.radiusMeters),
      exitBufferMeters: Number(form.exitBufferMeters),
      polygon: form.shape === 'polygon' ? form.polygon : undefined,
      enabled: form.enabled,
      photoRequired: form.photoRequired,
      punchOutPhotoRequired: form.punchOutPhotoRequired,
      isDefault: form.isDefault,
    };
    const ok = await run(
      () => (form.id ? api.put(`/attendance/locations/${form.id}`, body) : api.post('/attendance/locations', body)),
      'Location saved.',
    );
    if (ok) setForm(null);
  };

  const preview: Location[] =
    form && form.shape === 'circle' && form.latitude !== '' && form.longitude !== ''
      ? [{ id: 'draft', name: form.name || 'New location', latitude: Number(form.latitude), longitude: Number(form.longitude), radiusMeters: Number(form.radiusMeters) || 100, exitBufferMeters: 0 }]
      : [];

  return (
    <div className="space-y-5">
      {form ? (
        <form onSubmit={save} className={card}>
          <h2 className="mb-4 text-lg font-semibold">{form.id ? 'Edit location' : 'New location'}</h2>
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="space-y-3">
              <label className="block text-sm">Location name
                <input className={input} required maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </label>
              <fieldset className="text-sm">
                <legend className="mb-1">Geofence shape</legend>
                <div className="grid grid-cols-2 gap-2">
                  {([
                    ['circle', 'Circle', 'A centre point and a radius'],
                    ['polygon', 'Custom boundary', 'Draw the outline of the site'],
                  ] as const).map(([value, title, hint]) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={form.shape === value}
                      onClick={() => setShape(value)}
                      className={`rounded-lg border p-3 text-left ${form.shape === value ? 'border-indigo-600 bg-indigo-50 ring-1 ring-indigo-600 dark:bg-indigo-900/30' : 'border-slate-300 dark:border-slate-600'}`}
                    >
                      <span className="block font-medium">{title}</span>
                      <span className="block text-xs text-slate-500 dark:text-slate-400">{hint}</span>
                    </button>
                  ))}
                </div>
              </fieldset>
              {form.shape === 'circle' ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="text-sm">Latitude
                    <input className={input} type="number" step="any" min={-90} max={90} required value={form.latitude} onChange={(e) => setForm({ ...form, latitude: e.target.value })} />
                  </label>
                  <label className="text-sm">Longitude
                    <input className={input} type="number" step="any" min={-180} max={180} required value={form.longitude} onChange={(e) => setForm({ ...form, longitude: e.target.value })} />
                  </label>
                  <label className="text-sm">Radius (metres)
                    <input className={input} type="number" min={20} max={10000} required value={form.radiusMeters} onChange={(e) => setForm({ ...form, radiusMeters: e.target.value })} />
                  </label>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span>{form.polygon.length} points</span>
                  <button type="button" className={secondary} disabled={!history.length} onClick={() => {
                    setForm({ ...form, polygon: history[history.length - 1] });
                    setHistory(history.slice(0, -1));
                  }}>Undo</button>
                  <button type="button" className={secondary} disabled={!form.polygon.length} onClick={() => {
                    setHistory([...history, form.polygon]);
                    setForm({ ...form, polygon: [] });
                  }}>Clear</button>
                </div>
              )}
              <label className="block text-sm">Exit buffer (metres)
                <input className={input} type="number" min={0} max={1000} required value={form.exitBufferMeters} onChange={(e) => setForm({ ...form, exitBufferMeters: e.target.value })} />
                <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">Extra distance beyond the boundary before someone is counted as outside.</span>
              </label>
              {([
                ['enabled', 'Enabled'],
                ['photoRequired', 'Require a selfie at punch-in'],
                ['punchOutPhotoRequired', 'Require a selfie at punch-out'],
                ['isDefault', 'Default location for people without a visit plan'],
              ] as const).map(([k, text]) => (
                <label key={k} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.checked })} />
                  {text}
                </label>
              ))}
            </div>
            <div className="space-y-2">
              <GeoMap
                center={focus}
                locations={preview}
                draft={form.shape === 'polygon' ? form.polygon : []}
                onPick={pick}
                onMovePoint={(i, p) => setForm((f) => f && { ...f, polygon: f.polygon.map((q, j) => (j === i ? p : q)) })}
              />
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {form.shape === 'polygon'
                  ? 'Click the map to add corners around the site and drag a corner to adjust it. Drag elsewhere to move the map.'
                  : 'Click the map to place the centre. Drag to move the map.'}
              </p>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={secondary} disabled={locating} onClick={locate}>{locating ? 'Finding you…' : 'Use my current location'}</button>
                {preview.length > 0 && (
                  <button type="button" className={secondary} onClick={() => setFocus({ latitude: preview[0].latitude, longitude: preview[0].longitude })}>Centre map</button>
                )}
              </div>
              {fix?.error && <p role="alert" className="text-xs text-red-600 dark:text-red-400">{fix.error}</p>}
              {fix?.accuracy !== undefined && (
                <p className={`text-xs ${fix.accuracy > 50 ? 'text-amber-700 dark:text-amber-400' : 'text-slate-500 dark:text-slate-400'}`}>
                  Your browser estimates this position to within about {fix.accuracy} m.
                  {fix.accuracy > 50 ? ' Check the spot on the map and adjust it before saving.' : ''}
                </p>
              )}
            </div>
          </div>
          <div className="mt-5 flex gap-3">
            <button type="submit" className={primary}>Save location</button>
            <button type="button" className={secondary} onClick={() => setForm(null)}>Cancel</button>
          </div>
        </form>
      ) : (
        <div className={card}>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Locations</h2>
            <button className={primary} onClick={() => open()}>Add location</button>
          </div>
          {!setup.locations.length ? (
            <p className="text-sm text-slate-500">No locations yet. Add the places where people work or visit.</p>
          ) : (
            <>
              <GeoMap center={overview.center} zoom={overview.zoom} locations={setup.locations} height={280} />
              <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-700">
                {setup.locations.map((l) => (
                  <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div>
                      <div className="font-medium">{l.name}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {l.shape === 'polygon' ? `Polygon · ${l.polygon?.length ?? 0} points` : `Circle · ${l.radiusMeters} m`}
                        {l.isDefault ? ' · Default' : ''}{l.enabled === false ? ' · Disabled' : ''}{l.photoRequired ? ' · Punch-in selfie' : ''}{l.punchOutPhotoRequired ? ' · Punch-out selfie' : ''}
                      </div>
                    </div>
                    <div className="flex gap-4">
                      <button className={link} onClick={() => open(l)}>Edit</button>
                      <button className={danger} onClick={() => window.confirm(`Delete ${l.name}?`) && run(() => api.delete(`/attendance/locations/${l.id}`), 'Location deleted.')}>Delete</button>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function GroupsTab({ setup, run }: { setup: Setup; run: Run }) {
  const [form, setForm] = useState<(Omit<Group, 'id'> & { id?: string }) | null>(null);
  const names = new Map(setup.users.map((u) => [u.id, u.name]));
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const body = { name: form.name.trim(), memberIds: form.memberIds.filter((id) => names.has(id)) };
    if (await run(() => (form.id ? api.put(`/attendance/groups/${form.id}`, body) : api.post('/attendance/groups', body)), 'Group saved.')) setForm(null);
  };
  return (
    <div className={card}>
      {form ? (
        <form onSubmit={save} className="max-w-xl space-y-4">
          <h2 className="text-lg font-semibold">{form.id ? 'Edit group' : 'New group'}</h2>
          <label className="block text-sm">Group name
            <input className={input} required maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </label>
          <UserPicker label="Members" users={setup.users} value={form.memberIds} onChange={(memberIds) => setForm({ ...form, memberIds })} />
          <div className="flex gap-3">
            <button type="submit" className={primary}>Save group</button>
            <button type="button" className={secondary} onClick={() => setForm(null)}>Cancel</button>
          </div>
        </form>
      ) : (
        <>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Groups</h2>
            <button className={primary} onClick={() => setForm({ name: '', memberIds: [] })}>Add group</button>
          </div>
          {!setup.groups.length && <p className="text-sm text-slate-500">No groups yet. Group people who share the same locations or visit routine.</p>}
          <ul className="divide-y divide-slate-100 dark:divide-slate-700">
            {setup.groups.map((g) => (
              <li key={g.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <div className="font-medium">{g.name}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {g.memberIds.length ? g.memberIds.map((id) => names.get(id) ?? 'Inactive user').join(', ') : 'No members'}
                  </div>
                </div>
                <div className="flex gap-4">
                  <button className={link} onClick={() => setForm({ ...g })}>Edit</button>
                  <button className={danger} onClick={() => window.confirm(`Delete ${g.name}?`) && run(() => api.delete(`/attendance/groups/${g.id}`), 'Group deleted.')}>Delete</button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

type PlanForm = Omit<Plan, 'id'> & { id?: string };
const newStop = (locationId = ''): Stop => ({ locationId, startTime: null, endTime: null, minStayMinutes: 0, strictWindow: false });

function scheduleText(p: Plan) {
  if (p.scheduleType === 'once') return `Once on ${p.startDate}`;
  const base = p.scheduleType === 'weekly' ? `Every ${[...p.weekdays].sort().map((d) => WEEKDAYS[d]).join(', ')}` : 'Every day';
  return `${base}${p.startDate ? ` from ${p.startDate}` : ''}${p.endDate ? ` until ${p.endDate}` : ''}`;
}

function PlansTab({ setup, run }: { setup: Setup; run: Run }) {
  const [form, setForm] = useState<PlanForm | null>(null);
  const [skip, setSkip] = useState('');
  const [previewUser, setPreviewUser] = useState('');
  const [previewDay, setPreviewDay] = useState(today);
  const [preview, setPreview] = useState<DayPlan | null>(null);
  const locName = new Map(setup.locations.map((l) => [l.id, l.name]));
  const userName = new Map(setup.users.map((u) => [u.id, u.name]));
  const groupName = new Map(setup.groups.map((g) => [g.id, g.name]));

  useEffect(() => {
    if (!previewUser) return setPreview(null);
    let off = false;
    api.get('/attendance/plan', { params: { userId: previewUser, day: previewDay } })
      .then(({ data }) => !off && setPreview(data.plan))
      .catch(() => !off && setPreview(null));
    return () => { off = true; };
  }, [previewUser, previewDay, setup]);

  const create = () =>
    setForm({
      name: '', enabled: true, mode: 'all', scheduleType: 'weekly', startDate: today(), endDate: null,
      weekdays: [1, 2, 3, 4, 5], skipDates: [], groupIds: [], userIds: [], allUsers: false, replaceGroupPlans: false,
      stops: [newStop(setup.locations[0]?.id)],
    });

  const setStop = (i: number, patch: Partial<Stop>) =>
    setForm((f) => f && { ...f, stops: f.stops.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  const move = (i: number, d: number) =>
    setForm((f) => {
      if (!f) return f;
      const stops = [...f.stops];
      [stops[i], stops[i + d]] = [stops[i + d], stops[i]];
      return { ...f, stops };
    });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const { id, ...body } = form;
    body.userIds = body.userIds.filter((u) => userName.has(u));
    if (await run(() => (id ? api.put(`/attendance/plans/${id}`, body) : api.post('/attendance/plans', body)), 'Visit plan saved.')) setForm(null);
  };

  if (form) {
    return (
      <form onSubmit={save} className={`${card} space-y-5`}>
        <h2 className="text-lg font-semibold">{form.id ? 'Edit visit plan' : 'New visit plan'}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm">Plan name
            <input className={input} required maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </label>
          <label className="text-sm">How locations are visited
            <select className={input} value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value as PlanMode })}>
              {(Object.keys(modeLabels) as PlanMode[]).map((m) => <option key={m} value={m}>{modeLabels[m]}</option>)}
            </select>
          </label>
          <label className="text-sm">Schedule
            <select className={input} value={form.scheduleType} onChange={(e) => setForm({ ...form, scheduleType: e.target.value as Plan['scheduleType'] })}>
              <option value="always">Every day</option>
              <option value="weekly">Weekly routine</option>
              <option value="once">One-time visit</option>
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm">{form.scheduleType === 'once' ? 'Visit date' : 'Starts'}
              <input className={input} type="date" required={form.scheduleType === 'once'} value={form.startDate ?? ''} onChange={(e) => setForm({ ...form, startDate: e.target.value || null })} />
            </label>
            {form.scheduleType !== 'once' && (
              <label className="text-sm">Ends (optional)
                <input className={input} type="date" value={form.endDate ?? ''} onChange={(e) => setForm({ ...form, endDate: e.target.value || null })} />
              </label>
            )}
          </div>
        </div>

        {form.scheduleType === 'weekly' && (
          <fieldset className="flex flex-wrap gap-2 text-sm">
            <legend className="mb-2">Repeat on</legend>
            {WEEKDAYS.map((d, i) => (
              <label key={d} className={`cursor-pointer rounded-lg border px-3 py-1.5 ${form.weekdays.includes(i) ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-200' : 'border-slate-300 dark:border-slate-600'}`}>
                <input type="checkbox" className="sr-only" checked={form.weekdays.includes(i)}
                  onChange={(e) => setForm({ ...form, weekdays: e.target.checked ? [...form.weekdays, i] : form.weekdays.filter((x) => x !== i) })} />
                {d}
              </label>
            ))}
          </fieldset>
        )}

        {form.scheduleType !== 'once' && (
          <div className="text-sm">
            <div>Skip these dates</div>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              {form.skipDates.map((d) => (
                <button type="button" key={d} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs dark:bg-slate-700"
                  onClick={() => setForm({ ...form, skipDates: form.skipDates.filter((x) => x !== d) })}>{d} ×</button>
              ))}
              <input type="date" aria-label="Date to skip" className="rounded-lg border border-slate-300 bg-white px-2 py-1 dark:border-slate-600 dark:bg-slate-700" value={skip} onChange={(e) => setSkip(e.target.value)} />
              <button type="button" className={link} disabled={!skip} onClick={() => { setForm({ ...form, skipDates: [...new Set([...form.skipDates, skip])].sort() }); setSkip(''); }}>Add skip date</button>
            </div>
          </div>
        )}

        <div>
          <h3 className="mb-2 font-semibold">Locations to visit</h3>
          <div className="space-y-3">
            {form.stops.map((s, i) => (
              <div key={i} className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="text-sm">Stop {i + 1}
                    <select className={input} required value={s.locationId} onChange={(e) => setStop(i, { locationId: e.target.value })}>
                      <option value="">Choose location</option>
                      {setup.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                    </select>
                  </label>
                  <label className="text-sm">From
                    <input className={input} type="time" value={s.startTime ?? ''} onChange={(e) => setStop(i, { startTime: e.target.value || null })} />
                  </label>
                  <label className="text-sm">Until
                    <input className={input} type="time" value={s.endTime ?? ''} onChange={(e) => setStop(i, { endTime: e.target.value || null })} />
                  </label>
                  <label className="text-sm">Minimum stay (min)
                    <input className={input} type="number" min={0} max={960} value={s.minStayMinutes} onChange={(e) => setStop(i, { minStayMinutes: Number(e.target.value) || 0 })} />
                  </label>
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-3 text-sm">
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={s.strictWindow} disabled={!s.startTime && !s.endTime} onChange={(e) => setStop(i, { strictWindow: e.target.checked })} />
                    Count only time inside this window
                  </label>
                  <div className="flex gap-4">
                    {i > 0 && <button type="button" className={link} onClick={() => move(i, -1)}>Move up</button>}
                    {i < form.stops.length - 1 && <button type="button" className={link} onClick={() => move(i, 1)}>Move down</button>}
                    {form.stops.length > 1 && <button type="button" className={danger} onClick={() => setForm({ ...form, stops: form.stops.filter((_, j) => j !== i) })}>Remove</button>}
                  </div>
                </div>
              </div>
            ))}
          </div>
          <button type="button" className={`${secondary} mt-3`} onClick={() => setForm({ ...form, stops: [...form.stops, newStop()] })}>Add stop</button>
        </div>

        <div>
          <h3 className="mb-2 font-semibold">Assigned to</h3>
          <label className="mb-3 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.allUsers} onChange={(e) => setForm({ ...form, allUsers: e.target.checked })} />
            Everyone in the organization
          </label>
          <div className="grid gap-4 md:grid-cols-2">
            <fieldset className="text-sm">
              <legend className="mb-1">Groups</legend>
              {!setup.groups.length && <p className="text-xs text-slate-500">Create a group first to assign one here.</p>}
              {setup.groups.map((g) => (
                <label key={g.id} className="flex items-center gap-2 py-1">
                  <input type="checkbox" checked={form.groupIds.includes(g.id)}
                    onChange={(e) => setForm({ ...form, groupIds: e.target.checked ? [...form.groupIds, g.id] : form.groupIds.filter((x) => x !== g.id) })} />
                  {g.name} <span className="text-xs text-slate-500">({g.memberIds.length})</span>
                </label>
              ))}
            </fieldset>
            <div className="space-y-2">
              <UserPicker label="Individual users" users={setup.users} value={form.userIds} onChange={(userIds) => setForm({ ...form, userIds })} />
              {form.userIds.length > 0 && (
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={form.replaceGroupPlans} onChange={(e) => setForm({ ...form, replaceGroupPlans: e.target.checked })} />
                  Replace these users' group plans on the days this plan runs
                </label>
              )}
            </div>
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.enabled} onChange={(e) => setForm({ ...form, enabled: e.target.checked })} />
          Plan is active
        </label>
        <div className="flex gap-3">
          <button type="submit" className={primary}>Save plan</button>
          <button type="button" className={secondary} onClick={() => setForm(null)}>Cancel</button>
        </div>
      </form>
    );
  }

  return (
    <div className="space-y-5">
      <div className={card}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Visit plans</h2>
          <button className={primary} disabled={!setup.locations.length} onClick={create}>Add visit plan</button>
        </div>
        {!setup.locations.length && <p className="text-sm text-slate-500">Add a location before creating a visit plan.</p>}
        {setup.locations.length > 0 && !setup.plans.length && <p className="text-sm text-slate-500">No visit plans yet.</p>}
        <ul className="divide-y divide-slate-100 dark:divide-slate-700">
          {setup.plans.map((p) => {
            const who = [
              ...(p.allUsers ? ['Everyone'] : []),
              ...p.groupIds.map((g) => groupName.get(g) ?? 'Removed group'),
              ...p.userIds.map((u) => userName.get(u) ?? 'Inactive user'),
            ];
            return (
              <li key={p.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                <div className="min-w-0">
                  <div className="font-medium">{p.name}{!p.enabled && <span className="ml-2 text-xs text-slate-500">Inactive</span>}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">{scheduleText(p)} · {modeLabels[p.mode]}</div>
                  <div className="mt-1 text-sm">
                    {p.stops.map((s) => `${locName.get(s.locationId) ?? 'Removed location'}${s.startTime || s.endTime ? ` (${windowText(s)})` : ''}`).join(p.mode === 'sequence' ? ' → ' : ', ')}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">For {who.join(', ')}</div>
                </div>
                <div className="flex gap-4">
                  <button className={link} onClick={() => setForm({ ...p, stops: p.stops.map((s) => ({ ...s })) })}>Edit</button>
                  <button className={danger} onClick={() => window.confirm(`Delete ${p.name}?`) && run(() => api.delete(`/attendance/plans/${p.id}`), 'Visit plan deleted.')}>Delete</button>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <div className={card}>
        <h2 className="mb-3 text-lg font-semibold">Check a person's schedule</h2>
        <div className="mb-4 flex flex-wrap gap-3">
          <label className="text-sm">Person
            <select className={input} value={previewUser} onChange={(e) => setPreviewUser(e.target.value)}>
              <option value="">Choose a person</option>
              {setup.users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          </label>
          <label className="text-sm">Schedule date
            <input className={input} type="date" value={previewDay} onChange={(e) => e.target.value && setPreviewDay(e.target.value)} />
          </label>
        </div>
        {preview && <PlanPreview plan={preview} />}
      </div>
    </div>
  );
}

type Run = (fn: () => Promise<unknown>, message: string) => Promise<boolean>;

export default function AttendanceSetup({ tab }: { tab: 'locations' | 'groups' | 'plans' }) {
  const [setup, setSetup] = useState<Setup | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/attendance/setup');
      setSetup(data);
    } catch (e) {
      setError(errorText(e));
    }
  }, []);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { setError(null); setMessage(null); }, [tab]);

  const run: Run = async (fn, text) => {
    setError(null);
    setMessage(null);
    try {
      await fn();
      await load();
      setMessage(text);
      return true;
    } catch (e) {
      setError(errorText(e));
      return false;
    }
  };

  return (
    <div className="space-y-4">
      {error && <div role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">{error}</div>}
      {message && <div className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">{message}</div>}
      {!setup ? (
        !error && <p className="text-sm text-slate-500">Loading…</p>
      ) : tab === 'locations' ? (
        <LocationsTab setup={setup} run={run} />
      ) : tab === 'groups' ? (
        <GroupsTab setup={setup} run={run} />
      ) : (
        <PlansTab setup={setup} run={run} />
      )}
    </div>
  );
}
