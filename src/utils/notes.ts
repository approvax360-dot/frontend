import { format, isToday, isYesterday } from 'date-fns';
import type { NoteItem } from '../types/notes';

export const newNoteItemId = (): string =>
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `item-${Date.now()}-${Math.random().toString(16).slice(2)}`;

export const createBlankItem = (type: NoteItem['type'], position: number): NoteItem => ({
  id: newNoteItemId(),
  text: '',
  type,
  completed: false,
  assigneeId: null,
  assignee: null,
  dueDate: null,
  taskId: null,
  task: null,
  position,
});

export const firstName = (name?: string | null): string => {
  if (!name) return '';
  return name.trim().split(/\s+/)[0] || '';
};

export const formatNoteUpdated = (iso: string): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  if (isToday(date)) return 'Updated today';
  if (isYesterday(date)) return 'Updated yesterday';
  return `Updated ${format(date, 'MMM d')}`;
};

export const formatItemDue = (iso?: string | null): string => {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return format(date, 'MMM d');
};

export const isItemOverdue = (item: Pick<NoteItem, 'type' | 'completed' | 'dueDate'>): boolean => {
  if (item.type !== 'checklist' || item.completed || !item.dueDate) return false;
  const due = new Date(item.dueDate);
  if (Number.isNaN(due.getTime())) return false;
  due.setHours(0, 0, 0, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return due < today;
};

export const toDateInput = (iso?: string | null): Date | null => {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
};

export const toDatePayload = (date: Date | null): string | null => {
  if (!date) return null;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const previewLines = (
  items: Array<Pick<NoteItem, 'text' | 'completed'>>,
  limit = 3,
): string[] =>
  items
    .map((item) => item.text.trim())
    .filter(Boolean)
    .slice(0, limit);
