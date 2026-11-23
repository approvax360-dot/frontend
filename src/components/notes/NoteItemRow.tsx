import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../../lib/cn';
import type { NoteItem } from '../../types/notes';
import { firstName, formatItemDue, isItemOverdue } from '../../utils/notes';

interface NoteItemRowProps {
  item: NoteItem;
  autoFocus?: boolean;
  readOnly?: boolean;
  onChange: (patch: Partial<NoteItem>) => void;
  onInsertAfter: () => void;
  onRemove: () => void;
  onOpenMeta: (anchor: DOMRect) => void;
}

export default function NoteItemRow({
  item,
  autoFocus,
  readOnly = false,
  onChange,
  onInsertAfter,
  onRemove,
  onOpenMeta,
}: NoteItemRowProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const isChecklist = item.type === 'checklist';
  const overdue = isItemOverdue(item);
  const assigneeLabel = firstName(item.assignee?.name);
  const dueLabel = formatItemDue(item.dueDate);

  const resize = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = '0px';
    el.style.height = `${el.scrollHeight}px`;
  };

  useEffect(() => {
    resize();
  }, [item.text]);

  useEffect(() => {
    if (autoFocus) {
      textareaRef.current?.focus();
      const len = textareaRef.current?.value.length ?? 0;
      textareaRef.current?.setSelectionRange(len, len);
    }
  }, [autoFocus]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (readOnly) return;
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      onInsertAfter();
      return;
    }
    if (event.key === 'Backspace' && item.text === '') {
      event.preventDefault();
      onRemove();
    }
  };

  return (
    <div className="group relative flex items-start gap-2 py-0.5">
      <button
        type="button"
        disabled={readOnly}
        className="mt-1.5 flex h-5 w-5 shrink-0 items-center justify-center rounded text-slate-400 transition-colors hover:text-slate-600 disabled:cursor-default disabled:hover:text-slate-400 dark:hover:text-slate-300"
        aria-label={isChecklist ? (item.completed ? 'Mark incomplete' : 'Mark complete') : 'Make checklist item'}
        onClick={() => {
          if (readOnly) return;
          if (isChecklist) {
            onChange({ completed: !item.completed });
          } else {
            onChange({ type: 'checklist', completed: false });
          }
        }}
      >
        {isChecklist ? (
          <span
            className={cn(
              'flex h-[15px] w-[15px] items-center justify-center rounded-[4px] border',
              item.completed
                ? 'border-slate-400 bg-slate-400 text-white dark:border-slate-500 dark:bg-slate-500'
                : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-transparent',
            )}
          >
            {item.completed && (
              <svg className="h-2.5 w-2.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
                <path
                  fillRule="evenodd"
                  d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                  clipRule="evenodd"
                />
              </svg>
            )}
          </span>
        ) : (
          <span className="h-[15px] w-[15px] rounded-[4px] border border-slate-200 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 dark:border-slate-700" />
        )}
      </button>

      <div className="min-w-0 flex-1">
        <textarea
          ref={textareaRef}
          value={item.text}
          rows={1}
          readOnly={readOnly}
          placeholder={isChecklist ? 'Checklist item' : 'Write'}
          onChange={(event) => {
            if (readOnly) return;
            const value = event.target.value;
            if (!isChecklist && /^(?:- |\* |\[\] )/.test(value)) {
              onChange({ type: 'checklist', text: value.replace(/^(?:- |\* |\[\] )/, ''), completed: false });
              return;
            }
            onChange({ text: value });
          }}
          onKeyDown={handleKeyDown}
          className={cn(
            'block w-full resize-none bg-transparent py-1 font-hand text-[23px] leading-snug text-slate-800 placeholder:text-slate-300 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-600',
            readOnly && 'cursor-default',
            item.completed && 'text-slate-400 line-through dark:text-slate-500',
          )}
        />
        {item.taskId && (
          <Link
            to={`/tasks/${item.taskId}`}
            className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-slate-400 transition-colors hover:text-indigo-600 dark:hover:text-indigo-400"
          >
            <span aria-hidden>↳</span>
            Task
          </Link>
        )}
        {isChecklist && (assigneeLabel || dueLabel) && (
          <div className="mt-0.5 flex items-center gap-2 sm:hidden">
            {assigneeLabel && <span className="text-caption text-ink-caption">{assigneeLabel}</span>}
            {dueLabel && (
              <span className={cn('text-caption', overdue ? 'text-status-critical' : 'text-ink-caption')}>
                {dueLabel}
              </span>
            )}
          </div>
        )}
      </div>

      <div className="mt-1 hidden shrink-0 items-center gap-2 sm:flex">
        {isChecklist && assigneeLabel && (
          <span className="max-w-[7rem] truncate text-caption text-ink-caption">{assigneeLabel}</span>
        )}
        {isChecklist && dueLabel && (
          <span className={cn('text-caption', overdue ? 'text-status-critical' : 'text-ink-caption')}>
            {dueLabel}
          </span>
        )}
      </div>
      {!readOnly && (
        <button
          type="button"
          aria-label="Add accountability"
          onClick={(event) => {
            if (!isChecklist) {
              onChange({ type: 'checklist', completed: false });
            }
            onOpenMeta(event.currentTarget.getBoundingClientRect());
          }}
          className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-300 text-slate-500 transition-colors hover:border-slate-400 hover:bg-slate-50 hover:text-slate-800 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v14M5 12h14" />
          </svg>
        </button>
      )}
    </div>
  );
}
