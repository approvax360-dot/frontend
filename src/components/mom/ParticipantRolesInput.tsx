import { useEffect, useRef, useState } from 'react';

export type ParticipantRole = 'required_attendee' | 'decision_maker' | 'contributor' | 'cc';

export interface ParticipantRow {
  userId?: string;
  role: ParticipantRole;
  name?: string;
  email?: string;
}

interface User {
  id: string;
  name: string;
  email: string;
}

interface Props {
  participants: ParticipantRow[];
  onChange: (next: ParticipantRow[]) => void;
  users: User[];
  /** Mark required-attendee group as required (validation hint). */
  requireAtLeastOneRequiredAttendee?: boolean;
  /** Inline error message (e.g. "At least one required attendee"). */
  error?: string | null;
}

const ROLES: Array<{ key: ParticipantRole; title: string; subtitle: string; chip: string; helper: string }> = [
  {
    key: 'required_attendee',
    title: 'Required Attendees',
    subtitle: 'Must attend',
    chip: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300',
    helper:
      'They receive the invitation and approve the MOM document itself. (Tasks are approved separately by the action item’s "Report To" person.)',
  },
  {
    key: 'decision_maker',
    title: 'Decision Makers',
    subtitle: 'Decision authority',
    chip: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300',
    helper:
      'They receive the invitation and can sign off decisions taken in the meeting. They do not approve the MOM document or action item tasks unless also set as the Report To.',
  },
  {
    key: 'contributor',
    title: 'Contributors',
    subtitle: 'Input providers',
    chip: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
    helper: 'They receive the invitation. Subject-matter experts whose input is needed but they don’t approve.',
  },
  {
    key: 'cc',
    title: 'Inform Only (CC)',
    subtitle: 'Visibility only',
    chip: 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300',
    helper: 'Notified for visibility only (no RSVP); no decision or approval responsibility.',
  },
];

const isValidEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

function GroupInput({
  role,
  rows,
  onChange,
  users,
  helper,
  highlight,
}: {
  role: ParticipantRole;
  rows: ParticipantRow[];
  onChange: (next: ParticipantRow[]) => void;
  users: User[];
  helper: string;
  highlight?: boolean;
}) {
  const [input, setInput] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const filtered = !input.trim()
    ? []
    : users.filter(
        (u) =>
          u.name.toLowerCase().includes(input.toLowerCase()) || u.email.toLowerCase().includes(input.toLowerCase())
      );

  const exists = (p: ParticipantRow) => {
    if (p.userId) return rows.some((r) => r.userId === p.userId);
    return rows.some((r) => r.email?.toLowerCase() === p.email?.toLowerCase());
  };

  const add = (p: ParticipantRow) => {
    if (exists(p)) return;
    onChange([...rows, { ...p, role }]);
    setInput('');
    setShowDropdown(false);
  };

  const remove = (idx: number) => onChange(rows.filter((_, i) => i !== idx));

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && input.trim()) {
      e.preventDefault();
      if (filtered.length === 1) {
        add({ userId: filtered[0].id, role });
      } else if (isValidEmail(input.trim())) {
        const m = input.match(/^(.+?)\s*<(.+?)>$/);
        if (m) add({ name: m[1].trim(), email: m[2].trim(), role });
        else add({ email: input.trim(), role });
      }
    } else if (e.key === 'Backspace' && !input && rows.length > 0) {
      remove(rows.length - 1);
    }
  };

  useEffect(() => {
    const onClickOut = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node) &&
        inputRef.current &&
        !inputRef.current.contains(e.target as Node)
      ) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', onClickOut);
    return () => document.removeEventListener('mousedown', onClickOut);
  }, []);

  const display = (p: ParticipantRow) => {
    if (p.userId) {
      const u = users.find((x) => x.id === p.userId);
      return u ? `${u.name} (${u.email})` : 'Unknown user';
    }
    return p.name ? `${p.name} (${p.email})` : p.email || 'Unknown';
  };

  return (
    <div>
      <div className="relative">
        <div
          className={`min-h-[44px] w-full rounded-lg border px-3 py-2 flex flex-wrap items-center gap-2 transition-colors focus-within:ring-2 focus-within:ring-indigo-500/40 focus-within:border-indigo-500 ${
            highlight
              ? 'border-red-300 dark:border-red-500/50'
              : 'border-slate-300 dark:border-slate-600'
          } bg-white dark:bg-slate-800/60`}
        >
          {rows.map((p, i) => (
            <span
              key={i}
              className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 dark:bg-slate-700 dark:text-slate-300"
            >
              <span className="max-w-[220px] truncate">{display(p)}</span>
              <button
                type="button"
                onClick={() => remove(i)}
                className="ml-1 rounded-full p-0.5 transition-colors hover:bg-black/10 dark:hover:bg-white/10"
                aria-label="Remove"
              >
                <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </span>
          ))}
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              setShowDropdown(e.target.value.trim().length > 0);
            }}
            onKeyDown={onKeyDown}
            onFocus={() => setShowDropdown(input.trim().length > 0)}
            placeholder={rows.length === 0 ? 'Type a name or email and press Enter…' : ''}
            className="min-w-[140px] flex-1 border-0 bg-transparent text-sm text-slate-900 placeholder-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder-slate-500"
          />
        </div>
        {showDropdown && filtered.length > 0 && (
          <div
            ref={dropdownRef}
            className="absolute z-50 mt-1 max-h-60 w-full overflow-auto rounded-lg border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-800"
          >
            {filtered.map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => add({ userId: u.id, role })}
                className="w-full px-4 py-2 text-left text-sm text-slate-900 transition hover:bg-indigo-50 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                <div className="font-medium">{u.name}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">{u.email}</div>
              </button>
            ))}
          </div>
        )}
      </div>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{helper}</p>
    </div>
  );
}

export default function ParticipantRolesInput({
  participants,
  onChange,
  users,
  requireAtLeastOneRequiredAttendee = true,
  error,
}: Props) {
  const setRoleRows = (role: ParticipantRole, rows: ParticipantRow[]) => {
    const others = participants.filter((p) => p.role !== role);
    onChange([...others, ...rows]);
  };

  return (
    <div className="space-y-4">
      {ROLES.map((r) => {
        const rows = participants.filter((p) => p.role === r.key);
        const showError =
          !!error && r.key === 'required_attendee' && requireAtLeastOneRequiredAttendee && rows.length === 0;
        return (
          <div key={r.key}>
            <div className="mb-2 flex items-baseline justify-between">
              <div>
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{r.title}</span>{' '}
                <span className={`ml-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${r.chip}`}>
                  {r.subtitle}
                </span>
                {r.key === 'required_attendee' && requireAtLeastOneRequiredAttendee && (
                  <span className="ml-1 text-red-500">*</span>
                )}
              </div>
              <span className="text-xs text-slate-400">{rows.length} added</span>
            </div>
            <GroupInput
              role={r.key}
              rows={rows}
              onChange={(next) => setRoleRows(r.key, next)}
              users={users}
              helper={r.helper}
              highlight={showError}
            />
            {showError && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p>}
          </div>
        );
      })}
    </div>
  );
}
