import { useMemo, useState } from 'react';
import { ENTITY_TYPES, floorRank } from './SnagHeatMap';
import SnagDrawer from './SnagDrawer';

export type StatusBoardUnit = {
  id: string;
  name: string;
  type: string;
  statusColor: 'green' | 'blue' | 'red' | 'slate';
  openCount: number;
  overdueCount?: number;
  totalCount: number;
  sortOrder?: number;
  towerId?: string | null;
  towerName?: string | null;
  floorName?: string | null;
};

/** Pending count → light / medium / dark shade of the card's status colour. */
const LEVELS = [
  { min: 1, max: 2, label: '1–2 pending' },
  { min: 3, max: 9, label: '3–9 pending' },
  { min: 10, max: Infinity, label: '10+ pending' },
];
const levelFor = (pending: number) => (pending <= 0 ? -1 : LEVELS.findIndex((l) => pending >= l.min && pending <= l.max));

const CARD: Record<'red' | 'blue', string[]> = {
  red: [
    'bg-rose-100 border-rose-300 text-rose-950',
    'bg-rose-400 border-rose-500 text-white',
    'bg-rose-700 border-rose-800 text-white',
  ],
  blue: [
    'bg-sky-100 border-sky-300 text-sky-950',
    'bg-sky-400 border-sky-500 text-white',
    'bg-sky-700 border-sky-800 text-white',
  ],
};
const DONE_CARD = 'bg-emerald-100 border-emerald-300 text-emerald-950';
const EMPTY_CARD = 'bg-surface border-border-subtle text-ink-primary';

function cardClass(u: StatusBoardUnit): string {
  const level = levelFor(u.openCount);
  if (level < 0) return u.totalCount > 0 ? DONE_CARD : EMPTY_CARD;
  const family = u.statusColor === 'blue' ? 'blue' : 'red';
  return CARD[family][level];
}

const BAR = ['bg-rose-300', 'bg-rose-500', 'bg-rose-700'];

const SELECT =
  'w-full rounded-lg border border-border-subtle bg-surface-raised px-2.5 py-2 text-sm font-normal normal-case tracking-normal text-ink-primary sm:w-auto sm:min-w-[11rem]';

const STATUS_NAME: Record<string, string> = { red: 'Needs denage', blue: 'In progress', green: 'Done', slate: 'No snags' };
const STATUS_ORDER = ['red', 'blue', 'green', 'slate'] as const;
const STATUS_FILL: Record<string, string> = { red: 'bg-rose-500', blue: 'bg-sky-500', green: 'bg-emerald-500', slate: 'bg-slate-300' };
const STATUS_HEX: Record<string, string> = { red: '#f43f5e', blue: '#0ea5e9', green: '#10b981', slate: '#cbd5e1' };

type FloorGroup = {
  key: string;
  tower: string;
  floor: string;
  units: StatusBoardUnit[];
  open: number;
  total: number;
  overdue: number;
};

/** Drawer content: totals, units by status (donut), snags per floor, unit status per floor. */
function FloorDistribution({
  floors,
  floorLabel,
  maxFloorOpen,
}: {
  floors: FloorGroup[];
  floorLabel: (f: { tower: string; floor: string }) => string;
  maxFloorOpen: number;
}) {
  const all = floors.flatMap((f) => f.units);
  const total = floors.reduce((s, f) => s + f.total, 0);
  const open = floors.reduce((s, f) => s + f.open, 0);
  const overdue = floors.reduce((s, f) => s + f.overdue, 0);
  const byStatus = STATUS_ORDER.map((c) => ({ color: c, count: all.filter((u) => u.statusColor === c).length }));
  let acc = 0;
  const donut = all.length
    ? `conic-gradient(${byStatus
        .filter((s) => s.count)
        .map((s) => {
          const from = (acc / all.length) * 360;
          acc += s.count;
          return `${STATUS_HEX[s.color]} ${from}deg ${(acc / all.length) * 360}deg`;
        })
        .join(', ')})`
    : '#e2e8f0';
  const maxTotal = Math.max(1, ...floors.map((f) => f.total));

  if (!floors.length) return <p className="text-sm text-ink-secondary">No units match the filters.</p>;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          { label: 'Units', value: all.length, cls: 'text-ink-primary' },
          { label: 'Open snags', value: open, cls: 'text-rose-600' },
          { label: 'Closed snags', value: total - open, cls: 'text-emerald-600' },
          { label: 'Overdue', value: overdue, cls: 'text-red-700' },
        ].map((t) => (
          <div key={t.label} className="rounded-xl border border-border-subtle bg-surface p-3">
            <p className="text-[11px] uppercase tracking-wide text-ink-caption">{t.label}</p>
            <p className={`text-xl font-semibold ${t.cls}`}>{t.value.toLocaleString()}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-col items-center gap-4 rounded-xl border border-border-subtle bg-surface p-3 sm:flex-row">
        <div className="relative h-32 w-32 shrink-0 rounded-full" style={{ background: donut }}>
          <div className="absolute inset-5 flex flex-col items-center justify-center rounded-full bg-surface">
            <span className="text-lg font-semibold text-ink-primary">{total ? Math.round(((total - open) / total) * 100) : 0}%</span>
            <span className="text-[10px] text-ink-caption">snags closed</span>
          </div>
        </div>
        <div className="grid w-full gap-1.5 text-xs">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-caption">Units by status</p>
          {byStatus.map((s) => (
            <div key={s.color} className="flex items-center gap-2">
              <span className={`h-3 w-3 rounded-sm ${STATUS_FILL[s.color]}`} />
              <span className="flex-1 text-ink-secondary">{STATUS_NAME[s.color]}</span>
              <strong className="text-ink-primary">{s.count}</strong>
              <span className="w-10 text-right text-ink-caption">{all.length ? Math.round((s.count / all.length) * 100) : 0}%</span>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-border-subtle bg-surface p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-caption">Snags per floor</p>
          <span className="flex items-center gap-3 text-[11px] text-ink-caption">
            <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-rose-500" /> Open</span>
            <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-emerald-400" /> Closed</span>
          </span>
        </div>
        <div className="space-y-1.5">
          {floors.map((f) => (
            <div key={f.key} className="flex items-center gap-2 text-xs">
              <span className="w-24 shrink-0 truncate font-medium text-ink-primary sm:w-32" title={floorLabel(f)}>
                {floorLabel(f)}
              </span>
              <div className="flex h-3.5 flex-1 overflow-hidden rounded bg-surface-raised">
                <div
                  className={f.open ? BAR[Math.max(0, levelFor(Math.ceil(f.open / Math.max(1, f.units.length))))] : ''}
                  style={{ width: `${(f.open / maxTotal) * 100}%` }}
                />
                <div className="bg-emerald-400" style={{ width: `${((f.total - f.open) / maxTotal) * 100}%` }} />
              </div>
              <span className="w-24 shrink-0 text-right text-ink-secondary">
                <strong className="text-ink-primary">{f.open}</strong> / {f.total}
                {f.overdue ? <span className="text-red-600"> · {f.overdue}!</span> : null}
              </span>
            </div>
          ))}
        </div>
        {maxFloorOpen > 1 && (
          <p className="mt-2 text-[11px] text-ink-caption">Darker red = more open snags per unit. ! = overdue.</p>
        )}
      </div>

      <div className="rounded-xl border border-border-subtle bg-surface p-3">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-caption">Unit status per floor</p>
        <div className="space-y-1.5">
          {floors.map((f) => (
            <div key={f.key} className="flex items-center gap-2 text-xs">
              <span className="w-24 shrink-0 truncate font-medium text-ink-primary sm:w-32" title={floorLabel(f)}>
                {floorLabel(f)}
              </span>
              <div className="flex h-3.5 flex-1 overflow-hidden rounded bg-surface-raised">
                {STATUS_ORDER.map((c) => {
                  const n = f.units.filter((u) => u.statusColor === c).length;
                  return n ? (
                    <div key={c} className={STATUS_FILL[c]} style={{ width: `${(n / f.units.length) * 100}%` }} title={`${STATUS_NAME[c]}: ${n}`} />
                  ) : null;
                })}
              </div>
              <span className="w-24 shrink-0 text-right text-ink-secondary">{f.units.length} units</span>
            </div>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-ink-caption">
          {STATUS_ORDER.map((c) => (
            <span key={c} className="flex items-center gap-1">
              <span className={`h-2.5 w-2.5 rounded-sm ${STATUS_FILL[c]}`} /> {STATUS_NAME[c]}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Office 101 → 1, A-1203 → 12, 005 → Ground; used when the unit has no floor set. */
function floorFromName(name: string): string {
  const digits = name.match(/(\d{3,4})\s*$/)?.[1];
  if (!digits) return '';
  const floor = Math.floor(Number(digits) / 100);
  return floor === 0 ? 'Ground' : String(floor);
}

const floorOf = (u: StatusBoardUnit) => u.floorName || floorFromName(u.name);
const floorText = (floor: string) => (floor ? (/^-?\d+$/.test(floor) ? `Floor ${floor}` : floor) : 'Floor not set');

const SnagStatusBoard = ({
  units,
  workfronts,
  onOpen,
}: {
  units: StatusBoardUnit[];
  workfronts: { key: string; name: string }[];
  onOpen: (id: string) => void;
}) => {
  const [workfront, setWorkfront] = useState<string>('all');
  const [tower, setTower] = useState<string>('all');
  const [floorFilter, setFloorFilter] = useState<string | null>(null);
  const [showDistribution, setShowDistribution] = useState(false);

  const typeName = (type: string) =>
    workfronts.find((w) => w.key === type)?.name || ENTITY_TYPES.find((t) => t.key === type)?.label || type;

  const workfrontTabs = useMemo(() => {
    const counts = new Map<string, { units: number; open: number }>();
    for (const u of units) {
      const c = counts.get(u.type) || { units: 0, open: 0 };
      c.units += 1;
      c.open += u.openCount;
      counts.set(u.type, c);
    }
    const ordered = [...workfronts.map((w) => w.key).filter((k) => counts.has(k)), ...[...counts.keys()].filter((k) => !workfronts.some((w) => w.key === k))];
    return ordered.map((key) => ({ key, ...counts.get(key)! }));
  }, [units, workfronts]);

  const towers = useMemo(() => {
    const map = new Map<string, string>();
    for (const u of units) map.set(u.towerId || '_none', u.towerName || 'No tower');
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1], undefined, { numeric: true }));
  }, [units]);

  const inWorkfront = useMemo(
    () => units.filter((u) => (workfront === 'all' || u.type === workfront) && (tower === 'all' || (u.towerId || '_none') === tower)),
    [units, workfront, tower],
  );

  const floorTabs = useMemo(() => {
    const counts = new Map<string, { units: number; open: number }>();
    for (const u of inWorkfront) {
      const f = floorOf(u);
      const c = counts.get(f) || { units: 0, open: 0 };
      c.units += 1;
      c.open += u.openCount;
      counts.set(f, c);
    }
    return [...counts.entries()]
      .sort((a, b) => floorRank(a[0]) - floorRank(b[0]))
      .map(([floor, c]) => ({ floor, ...c }));
  }, [inWorkfront]);
  const hasFloors = floorTabs.some((f) => f.floor);
  const activeFloor = floorTabs.some((f) => f.floor === floorFilter) ? floorFilter : null;

  const visible = useMemo(
    () => (activeFloor === null ? inWorkfront : inWorkfront.filter((u) => floorOf(u) === activeFloor)),
    [inWorkfront, activeFloor],
  );

  const floors = useMemo((): FloorGroup[] => {
    const map = new Map<string, { key: string; tower: string; floor: string; units: StatusBoardUnit[] }>();
    for (const u of visible) {
      const floor = floorOf(u);
      const key = `${u.towerId || '_none'}::${floor}`;
      if (!map.has(key)) map.set(key, { key, tower: u.towerName || '', floor, units: [] });
      map.get(key)!.units.push(u);
    }
    return [...map.values()]
      .map((f) => ({
        ...f,
        units: f.units.sort(
          (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.name.localeCompare(b.name, undefined, { numeric: true }),
        ),
        open: f.units.reduce((s, u) => s + u.openCount, 0),
        total: f.units.reduce((s, u) => s + u.totalCount, 0),
        overdue: f.units.reduce((s, u) => s + (u.overdueCount ?? 0), 0),
      }))
      .sort((a, b) => a.tower.localeCompare(b.tower, undefined, { numeric: true }) || floorRank(b.floor) - floorRank(a.floor));
  }, [visible]);

  const maxFloorOpen = Math.max(1, ...floors.map((f) => f.open));
  const multiTower = towers.length > 1;
  const floorLabel = (f: { tower: string; floor: string }) =>
    `${multiTower && f.tower ? `${f.tower} · ` : ''}${floorText(f.floor)}`;

  if (units.length === 0) {
    return <p className="text-sm text-ink-secondary">No units yet. Upload a snag list or add units in Setup.</p>;
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-end">
        <label className="grid gap-1 text-[11px] font-semibold uppercase tracking-wide text-ink-caption">
          Workfront
          <select
            className={SELECT}
            value={workfront}
            onChange={(e) => {
              setWorkfront(e.target.value);
              setFloorFilter(null);
            }}
          >
            <option value="all">All workfronts · {units.length}</option>
            {workfrontTabs.map((t) => (
              <option key={t.key} value={t.key}>
                {typeName(t.key)} · {t.units} ({t.open} open)
              </option>
            ))}
          </select>
        </label>
        {hasFloors && (
          <label className="grid gap-1 text-[11px] font-semibold uppercase tracking-wide text-ink-caption">
            Floor
            <select className={SELECT} value={activeFloor ?? '__all'} onChange={(e) => setFloorFilter(e.target.value === '__all' ? null : e.target.value)}>
              <option value="__all">All floors</option>
              {floorTabs.map((f) => (
                <option key={f.floor || '_none'} value={f.floor}>
                  {floorText(f.floor)} · {f.units} ({f.open} open)
                </option>
              ))}
            </select>
          </label>
        )}
        {multiTower && (
          <label className="grid gap-1 text-[11px] font-semibold uppercase tracking-wide text-ink-caption">
            Tower
            <select className={SELECT} value={tower} onChange={(e) => setTower(e.target.value)}>
              <option value="all">All towers</option>
              {towers.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        )}
        <button
          type="button"
          onClick={() => setShowDistribution(true)}
          className="col-span-2 rounded-lg border border-primary px-3 py-2 text-sm font-medium text-primary hover:bg-primary/5 sm:col-span-1 sm:ml-auto"
        >
          Floor-wise distribution
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-ink-caption">
        {(['red', 'blue'] as const).map((color) => (
          <span key={color} className="flex items-center gap-1">
            <span className="mr-1 font-semibold">{STATUS_NAME[color]}</span>
            {LEVELS.map((level, i) => (
              <span key={level.label} className={`rounded border px-2 py-0.5 font-semibold ${CARD[color][i]}`}>
                {level.label.replace(' pending', '')}
              </span>
            ))}
          </span>
        ))}
        <span className={`rounded border px-2 py-0.5 font-semibold ${DONE_CARD}`}>Done</span>
        <span className={`rounded border px-2 py-0.5 ${EMPTY_CARD}`}>No snags</span>
        <span>Darker = more pending snags</span>
      </div>

      <SnagDrawer
        open={showDistribution}
        title={`Floor-wise distribution${workfront !== 'all' ? ` · ${typeName(workfront)}` : ''}${activeFloor !== null ? ` · ${floorText(activeFloor)}` : ''}`}
        onClose={() => setShowDistribution(false)}
        wide
      >
        <FloorDistribution floors={floors} floorLabel={floorLabel} maxFloorOpen={maxFloorOpen} />
      </SnagDrawer>

      {floors.map((f) => (
        <section
          key={f.key}
          className="rounded-xl border border-border-subtle bg-surface-raised/40 p-3"
          style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 220px' }}
        >
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-primary">{floorLabel(f)}</h3>
            <span className="text-[11px] text-ink-caption">
              {f.units.length} units · {f.open} open / {f.total}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {f.units.map((u) => {
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => onOpen(u.id)}
                  title={`${typeName(u.type)}: ${u.name} · ${STATUS_NAME[u.statusColor] || ''} · ${u.openCount} open · ${u.totalCount} total`}
                  className={`rounded-xl border px-3 py-2.5 text-left transition hover:brightness-95 hover:shadow ${cardClass(u)}`}
                >
                  <div className="truncate font-semibold">{u.name}</div>
                  <div className="mt-0.5 text-[11px] opacity-80">
                    {u.openCount} open · {u.totalCount} total
                    {u.overdueCount ? ` · ${u.overdueCount} overdue` : ''}
                  </div>
                  {workfront === 'all' && <div className="mt-0.5 truncate text-[10px] uppercase tracking-wide opacity-70">{typeName(u.type)}</div>}
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
};

export default SnagStatusBoard;
