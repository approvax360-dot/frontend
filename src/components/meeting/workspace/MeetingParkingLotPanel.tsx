import SectionLabel from '../../detail/SectionLabel';
import type { ParkingLotItem } from '../../../utils/meetingSessionState';
import { fmtDateTime } from './meetingWorkspaceSections';

export function MeetingParkingLotPanel({
  items,
}: {
  items: ParkingLotItem[];
}) {
  const active = items.filter((i) => !i.promotedAt);
  const promoted = items.filter((i) => i.promotedAt);

  if (items.length === 0) return null;

  return (
    <section className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-3 dark:border-amber-900/40 dark:bg-amber-950/20">
      <SectionLabel as="h2" className="mb-2">
        Parking lot
      </SectionLabel>
      {active.length > 0 && (
        <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-200">
          {active.map((item) => (
            <li key={item.id} className="flex items-baseline gap-2">
              <span className="min-w-0 flex-1">{item.title}</span>
              <span className="shrink-0 text-xs text-slate-400">{fmtDateTime(item.createdAt)}</span>
            </li>
          ))}
        </ul>
      )}
      {promoted.length > 0 && (
        <div className={active.length > 0 ? 'mt-3 border-t border-amber-200/60 pt-3 dark:border-amber-900/30' : ''}>
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-widest text-slate-400">Promoted to agenda</p>
          <ul className="space-y-1 text-xs text-slate-500 dark:text-slate-400">
            {promoted.map((item) => (
              <li key={item.id}>{item.title}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
