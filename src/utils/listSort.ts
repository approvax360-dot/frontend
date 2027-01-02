export type ListOrder = 'default' | 'oldest';

export function normalizeListOrder(value: unknown): ListOrder {
  return value === 'oldest' ? 'oldest' : 'default';
}

export function sortByTime<T>(
  items: T[],
  order: ListOrder,
  getTime: (item: T) => number,
): T[] {
  return [...items].sort((a, b) => {
    const da = getTime(a);
    const db = getTime(b);
    const aTime = Number.isFinite(da) ? da : 0;
    const bTime = Number.isFinite(db) ? db : 0;
    return order === 'oldest' ? aTime - bTime : bTime - aTime;
  });
}

export function timeOf(...values: Array<string | number | Date | null | undefined>): number {
  for (const value of values) {
    if (value == null || value === '') continue;
    const time = value instanceof Date ? value.getTime() : new Date(value).getTime();
    if (Number.isFinite(time)) return time;
  }
  return 0;
}
