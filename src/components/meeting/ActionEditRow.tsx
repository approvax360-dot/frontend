import { KeyboardEvent } from 'react';
import { cn } from '../../lib/cn';
import SearchableUserSelect from '../SearchableUserSelect';
import ModernCalendar from '../shared/ModernCalendar';
import { detailPage } from '../detail/styles';

interface User {
  id: string;
  name: string;
  email: string;
}

export interface ActionEditDraft {
  title: string;
  assignedToId: string;
  reportToId: string;
  dueDate: Date | null;
  priority: string;
}

interface ActionEditRowProps {
  users: User[];
  draft: ActionEditDraft;
  saving?: boolean;
  onChange: (draft: ActionEditDraft) => void;
  onSave: () => void;
  onCancel: () => void;
}

export default function ActionEditRow({
  users,
  draft,
  saving,
  onChange,
  onSave,
  onCancel,
}: ActionEditRowProps) {
  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey && draft.title.trim()) {
      e.preventDefault();
      onSave();
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      onCancel();
    }
  };

  return (
    <div className="rounded-lg border border-indigo-200 bg-indigo-50/40 p-3 dark:border-indigo-800/40 dark:bg-indigo-900/10">
      <input
        type="text"
        value={draft.title}
        onChange={(e) => onChange({ ...draft, title: e.target.value })}
        onKeyDown={handleKeyDown}
        placeholder="What needs to be done?"
        autoFocus
        className={cn(detailPage.input, 'w-full')}
      />
      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <SearchableUserSelect
          users={users}
          value={draft.assignedToId || null}
          onChange={(uid) => onChange({ ...draft, assignedToId: uid || '' })}
          placeholder="Assignee"
          className="text-xs"
        />
        <ModernCalendar
          value={draft.dueDate}
          onChange={(d) => onChange({ ...draft, dueDate: d })}
          placeholder="Due date"
        />
        <SearchableUserSelect
          users={users}
          value={draft.reportToId || null}
          onChange={(uid) => onChange({ ...draft, reportToId: uid || '' })}
          placeholder="Approver (Report To)"
          className="text-xs"
        />
        <select
          value={draft.priority || ''}
          onChange={(e) => onChange({ ...draft, priority: e.target.value })}
          className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
        >
          <option value="">Priority</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="urgent">Urgent</option>
        </select>
      </div>
      <div className="mt-2 flex gap-2">
        <button
          type="button"
          onClick={onSave}
          disabled={saving || !draft.title.trim()}
          className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Save'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
