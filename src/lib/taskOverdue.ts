import { toDateOnly } from './dates';

/** Statuses where calendar due date must not surface as "Overdue" (workflow-held work). */
export const OVERDUE_EXEMPT_STATUSES = new Set([
  'completed',
  'approved',
  'pending_approval',
  'pending_review',
  'on_hold',
  'cancelled',
]);

export function isOverdueExemptStatus(status: string | null | undefined): boolean {
  if (!status) return false;
  return OVERDUE_EXEMPT_STATUSES.has(status.toLowerCase());
}

/** True when a task should display / filter as overdue by status or past due date. */
export function isTaskOverdueByDueDate(
  dueDate: string | null | undefined,
  status: string,
): boolean {
  const normalized = status?.toLowerCase() ?? '';
  if (normalized === 'overdue') return true;
  if (!dueDate || isOverdueExemptStatus(normalized)) return false;

  const dueDay = toDateOnly(dueDate);
  const today = toDateOnly(new Date().toISOString());
  if (!dueDay || !today) return false;
  return dueDay < today;
}
