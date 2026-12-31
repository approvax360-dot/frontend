import { useEffect, useRef, useState } from 'react';
import type { GeoPoint, Location } from './shared';

const TILE = 256;

function project(p: GeoPoint, z: number) {
  const scale = TILE * 2 ** z;
  const sin = Math.sin((Math.max(-85, Math.min(85, p.latitude)) * Math.PI) / 180);
  return {
    x: ((p.longitude + 180) / 360) * scale,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale,
  };
}

function unproject(x: number, y: number, z: number): GeoPoint {
  const scale = TILE * 2 ** z;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  return {
    latitude: (180 / Math.PI) * Math.atan(Math.sinh(n)),
    longitude: (x / scale) * 360 - 180,
  };
}

interface Props {
  center: GeoPoint;
  zoom?: number;
  locations?: Location[];
  path?: GeoPoint[];
  draft?: GeoPoint[];
  onPick?: (p: GeoPoint) => void;
  onMovePoint?: (index: number, p: GeoPoint) => void;
  height?: number;
}

export default function GeoMap({ center, zoom = 16, locations = [], path = [], draft = [], onPick, onMovePoint, height = 360 }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  const [view, setView] = useState({ center, zoom });
  const drag = useRef<{ x: number; y: number; start: { x: number; y: number }; moved: boolean; point: number } | null>(null);

  useEffect(() => {
    setView({ center: { latitude: center.latitude, longitude: center.longitude }, zoom });
  }, [center.latitude, center.longitude, zoom]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth || 600));
    ro.observe(el);
    setWidth(el.clientWidth || 600);
    return () => ro.disconnect();
  }, []);

  const z = view.zoom;
  const c = project(view.center, z);
  const left = c.x - width / 2;
  const top = c.y - height / 2;
  const toScreen = (p: GeoPoint) => {
    const q = project(p, z);
    return { x: q.x - left, y: q.y - top };
  };
  const metersToPx = (m: number, lat: number) => m / ((156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** z);
  const points = (list: GeoPoint[]) => list.map((p) => { const s = toScreen(p); return `${s.x},${s.y}`; }).join(' ');

  const tiles: Array<{ key: string; x: number; y: number; src: string }> = [];
  const n = 2 ** z;
  for (let tx = Math.floor(left / TILE); tx <= Math.floor((left + width) / TILE); tx++) {
    for (let ty = Math.floor(top / TILE); ty <= Math.floor((top + height) / TILE); ty++) {
      if (ty < 0 || ty >= n) continue;
      const wx = ((tx % n) + n) % n;
      tiles.push({ key: `${z}-${tx}-${ty}`, x: tx * TILE - left, y: ty * TILE - top, src: `https://tile.openstreetmap.org/${z}/${wx}/${ty}.png` });
    }
  }

  const zoomBy = (d: number) => setView((v) => ({ ...v, zoom: Math.max(3, Math.min(19, v.zoom + d)) }));

  return (
    <div
      ref={ref}
      data-testid="attendance-map"
      className={`relative w-full touch-none select-none overflow-hidden rounded-lg border border-slate-300 bg-slate-200 dark:border-slate-600 ${onPick ? 'cursor-crosshair' : 'cursor-grab'}`}
      style={{ height }}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('button')) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        const r = e.currentTarget.getBoundingClientRect();
        const point = onMovePoint
          ? draft.findIndex((p) => {
              const s = toScreen(p);
              return Math.hypot(s.x - (e.clientX - r.left), s.y - (e.clientY - r.top)) <= 12;
            })
          : -1;
        drag.current = { x: e.clientX, y: e.clientY, start: c, moved: false, point };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        const dx = e.clientX - d.x;
        const dy = e.clientY - d.y;
        if (Math.abs(dx) + Math.abs(dy) > 5) d.moved = true;
        if (!d.moved) return;
        if (d.point >= 0 && onMovePoint) {
          const r = e.currentTarget.getBoundingClientRect();
          onMovePoint(d.point, unproject(left + e.clientX - r.left, top + e.clientY - r.top, z));
          return;
        }
        setView((v) => ({ ...v, center: unproject(d.start.x - dx, d.start.y - dy, v.zoom) }));
      }}
      onPointerUp={(e) => {
        const d = drag.current;
        drag.current = null;
        if (!d || d.moved || d.point >= 0 || !onPick) return;
        const r = e.currentTarget.getBoundingClientRect();
        onPick(unproject(left + e.clientX - r.left, top + e.clientY - r.top, z));
      }}
      onPointerCancel={() => (drag.current = null)}
    >
      {tiles.map((t) => (
        <img
          key={t.key}
          src={t.src}
          alt=""
          draggable={false}
          className="pointer-events-none absolute max-w-none"
          style={{ left: t.x, top: t.y, width: TILE, height: TILE }}
        />
      ))}
      <svg className="pointer-events-none absolute inset-0" width={width} height={height}>
        {locations.map((l) => {
          const fill = 'rgba(79,70,229,0.2)';
          const stroke = '#4f46e5';
          const s = toScreen(l);
          return (
            <g key={l.id}>
              {l.shape === 'polygon' && l.polygon?.length ? (
                <polygon points={points(l.polygon)} fill={fill} stroke={stroke} strokeWidth={2} />
              ) : (
                <circle cx={s.x} cy={s.y} r={Math.max(3, metersToPx(l.radiusMeters, l.latitude))} fill={fill} stroke={stroke} strokeWidth={2} />
              )}
              <text x={s.x} y={s.y} textAnchor="middle" fontSize={12} fontWeight={600} fill="#1e1b4b" stroke="white" strokeWidth={3} paintOrder="stroke">
                {l.name}
              </text>
            </g>
          );
        })}
        {path.length > 1 && <polyline points={points(path)} fill="none" stroke="#dc2626" strokeWidth={3} strokeLinejoin="round" />}
        {path.map((p, i) => {
          const s = toScreen(p);
          return <circle key={i} cx={s.x} cy={s.y} r={3} fill="#dc2626" />;
        })}
        {draft.length > 0 && (
          <>
            <polygon points={points(draft)} fill="rgba(5,150,105,0.2)" stroke="#059669" strokeWidth={2} strokeDasharray="6 4" />
            {draft.map((p, i) => {
              const s = toScreen(p);
              return <circle key={i} cx={s.x} cy={s.y} r={7} fill="#059669" stroke="white" strokeWidth={2} />;
            })}
          </>
        )}
      </svg>
      <div className="absolute right-2 top-2 flex flex-col overflow-hidden rounded-md bg-white text-slate-800 shadow">
        <button type="button" aria-label="Zoom in" className="h-8 w-8 border-b" onClick={() => zoomBy(1)}>+</button>
        <button type="button" aria-label="Zoom out" className="h-8 w-8" onClick={() => zoomBy(-1)}>−</button>
      </div>
      <div className="absolute bottom-0 right-0 bg-white/80 px-1.5 text-[10px] text-slate-700">© OpenStreetMap contributors</div>
    </div>
  );
}

export function fitView(list: GeoPoint[]): { center: GeoPoint; zoom: number } {
  if (!list.length) return { center: { latitude: 18.5204, longitude: 73.8567 }, zoom: 14 };
  const lats = list.map((p) => p.latitude);
  const lngs = list.map((p) => p.longitude);
  const minLat = Math.min(...lats), maxLat = Math.max(...lats), minLng = Math.min(...lngs), maxLng = Math.max(...lngs);
  const span = Math.max(maxLat - minLat, maxLng - minLng, 0.002);
  const zoom = Math.max(3, Math.min(17, Math.floor(Math.log2(360 / span))));
  return { center: { latitude: (minLat + maxLat) / 2, longitude: (minLng + maxLng) / 2 }, zoom };
}
