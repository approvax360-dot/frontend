/** Hiring priority is the time allowed to fill the position, counted from the request date. */
export const REQUISITION_PRIORITIES = [
  { value: 'p0', label: 'P0 – Under 15 days', days: 15, hint: 'Critical hire. Fill within 15 days.' },
  { value: 'p1', label: 'P1 – Within 30 days', days: 30, hint: 'Fill within 30 days.' },
  { value: 'p2', label: 'P2 – Within 45 days', days: 45, hint: 'Fill within 45 days.' },
  { value: 'p3', label: 'P3 – Within 60 days', days: 60, hint: 'Fill within 60 days.' },
] as const;

export const DEFAULT_REQUISITION_PRIORITY = 'p3';

/** Older requisitions used critical / urgent / normal, or started at P1. */
const LEGACY: Record<string, string> = { critical: 'p0', urgent: 'p1', normal: 'p3' };

export function normalizeRequisitionPriority(value?: string | null): string {
  if (!value) return DEFAULT_REQUISITION_PRIORITY;
  return LEGACY[value] || value;
}

export function requisitionPriorityLabel(value?: string | null): string {
  if (!value) return '';
  const key = normalizeRequisitionPriority(value);
  return REQUISITION_PRIORITIES.find((p) => p.value === key)?.label || value;
}

export function requisitionPriorityHint(value?: string | null): string {
  const key = normalizeRequisitionPriority(value);
  return REQUISITION_PRIORITIES.find((p) => p.value === key)?.hint || '';
}

const pad = (n: number) => String(n).padStart(2, '0');

function ymd(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Request date + the priority window, as `YYYY-MM-DD`. */
export function targetDateForPriority(value: string, from = new Date()): string {
  const days = REQUISITION_PRIORITIES.find((p) => p.value === normalizeRequisitionPriority(value))?.days;
  if (!days) return '';
  const date = new Date(from);
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + days);
  return ymd(date);
}

/** Days left until the target date. Negative means the fill window has passed. */
export function daysUntilTarget(target?: string | null, from = new Date()): number | null {
  if (!target) return null;
  const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(target);
  const end = ymdMatch
    ? new Date(Number(ymdMatch[1]), Number(ymdMatch[2]) - 1, Number(ymdMatch[3]))
    : new Date(target);
  if (Number.isNaN(end.getTime())) return null;
  const start = new Date(from);
  start.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);
  return Math.round((end.getTime() - start.getTime()) / 86_400_000);
}

export function timelineStatus(target?: string | null, from = new Date()): string {
  const days = daysUntilTarget(target, from);
  if (days == null) return '';
  if (days < 0) return `${Math.abs(days)} day${Math.abs(days) === 1 ? '' : 's'} overdue`;
  if (days === 0) return 'Due today';
  return `${days} day${days === 1 ? '' : 's'} left`;
}
