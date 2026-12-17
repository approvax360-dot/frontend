import { DragEvent, useEffect, useRef } from 'react';
import { detailPage } from '../../components/detail/styles';

export const OFFER_TEMPLATE_FIELDS = [
  { key: 'candidateName', label: 'Candidate name' },
  { key: 'candidateEmail', label: 'Candidate email' },
  { key: 'designation', label: 'Designation' },
  { key: 'jobTitle', label: 'Job title' },
  { key: 'department', label: 'Department' },
  { key: 'offeredCtc', label: 'Offered CTC' },
  { key: 'joiningDate', label: 'Joining date' },
  { key: 'reportingManager', label: 'Reporting manager' },
  { key: 'employmentType', label: 'Employment type' },
  { key: 'workLocation', label: 'Work location' },
  { key: 'notes', label: 'Additional terms' },
] as const;

const FIELD_BY_KEY = Object.fromEntries(OFFER_TEMPLATE_FIELDS.map((field) => [field.key, field]));

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function chipHtml(key: string) {
  const field = FIELD_BY_KEY[key];
  const label = field?.label || key;
  return `<span contenteditable="false" data-token="${key}" class="offer-token">${escapeHtml(label)}</span>`;
}

export function templateToHtml(value: string) {
  const escaped = escapeHtml(value || '');
  return escaped
    .replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, key: string) => chipHtml(key))
    .replace(/\n/g, '<br>');
}

export function htmlToTemplate(root: HTMLElement) {
  const walk = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent || '';
    if (node.nodeType !== Node.ELEMENT_NODE) return '';
    const el = node as HTMLElement;
    if (el.dataset.token) return `{{${el.dataset.token}}}`;
    if (el.tagName === 'BR') return '\n';
    const inner = [...el.childNodes].map(walk).join('');
    if (el.tagName === 'DIV' || el.tagName === 'P') return `${inner}\n`;
    return inner;
  };
  return [...root.childNodes].map(walk).join('').replace(/\n+$/g, '');
}

function insertChip(editor: HTMLElement, key: string, point?: { x: number; y: number }) {
  const chip = document.createElement('span');
  chip.contentEditable = 'false';
  chip.dataset.token = key;
  chip.className = 'offer-token';
  chip.textContent = FIELD_BY_KEY[key]?.label || key;

  let range: Range | null = null;
  if (point && document.caretRangeFromPoint) {
    range = document.caretRangeFromPoint(point.x, point.y);
  } else if (point && (document as any).caretPositionFromPoint) {
    const pos = (document as any).caretPositionFromPoint(point.x, point.y);
    if (pos) {
      range = document.createRange();
      range.setStart(pos.offsetNode, pos.offset);
      range.collapse(true);
    }
  }
  const selection = window.getSelection();
  if (!range && selection && selection.rangeCount && editor.contains(selection.anchorNode)) {
    range = selection.getRangeAt(0);
  }
  if (!range || !editor.contains(range.startContainer)) {
    editor.appendChild(chip);
    editor.appendChild(document.createTextNode(' '));
    return;
  }
  range.deleteContents();
  range.insertNode(chip);
  const spacer = document.createTextNode(' ');
  chip.after(spacer);
  range.setStartAfter(spacer);
  range.collapse(true);
  selection?.removeAllRanges();
  selection?.addRange(range);
}

export default function OfferTemplateEditor({
  subject,
  body,
  onSubjectChange,
  onBodyChange,
  disabled,
}: {
  subject: string;
  body: string;
  onSubjectChange: (value: string) => void;
  onBodyChange: (value: string) => void;
  disabled?: boolean;
}) {
  const subjectRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const skipSync = useRef({ subject: false, body: false });

  useEffect(() => {
    if (!subjectRef.current || skipSync.current.subject) return;
    if (htmlToTemplate(subjectRef.current) === subject) return;
    subjectRef.current.innerHTML = templateToHtml(subject);
  }, [subject]);

  useEffect(() => {
    if (!bodyRef.current || skipSync.current.body) return;
    if (htmlToTemplate(bodyRef.current) === body) return;
    bodyRef.current.innerHTML = templateToHtml(body);
  }, [body]);

  const emitSubject = () => {
    if (!subjectRef.current) return;
    skipSync.current.subject = true;
    onSubjectChange(htmlToTemplate(subjectRef.current));
    requestAnimationFrame(() => { skipSync.current.subject = false; });
  };

  const emitBody = () => {
    if (!bodyRef.current) return;
    skipSync.current.body = true;
    onBodyChange(htmlToTemplate(bodyRef.current));
    requestAnimationFrame(() => { skipSync.current.body = false; });
  };

  const onDragStart = (event: DragEvent<HTMLButtonElement>, key: string) => {
    event.dataTransfer.setData('text/plain', key);
    event.dataTransfer.effectAllowed = 'copy';
  };

  const onDrop = (event: DragEvent<HTMLDivElement>, target: 'subject' | 'body') => {
    event.preventDefault();
    if (disabled) return;
    const key = event.dataTransfer.getData('text/plain');
    if (!FIELD_BY_KEY[key]) return;
    const editor = target === 'subject' ? subjectRef.current : bodyRef.current;
    if (!editor) return;
    editor.focus();
    insertChip(editor, key, { x: event.clientX, y: event.clientY });
    if (target === 'subject') emitSubject();
    else emitBody();
  };

  const insertAtCaret = (key: string, target: 'subject' | 'body') => {
    if (disabled) return;
    const editor = target === 'subject' ? subjectRef.current : bodyRef.current;
    if (!editor) return;
    editor.focus();
    insertChip(editor, key);
    if (target === 'subject') emitSubject();
    else emitBody();
  };

  return (
    <div className="space-y-4">
      <style>{`
        .offer-token {
          display: inline-flex;
          align-items: center;
          margin: 0 2px;
          padding: 1px 8px;
          border-radius: 999px;
          background: #eef2ff;
          color: #4338ca;
          font-size: 12px;
          font-weight: 600;
          line-height: 1.6;
          vertical-align: baseline;
          user-select: none;
        }
      `}</style>
      <div>
        <p className={detailPage.fieldLabel}>Candidate and offer fields</p>
        <p className="mt-1 text-xs text-slate-500">Drag a field into the subject or template. Words already there shift to make room.</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {OFFER_TEMPLATE_FIELDS.map((field) => (
            <button
              key={field.key}
              type="button"
              draggable={!disabled}
              disabled={disabled}
              onDragStart={(event) => onDragStart(event, field.key)}
              onClick={() => insertAtCaret(field.key, 'body')}
              className="cursor-grab rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-60 dark:border-indigo-500/40 dark:bg-indigo-500/10 dark:text-indigo-200"
            >
              {field.label}
            </button>
          ))}
        </div>
      </div>
      <label className={detailPage.fieldLabel}>
        Mail subject
        <div
          ref={subjectRef}
          contentEditable={!disabled}
          suppressContentEditableWarning
          onInput={emitSubject}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => onDrop(event, 'subject')}
          className={`${detailPage.fieldInput} mt-1 min-h-[42px]`}
        />
      </label>
      <label className={detailPage.fieldLabel}>
        Mail template
        <div
          ref={bodyRef}
          contentEditable={!disabled}
          suppressContentEditableWarning
          onInput={emitBody}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => onDrop(event, 'body')}
          className={`${detailPage.fieldTextarea} mt-1 min-h-[280px] whitespace-pre-wrap`}
        />
      </label>
    </div>
  );
}
