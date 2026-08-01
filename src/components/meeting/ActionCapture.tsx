import { KeyboardEvent, RefObject, useState } from 'react';
import { format } from 'date-fns';
import { cn } from '../../lib/cn';
import SearchableUserSelect from '../SearchableUserSelect';
import ModernCalendar from '../shared/ModernCalendar';
import SectionLabel from '../detail/SectionLabel';
import { detailPage } from '../detail/styles';

interface User {
  id: string;
  name: string;
  email: string;
}

export interface ActionDraft {
  title: string;
  assignedToId: string;
  dueDate: Date | null;
}

interface ActionCaptureProps {
  users: User[];
  draft: ActionDraft;
  titleInputRef?: RefObject<HTMLInputElement | null>;
  onChange: (draft: ActionDraft) => void;
  onSubmit: () => void;
  disabled?: boolean;
}

export default function ActionCapture({
  users,
  draft,
  titleInputRef,
  onChange,
  onSubmit,
  disabled,
}: ActionCaptureProps) {
  const [showDetails, setShowDetails] = useState(false);
  const hasDetails = Boolean(draft.assignedToId || draft.dueDate);

  const handleTitleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Tab' && !e.shiftKey && draft.title.trim() && !showDetails) {
      e.preventDefault();
      setShowDetails(true);
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey && draft.title.trim()) {
      e.preventDefault();
      onSubmit();
    }
  };

  return (
    <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
      <SectionLabel>Action item</SectionLabel>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-start">
        <input
          ref={titleInputRef}
          type="text"
          value={draft.title}
          onChange={(e) => onChange({ ...draft, title: e.target.value })}
          onKeyDown={handleTitleKeyDown}
          placeholder="What needs to be done?"
          disabled={disabled}
          className={cn(detailPage.input, 'flex-1')}
          autoComplete="off"
        />
        <button
          type="button"
          onClick={onSubmit}
          disabled={disabled || !draft.title.trim()}
          className="shrink-0 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
        >
          Add
        </button>
      </div>

      {!showDetails && !hasDetails ? (
        <button
          type="button"
          onClick={() => setShowDetails(true)}
          className="mt-2 text-xs font-medium text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400"
        >
          + Assignee &amp; due date
          <span className="ml-1 text-slate-400">(Tab)</span>
        </button>
      ) : (
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <SearchableUserSelect
            users={users}
            value={draft.assignedToId || null}
            onChange={(uid) => onChange({ ...draft, assignedToId: uid || '' })}
            placeholder="Assignee (optional)"
            className="w-full"
          />
          <ModernCalendar
            value={draft.dueDate}
            onChange={(d) => onChange({ ...draft, dueDate: d })}
            placeholder="Due (optional)"
          />
        </div>
      )}

      <p className="mt-1.5 text-xs text-slate-400">
        Enter to save · Tab for details · assignee and due are optional
      </p>
    </div>
  );
}

export function formatActionMeta(
  assignedToName?: string | null,
  dueDate?: string | null,
): string {
  const parts: string[] = [];
  if (assignedToName) parts.push(assignedToName);
  if (dueDate) {
    try {
      parts.push(format(new Date(dueDate), 'MMM d'));
    } catch {
      parts.push(dueDate);
    }
  }
  return parts.join(' · ');
}
