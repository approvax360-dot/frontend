import type { DueDateUrgency } from '../types/taskSummary';

const URGENCY_CLASSES: Record<DueDateUrgency, string> = {
  // Overdue now renders as the actual due date, bold + red — no badge/pill — so it
  // reads as "the date itself is urgent" rather than a generic "Overdue" label.
  overdue: 'font-bold text-red-600 dark:text-red-400',
  today:
    'font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-md',
  tomorrow:
    'font-medium text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/30 px-2 py-0.5 rounded-md',
  upcoming: 'text-slate-600 dark:text-slate-400',
  none: 'text-slate-400 dark:text-slate-500',
};

export function dueDateUrgencyClass(urgency: DueDateUrgency): string {
  return URGENCY_CLASSES[urgency] ?? URGENCY_CLASSES.upcoming;
}

export function formatDueDateDisplay(
  dueDate: string | null | undefined,
  dueDateLabel: string | undefined,
  dueDateUrgency: DueDateUrgency | undefined,
): { label: string; className: string } {
  const urgency = dueDateUrgency ?? 'none';
  if (!dueDate && urgency === 'none') {
    return { label: '—', className: URGENCY_CLASSES.none };
  }
  let label = dueDateLabel ?? '—';
  // Include the year even when the backend or a cached response sends only month and day.
  if (dueDate && /^[A-Z][a-z]{2} \d{1,2}$/.test(label)) {
    const date = new Date(dueDate);
    if (!isNaN(date.getTime())) {
      label = `${label}, ${date.getUTCFullYear()}`;
    }
  }
  return { label, className: dueDateUrgencyClass(urgency) };
}

/** Gate 2 — on by default; set VITE_TASK_SUMMARY_V2=false to roll back. */
export function isTaskSummaryV2Enabled(): boolean {
  return import.meta.env.VITE_TASK_SUMMARY_V2 !== 'false';
}
