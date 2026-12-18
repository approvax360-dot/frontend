import { useMemo, useState } from 'react';

export type HeatMapEntity = {
  id: string;
  name: string;
  type: string;
  sortOrder?: number;
  towerId?: string | null;
  towerName?: string | null;
  floorName?: string | null;
  openCount: number;
  openCivil?: number;
  openMep?: number;
  overdueCount?: number;
  totalCount: number;
};

export const ENTITY_TYPES: { key: string; label: string; short: string }[] = [
  { key: 'unit', label: 'Units', short: 'U' },
  { key: 'lobby', label: 'Lobbies', short: 'L' },
  { key: 'refuge', label: 'Refuge areas', short: 'R' },
  { key: 'staircase', label: 'Staircases', short: 'S' },
  { key: 'lift', label: 'Lifts', short: 'LF' },
  { key: 'corridor', label: 'Corridors', short: 'C' },
  { key: 'terrace', label: 'Terrace', short: 'T' },
  { key: 'parking', label: 'Parking', short: 'P' },
  { key: 'utility', label: 'Utility', short: 'UT' },
  { key: 'amenity', label: 'Amenities', short: 'AM' },
  { key: 'area', label: 'Other areas', short: 'A' },
];

const HEAT_SCALE: { min: number; max: number; label: string; className: string }[] = [
  { min: 1, max: 2, label: '1–2', className: 'bg-blue-100 text-blue-900 border-blue-200' },
  { min: 3, max: 5, label: '3–5', className: 'bg-blue-300 text-blue-950 border-blue-400' },
  { min: 6, max: 10, label: '6–10', className: 'bg-blue-600 text-white border-blue-700' },
  { min: 11, max: 20, label: '11–20', className: 'bg-rose-400 text-white border-rose-500' },
  { min: 21, max: 40, label: '21–40', className: 'bg-red-600 text-white border-red-700' },
  { min: 41, max: Infinity, label: '41+', className: 'bg-red-900 text-white border-red-950' },
];
const NO_SNAGS = 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700';
const ALL_CLEAR = 'bg-emerald-100 text-emerald-900 border-emerald-300';

function heatClass(pending: number, total: number): string {
  if (pending <= 0) return total > 0 ? ALL_CLEAR : NO_SNAGS;
  return HEAT_SCALE.find((s) => pending >= s.min && pending <= s.max)?.className || HEAT_SCALE[HEAT_SCALE.length - 1].className;
}

/** Higher floors first; basements at the bottom. */
export function floorRank(name: string | null | undefined): number {
  if (!name) return 10000;
  const v = name.trim().toLowerCase();
  if (/terrace|roof/.test(v)) return 5000;
  if (/^(g|gf|ground)\b/.test(v) || v === 'ground floor') return 0;
  if (/stilt/.test(v)) return 0.3;
  if (/podium/.test(v)) return 0.6;
  const basement = v.match(/^(?:b|basement)\s*-?\s*(\d+)?$/);
  if (basement) return -Number(basement[1] || 1);
  const n = v.match(/-?\d+(\.\d+)?/);
  return n ? Number(n[0]) : 2000;
}

type Metric = 'all' | 'civil' | 'mep' | 'overdue';

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .slice(0, 3)
    .toUpperCase();

const SnagHeatMap = ({
  entities,
  onOpen,
  workfronts = [],
}: {
  entities: HeatMapEntity[];
  onOpen: (id: string) => void;
  workfronts?: { key: string; name: string }[];
}) => {
  const allTypes = useMemo(
    () => [
      ...workfronts.map((w) => ({ key: w.key, label: w.name, short: initials(w.name) })),
      ...ENTITY_TYPES.filter((t) => !workfronts.some((w) => w.key === t.key)),
    ],
    [workfronts],
  );
  const TYPE_META = useMemo(() => new Map(allTypes.map((t) => [t.key, t])), [allTypes]);
  const [metric, setMetric] = useState<Metric>('all');
  const [typeFilter, setTypeFilter] = useState<Set<string>>(new Set());
  const [tower, setTower] = useState<string>('all');

  const pendingOf = (e: HeatMapEntity) =>
    metric === 'civil'
      ? e.openCivil ?? 0
      : metric === 'mep'
        ? e.openMep ?? 0
        : metric === 'overdue'
          ? e.overdueCount ?? 0
          : e.openCount;

  const typeCounts = useMemo(() => {
    const counts = new Map<string, { entities: number; pending: number }>();
    for (const e of entities) {
      const c = counts.get(e.type) || { entities: 0, pending: 0 };
      c.entities += 1;
      c.pending += pendingOf(e);
      counts.set(e.type, c);
    }
    return counts;
  }, [entities, metric]); // eslint-disable-line react-hooks/exhaustive-deps

  const towers = useMemo(() => {
    const map = new Map<string, string>();
    for (const e of entities) map.set(e.towerId || '_none', e.towerName || 'No tower');
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1], undefined, { numeric: true }));
  }, [entities]);

  const visible = useMemo(
    () =>
      entities.filter(
        (e) => (typeFilter.size === 0 || typeFilter.has(e.type)) && (tower === 'all' || (e.towerId || '_none') === tower),
      ),
    [entities, typeFilter, tower],
  );

  const grouped = useMemo(() => {
    const byTower = new Map<string, { name: string; floors: Map<string, HeatMapEntity[]> }>();
    for (const e of visible) {
      const tKey = e.towerId || '_none';
      if (!byTower.has(tKey)) byTower.set(tKey, { name: e.towerName || 'No tower', floors: new Map() });
      const floors = byTower.get(tKey)!.floors;
      const fKey = e.floorName || '';
      if (!floors.has(fKey)) floors.set(fKey, []);
      floors.get(fKey)!.push(e);
    }
    return Array.from(byTower.entries())
      .sort((a, b) => a[1].name.localeCompare(b[1].name, undefined, { numeric: true }))
      .map(([key, t]) => {
        const floors = Array.from(t.floors.entries())
          .sort((a, b) => floorRank(b[0]) - floorRank(a[0]))
          .map(([floor, list]) => ({
            floor,
            entities: list.sort(
              (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.name.localeCompare(b.name, undefined, { numeric: true }),
            ),
            pending: list.reduce((s, e) => s + pendingOf(e), 0),
          }));
        const pending = floors.reduce((s, f) => s + f.pending, 0);
        const withPending = floors.reduce((s, f) => s + f.entities.filter((e) => pendingOf(e) > 0).length, 0);
        const entityCount = floors.reduce((s, f) => s + f.entities.length, 0);
        return { key, name: t.name, floors, pending, withPending, entityCount };
      });
  }, [visible, metric]); // eslint-disable-line react-hooks/exhaustive-deps

  const hotspots = useMemo(
    () => [...visible].filter((e) => pendingOf(e) > 0).sort((a, b) => pendingOf(b) - pendingOf(a)).slice(0, 6),
    [visible, metric], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const toggleType = (key: string) =>
    setTypeFilter((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const presentTypes = allTypes.filter((t) => typeCounts.has(t.key));
  const extraTypes = Array.from(typeCounts.keys()).filter((k) => !TYPE_META.has(k));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <select
          className="rounded-lg border border-border-subtle bg-surface-raised px-3 py-2 text-sm"
          value={metric}
          onChange={(e) => setMetric(e.target.value as Metric)}
        >
          <option value="all">Pending snags · all trades</option>
          <option value="civil">Pending snags · Civil</option>
          <option value="mep">Pending snags · MEP</option>
          <option value="overdue">Overdue snags (past due date)</option>
        </select>
        {towers.length > 1 && (
          <select
            className="rounded-lg border border-border-subtle bg-surface-raised px-3 py-2 text-sm"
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
        <div className="flex flex-wrap gap-1.5">
          {[...presentTypes.map((t) => t.key), ...extraTypes].map((key) => {
            const meta = TYPE_META.get(key);
            const c = typeCounts.get(key)!;
            const active = typeFilter.has(key);
            return (
              <button
                key={key}
                type="button"
                onClick={() => toggleType(key)}
                className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                  active ? 'border-primary bg-primary text-white' : 'border-border-subtle bg-surface-raised text-ink-secondary hover:bg-surface'
                }`}
              >
                <span className="mr-1 font-bold">{meta?.short || key.slice(0, 2).toUpperCase()}</span>
                {meta?.label || key} · {c.entities}
                <span className={active ? 'text-white/80' : 'text-ink-caption'}> ({c.pending} pending)</span>
              </button>
            );
          })}
          {typeFilter.size > 0 && (
            <button type="button" onClick={() => setTypeFilter(new Set())} className="px-2 text-xs text-primary hover:underline">
              Show all
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-[11px] text-ink-caption">
        <span className="font-semibold uppercase tracking-wide">Pending</span>
        <span className={`rounded border px-2 py-0.5 ${NO_SNAGS}`}>No snags</span>
        <span className={`rounded border px-2 py-0.5 ${ALL_CLEAR}`}>All closed</span>
        {HEAT_SCALE.map((s) => (
          <span key={s.label} className={`rounded border px-2 py-0.5 font-semibold ${s.className}`}>
            {s.label}
          </span>
        ))}
      </div>

      {hotspots.length > 0 && (
        <div className="rounded-xl border border-border-subtle bg-surface-raised p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-caption">Most pending</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {hotspots.map((e) => (
              <button
                key={e.id}
                type="button"
                onClick={() => onOpen(e.id)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${heatClass(pendingOf(e), e.totalCount)}`}
              >
                {e.name}
                <span className="ml-1 font-normal opacity-80">
                  {TYPE_META.get(e.type)?.label.replace(/s$/, '') || e.type}
                  {e.towerName ? ` · ${e.towerName}` : ''}
                  {e.floorName ? ` · F${e.floorName}` : ''}
                </span>
                <span className="ml-1.5 rounded bg-black/15 px-1">{pendingOf(e)}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {grouped.length === 0 ? (
        <p className="text-sm text-ink-secondary">Nothing matches these filters.</p>
      ) : (
        grouped.map((t) => (
          <section key={t.key} className="rounded-xl border border-border-subtle bg-surface-raised p-3">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-sm font-semibold text-ink-primary">{t.name}</h2>
              <p className="text-xs text-ink-caption">
                <strong className="text-ink-primary">{t.pending}</strong> pending · {t.withPending} of {t.entityCount} entities with pending snags
              </p>
            </div>
            <div className="space-y-1.5">
              {t.floors.map((f) => (
                <div key={f.floor || '_tower'} className="flex items-stretch gap-2">
                  <div className="flex w-20 shrink-0 flex-col justify-center rounded-lg bg-surface px-2 py-1 text-xs">
                    <span className="font-semibold text-ink-primary">{f.floor ? `Floor ${f.floor}` : 'Tower level'}</span>
                    <span className="text-[10px] text-ink-caption">{f.pending} pending</span>
                  </div>
                  <div className="flex flex-1 flex-wrap gap-1.5">
                    {f.entities.map((e) => {
                      const pending = pendingOf(e);
                      const meta = TYPE_META.get(e.type);
                      const isUnit = e.type === 'unit';
                      return (
                        <button
                          key={e.id}
                          type="button"
                          onClick={() => onOpen(e.id)}
                          title={`${meta?.label.replace(/s$/, '') || e.type}: ${e.name} · ${pending} pending · ${e.totalCount} total`}
                          className={`relative min-w-[4.25rem] border px-2 py-1.5 text-left text-xs transition hover:ring-2 hover:ring-primary/40 ${
                            isUnit ? 'rounded-md' : 'rounded-full border-dashed'
                          } ${heatClass(pending, e.totalCount)}`}
                        >
                          {!isUnit && (
                            <span className="mr-1 rounded bg-black/15 px-1 text-[9px] font-bold uppercase">{meta?.short || e.type.slice(0, 2)}</span>
                          )}
                          <span className="font-semibold">{e.name}</span>
                          <span className="ml-1 opacity-80">{pending}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))
      )}
      <p className="text-[11px] text-ink-caption">
        Units are square tiles. Lobbies, refuge areas and other common entities are rounded dashed tiles with a type tag. The number on each tile is its pending snag count.
      </p>
    </div>
  );
};

export default SnagHeatMap;
