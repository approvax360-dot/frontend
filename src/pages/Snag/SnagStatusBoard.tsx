import { useMemo, useState } from 'react';
import { ENTITY_TYPES, floorRank } from './SnagHeatMap';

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

const CHIP_ROW =
  '-mx-3 flex items-center gap-1.5 overflow-x-auto px-3 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0';

const STATUS_NAME: Record<string, string> = { red: 'Needs denage', blue: 'In progress', green: 'Done', slate: 'No snags' };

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

  const floors = useMemo(() => {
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
      <div className={CHIP_ROW}>
        <button
          type="button"
          onClick={() => setWorkfront('all')}
          className={`shrink-0 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold sm:py-1 ${
            workfront === 'all' ? 'border-ink-primary bg-ink-primary text-surface' : 'border-border-subtle text-ink-secondary hover:bg-surface-raised'
          }`}
        >
          All workfronts · {units.length}
        </button>
        {workfrontTabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setWorkfront(t.key)}
            className={`shrink-0 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold sm:py-1 ${
              workfront === t.key ? 'border-primary bg-primary text-white' : 'border-border-subtle text-ink-secondary hover:bg-surface-raised'
            }`}
          >
            {typeName(t.key)} · {t.units}
            <span className={workfront === t.key ? 'text-white/80' : 'text-ink-caption'}> ({t.open} open)</span>
          </button>
        ))}
        {multiTower && (
          <select
            className="ml-auto shrink-0 rounded-lg border border-border-subtle bg-surface-raised px-2.5 py-1.5 text-xs sm:py-1"
            value={tower}
            onChange={(e) => setTower(e.target.value)}
          >
            <option value="all">All towers</option>
            {towers.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        )}
      </div>

      {hasFloors && (
        <div className={CHIP_ROW}>
          <span className="mr-1 shrink-0 text-[11px] font-semibold uppercase tracking-wide text-ink-caption">Floor</span>
          <button
            type="button"
            onClick={() => setFloorFilter(null)}
            className={`shrink-0 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold sm:py-1 ${
              activeFloor === null ? 'border-ink-primary bg-ink-primary text-surface' : 'border-border-subtle text-ink-secondary hover:bg-surface-raised'
            }`}
          >
            All floors
          </button>
          {floorTabs.map((f) => (
            <button
              key={f.floor || '_none'}
              type="button"
              onClick={() => setFloorFilter(f.floor)}
              className={`shrink-0 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold sm:py-1 ${
                activeFloor === f.floor ? 'border-primary bg-primary text-white' : 'border-border-subtle text-ink-secondary hover:bg-surface-raised'
              }`}
            >
              {floorText(f.floor)} · {f.units}
              <span className={activeFloor === f.floor ? 'text-white/80' : 'text-ink-caption'}> ({f.open} open)</span>
            </button>
          ))}
        </div>
      )}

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

      <div className="rounded-xl border border-border-subtle bg-surface-raised p-3">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-caption">
          Floor-wise distribution{workfront !== 'all' ? ` · ${typeName(workfront)}` : ''}
        </p>
        <div className="space-y-1">
          {floors.map((f) => {
            const bar = f.open > 0 ? BAR[Math.max(0, levelFor(Math.ceil(f.open / Math.max(1, f.units.length))))] : '';
            return (
              <div key={f.key} className="flex items-center gap-2 text-xs">
                <span className="w-20 shrink-0 truncate font-medium text-ink-primary sm:w-32" title={floorLabel(f)}>
                  {floorLabel(f)}
                </span>
                <div className="h-3 flex-1 overflow-hidden rounded bg-surface">
                  <div className={`h-full rounded ${bar}`} style={{ width: `${(f.open / maxFloorOpen) * 100}%` }} />
                </div>
                <span className="shrink-0 text-right text-ink-secondary sm:w-40">
                  <strong className="text-ink-primary">{f.open}</strong>
                  <span className="hidden sm:inline"> open</span> / {f.total}
                  {f.overdue ? (
                    <span className="text-red-600">
                      {' '}
                      · {f.overdue}
                      <span className="hidden sm:inline"> overdue</span>
                      <span className="sm:hidden">!</span>
                    </span>
                  ) : null}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {floors.map((f) => (
        <section key={f.key} className="rounded-xl border border-border-subtle bg-surface-raised/40 p-3">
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
