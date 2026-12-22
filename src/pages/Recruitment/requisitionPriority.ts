/** Hiring priority = time to fill the position. */
export const REQUISITION_PRIORITIES = [
  { value: 'p1', label: 'P1 – 30 days', days: 30 },
  { value: 'p2', label: 'P2 – 45 days', days: 45 },
  { value: 'p3', label: 'P3 – 60 days', days: 60 },
] as const;

export const DEFAULT_REQUISITION_PRIORITY = 'p3';

/** Requisitions saved before P1–P3 used normal / urgent / critical. */
const LEGACY: Record<string, string> = { critical: 'p1', urgent: 'p2', normal: 'p3' };

export function requisitionPriorityLabel(value?: string | null): string {
  if (!value) return '';
  const key = LEGACY[value] || value;
  return REQUISITION_PRIORITIES.find((p) => p.value === key)?.label || value;
}

/** Today + the priority's days, as `YYYY-MM-DD`. */
export function targetDateForPriority(value: string): string {
  const days = REQUISITION_PRIORITIES.find((p) => p.value === value)?.days;
  if (!days) return '';
  const d = new Date();
  d.setDate(d.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
