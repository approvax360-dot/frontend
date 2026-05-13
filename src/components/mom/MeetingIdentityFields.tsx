import SearchableUserSelect from '../SearchableUserSelect';

interface User {
  id: string;
  name: string;
  email: string;
}

export interface MeetingIdentityValue {
  meetingType?: string;
  meetingPriority?: string;
  confidentiality?: string;
  chairUserId?: string;
  recurrenceType?: string;
  recurrenceRule?: string;
  nextMeetingDate?: string;
}

interface Props {
  value: MeetingIdentityValue;
  onChange: (next: MeetingIdentityValue) => void;
  users: User[];
}

const MEETING_TYPES: Array<{ value: string; label: string }> = [
  { value: '', label: 'Select type…' },
  { value: 'review', label: 'Review' },
  { value: 'planning', label: 'Planning' },
  { value: 'vendor', label: 'Vendor' },
  { value: 'escalation', label: 'Escalation' },
  { value: 'board', label: 'Board' },
  { value: 'other', label: 'Other' },
];

const PRIORITIES: Array<{ value: string; label: string; color: string }> = [
  { value: '', label: 'Normal', color: 'text-slate-600 dark:text-slate-400' },
  { value: 'normal', label: 'Normal', color: 'text-slate-600 dark:text-slate-400' },
  { value: 'high', label: 'High', color: 'text-orange-600 dark:text-orange-400' },
  { value: 'critical', label: 'Critical', color: 'text-red-600 dark:text-red-400' },
];

const CONFIDENTIALITY: Array<{ value: string; label: string }> = [
  { value: '', label: 'Open' },
  { value: 'open', label: 'Open' },
  { value: 'restricted', label: 'Restricted' },
  { value: 'leadership', label: 'Leadership-only' },
];

const RECURRENCE: Array<{ value: string; label: string }> = [
  { value: '', label: 'One-time' },
  { value: 'one_time', label: 'One-time' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'custom', label: 'Custom' },
];

export default function MeetingIdentityFields({ value, onChange, users }: Props) {
  const set = <K extends keyof MeetingIdentityValue>(k: K, v: MeetingIdentityValue[K]) => {
    onChange({ ...value, [k]: v });
  };

  const isRecurring = !!value.recurrenceType && value.recurrenceType !== '' && value.recurrenceType !== 'one_time';

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Meeting Type</label>
          <select
            value={value.meetingType || ''}
            onChange={(e) => set('meetingType', e.target.value)}
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          >
            {MEETING_TYPES.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Priority</label>
          <select
            value={value.meetingPriority || ''}
            onChange={(e) => set('meetingPriority', e.target.value)}
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          >
            {PRIORITIES.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Confidentiality</label>
          <select
            value={value.confidentiality || ''}
            onChange={(e) => set('confidentiality', e.target.value)}
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          >
            {CONFIDENTIALITY.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Meeting Chair / Owner</label>
          <SearchableUserSelect
            users={users}
            value={value.chairUserId || null}
            onChange={(uid) => set('chairUserId', uid || undefined)}
            placeholder="Select chair…"
            className="text-sm"
          />
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Person accountable for running and concluding the meeting.
          </p>
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Recurrence</label>
          <select
            value={value.recurrenceType || ''}
            onChange={(e) => set('recurrenceType', e.target.value)}
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          >
            {RECURRENCE.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        {isRecurring && (
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Next Meeting Date</label>
            <input
              type="date"
              value={value.nextMeetingDate || ''}
              onChange={(e) => set('nextMeetingDate', e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            />
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Helps plan the next instance in the series.</p>
          </div>
        )}
      </div>
    </div>
  );
}
