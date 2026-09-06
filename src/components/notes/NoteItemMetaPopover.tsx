import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import SearchableUserSelect from '../SearchableUserSelect';
import ModernCalendar from '../shared/ModernCalendar';
import { detailPage } from '../detail/styles';
import type { NoteItem, NotePerson } from '../../types/notes';
import { toDateInput, toDatePayload } from '../../utils/notes';

interface NoteItemMetaPopoverProps {
  item: NoteItem;
  users: NotePerson[];
  anchor: DOMRect;
  onClose: () => void;
  onChange: (patch: Partial<NoteItem>) => void;
  onConvertToTask: () => void;
}

export default function NoteItemMetaPopover({
  item,
  users,
  anchor,
  onClose,
  onChange,
  onConvertToTask,
}: NoteItemMetaPopoverProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    const onPointer = (event: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(event.target as Node)) {
        onClose();
      }
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onPointer);
    };
  }, [onClose]);

  const top = Math.min(anchor.bottom + 8, window.innerHeight - 360);
  const left = Math.max(12, Math.min(anchor.right - 300, window.innerWidth - 320));

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-slate-900/20 sm:bg-transparent" onClick={onClose} />
      <div
        ref={panelRef}
        className="absolute inset-x-0 bottom-0 max-h-[80vh] overflow-auto rounded-t-2xl border border-slate-200 bg-white p-4 shadow-lg dark:border-slate-700 dark:bg-slate-900 sm:inset-auto sm:max-h-none sm:w-[300px] sm:rounded-xl sm:p-3.5"
        style={
          typeof window !== 'undefined' && window.innerWidth >= 640
            ? { top: Math.max(12, top), left }
            : undefined
        }
        role="dialog"
        aria-label="Line item"
      >
        <p className="text-sm font-medium leading-snug text-slate-800 dark:text-slate-100">
          {item.text.trim() || 'Untitled line'}
        </p>

        <label className={`${detailPage.fieldLabel} mt-4`}>Assignee</label>
        <div className="mt-1.5">
          <SearchableUserSelect
            users={users}
            value={item.assigneeId}
            onChange={(userId) => {
              const person = users.find((user) => user.id === userId) ?? null;
              onChange({ assigneeId: userId, assignee: person });
            }}
            placeholder="Select person"
          />
        </div>

        <label className={`${detailPage.fieldLabel} mt-3.5`}>Due date</label>
        <div className="mt-1.5">
          <ModernCalendar
            value={toDateInput(item.dueDate)}
            onChange={(date) => onChange({ dueDate: toDatePayload(date) })}
            placeholder="Select date"
          />
        </div>

        <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
          {item.taskId ? (
            <Link
              to={`/tasks/${item.taskId}`}
              className="block text-sm font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
            >
              Open task
            </Link>
          ) : (
            <button
              type="button"
              onClick={onConvertToTask}
              className="text-sm font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
            >
              Convert to Task
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
