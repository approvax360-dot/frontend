import { Link } from 'react-router-dom';
import type { NoteListItem } from '../../types/notes';
import { formatNoteUpdated, previewLines } from '../../utils/notes';

interface NoteCardProps {
  note: NoteListItem;
}

export default function NoteCard({ note }: NoteCardProps) {
  const lines = previewLines(note.items);
  const title = note.title.trim() || 'Untitled';

  return (
    <Link
      to={`/notes/${note.id}`}
      className="group flex min-h-[11.5rem] flex-col rounded-xl border border-slate-200 bg-white p-5 transition-colors duration-fast hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-slate-600"
    >
      <h2 className="truncate text-[15px] font-semibold tracking-tight text-slate-900 dark:text-slate-100">
        {title}
      </h2>
      <div className="mt-3 min-h-[3.75rem] flex-1 space-y-1">
        {lines.length === 0 ? (
          <p className="text-sm text-slate-400 dark:text-slate-500">Empty note</p>
        ) : (
          lines.map((line, index) => (
            <p key={`${index}-${line}`} className="truncate text-sm leading-relaxed text-slate-500 dark:text-slate-400">
              {line}
            </p>
          ))
        )}
      </div>
      <p className="mt-4 text-caption text-ink-caption">{formatNoteUpdated(note.updatedAt)}</p>
    </Link>
  );
}
