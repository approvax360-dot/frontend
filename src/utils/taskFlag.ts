import { TASK_FLAGS, type TaskFlag } from '../types/task';

const FLAG_ALIASES: Record<string, TaskFlag> = {
  none: 'NONE',
  'no flag': 'NONE',
  'no priority': 'NONE',
  high: 'HIGH',
  'high priority': 'HIGH',
  urgent: 'HIGH',
  low: 'LOW',
  'low priority': 'LOW',
  blocked: 'BLOCKED',
  'client wait': 'CLIENT_WAIT',
  client_wait: 'CLIENT_WAIT',
  'internal wait': 'INTERNAL_WAIT',
  internal_wait: 'INTERNAL_WAIT',
};

export const TASK_FLAG_LABELS: Record<TaskFlag, string> = {
  NONE: 'None',
  HIGH: 'High',
  LOW: 'Low',
  BLOCKED: 'Blocked',
  CLIENT_WAIT: 'Client Wait',
  INTERNAL_WAIT: 'Internal Wait',
};

/** Canonical flag key from a name, label, priority, or `{ name }` object. */
export function canonicalTaskFlag(value: unknown): string {
  if (value == null) return 'NONE';
  if (typeof value === 'object' && value && 'name' in (value as { name?: unknown })) {
    return canonicalTaskFlag((value as { name?: unknown }).name);
  }
  const raw = String(value).trim();
  if (!raw || raw.toLowerCase() === 'null') return 'NONE';
  const spaced = raw.toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
  const alias = FLAG_ALIASES[spaced] || FLAG_ALIASES[raw.toLowerCase()];
  if (alias) return alias;
  const underscored = raw.toUpperCase().replace(/[\s-]+/g, '_');
  if ((TASK_FLAGS as readonly string[]).includes(underscored)) return underscored;
  return raw;
}

export function normalizeTaskFlag(value: unknown): TaskFlag {
  const canonical = canonicalTaskFlag(value);
  return (TASK_FLAGS as readonly string[]).includes(canonical) ? (canonical as TaskFlag) : 'NONE';
}

/** Flag to show for a task row or detail payload. */
export function taskFlagFromRecord(task: {
  flag?: unknown;
  priorityFlag?: unknown;
  priority?: unknown;
} | null | undefined): string {
  if (!task) return 'NONE';
  const fromPriorityFlag = canonicalTaskFlag(task.priorityFlag);
  if (fromPriorityFlag !== 'NONE') return fromPriorityFlag;
  const fromFlag = canonicalTaskFlag(task.flag);
  if (fromFlag !== 'NONE') return fromFlag;
  const fromPriority = canonicalTaskFlag(task.priority);
  if (fromPriority === 'HIGH' || fromPriority === 'LOW') return fromPriority;
  return 'NONE';
}

export function taskFlagLabel(value: unknown): string {
  const canonical = canonicalTaskFlag(value);
  return TASK_FLAG_LABELS[canonical as TaskFlag] || canonical.replace(/_/g, ' ');
}
