export interface GeoPoint {
  latitude: number;
  longitude: number;
}

export interface Location {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  exitBufferMeters: number;
  shape?: 'circle' | 'polygon';
  polygon?: GeoPoint[];
  enabled?: boolean;
  photoRequired?: boolean;
  punchOutPhotoRequired?: boolean;
  isDefault?: boolean;
}

export interface Group {
  id: string;
  name: string;
  memberIds: string[];
}

export interface Stop {
  locationId: string;
  locationName?: string;
  startTime: string | null;
  endTime: string | null;
  minStayMinutes: number;
  strictWindow: boolean;
}

export type PlanMode = 'any' | 'all' | 'sequence';

export interface Plan {
  id: string;
  name: string;
  enabled: boolean;
  mode: PlanMode;
  scheduleType: 'always' | 'once' | 'weekly';
  startDate: string | null;
  endDate: string | null;
  weekdays: number[];
  skipDates: string[];
  groupIds: string[];
  userIds: string[];
  allUsers: boolean;
  replaceGroupPlans: boolean;
  stops: Stop[];
}

export interface DayPlan {
  day: string;
  plans: Array<{ id: string; name: string; mode: PlanMode; source: string; stops: Stop[] }>;
  locations: Location[];
  photoRequired: boolean;
}

export interface Visit {
  planId: string;
  planName: string;
  mode: PlanMode;
  order: number;
  locationId: string;
  locationName: string;
  startTime: string | null;
  endTime: string | null;
  minStayMinutes: number;
  status: string;
  arrivedAt: string | null;
  leftAt: string | null;
  stayedSeconds: number;
}

export interface SetupUser {
  id: string;
  name: string;
  email: string;
  role: string;
}

export interface Setup {
  locations: Location[];
  groups: Group[];
  plans: Plan[];
  users: SetupUser[];
}

export const today = () => new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);

export const fmtTime = (v: string | number | null | undefined) =>
  v == null
    ? '—'
    : new Date(v).toLocaleTimeString('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });

export const fmtDuration = (seconds: number) => {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h ? `${h}h ${m}m` : `${m}m`;
};

export const windowText = (s: { startTime: string | null; endTime: string | null }) =>
  s.startTime && s.endTime
    ? `${s.startTime}–${s.endTime}`
    : s.startTime
      ? `From ${s.startTime}`
      : s.endTime
        ? `By ${s.endTime}`
        : 'Any time';

export const modeLabels: Record<PlanMode, string> = {
  any: 'Any one of these locations',
  all: 'All locations, any order',
  sequence: 'All locations, in this order',
};

export const visitLabels: Record<string, [string, string]> = {
  pending: ['Pending', 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200'],
  optional: ['Optional', 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300'],
  visited: ['Visited', 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200'],
  late: ['Late', 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200'],
  short: ['Short visit', 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200'],
  out_of_order: ['Out of order', 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200'],
  missed: ['Missed', 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-200'],
  unverified: ['Unverified', 'bg-slate-200 text-slate-700 dark:bg-slate-600 dark:text-slate-100'],
};

export const card =
  'rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800 sm:p-6';
export const input =
  'mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100';
export const primary =
  'rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50';
export const secondary =
  'rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700';
export const danger = 'text-sm text-red-600 hover:underline dark:text-red-400';
export const link = 'text-sm text-indigo-600 hover:underline dark:text-indigo-400';

export const errorText = (e: any) => e?.response?.data?.error || e?.message || 'Something went wrong';
