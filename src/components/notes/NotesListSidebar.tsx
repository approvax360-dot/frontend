import { cn } from '../../lib/cn';
import type { NoteListItem } from '../../types/notes';
import ListSortControl from '../lists/ListSortControl';

interface NotesListSidebarProps {
  notes: NoteListItem[];
  activeId?: string;
  creating?: boolean;
  onSelect: (id: string) => void;
  onCreate: () => void;
}

export default function NotesListSidebar({
  notes,
  activeId,
  creating,
  onSelect,
  onCreate,
}: NotesListSidebarProps) {
  return (
    <aside className="flex h-full w-full flex-col border-r border-border-subtle bg-surface-sunken dark:bg-slate-950/40 md:w-[240px] md:shrink-0">
      <div className="flex items-center justify-between gap-2 border-b border-border-subtle px-3 py-3">
        <h1 className="font-hand text-[24px] leading-none text-ink-primary">Notes</h1>
        <ListSortControl tabId="notes" />
        <button
          type="button"
          onClick={onCreate}
          disabled={creating}
          aria-label="New note"
          title="New note"
          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-300 text-slate-600 transition-colors hover:border-slate-400 hover:bg-white hover:text-slate-900 disabled:opacity-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v14M5 12h14" />
          </svg>
        </button>
      </div>
      <div className="flex-1 overflow-y-auto py-1">
        {notes.length === 0 ? (
          <p className="px-3 py-6 text-sm text-ink-caption">No notes yet</p>
        ) : (
          notes.map((note) => {
            const active = note.id === activeId;
            const shared = note.accessRole && note.accessRole !== 'owner';
            return (
              <button
                key={note.id}
                type="button"
                onClick={() => onSelect(note.id)}
                className={cn(
                  'flex w-full items-center gap-2 px-3 py-2.5 text-left transition-colors duration-fast',
                  active
                    ? 'bg-accent-muted text-ink-primary'
                    : 'text-ink-secondary hover:bg-surface-raised/80 hover:text-ink-primary',
                )}
              >
                <span className="font-hand min-w-0 flex-1 truncate text-[21px] leading-tight">
                  {note.title.trim() || 'Untitled'}
                </span>
                {shared && (
                  <span className="shrink-0 text-[10px] uppercase tracking-wide text-ink-caption">
                    Shared
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
