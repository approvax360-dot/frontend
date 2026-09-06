export type NoteItemType = 'text' | 'checklist';

export interface NotePerson {
  id: string;
  name: string;
  email: string;
}

export interface NoteLinkedTask {
  id: string;
  title: string;
  status: string;
}

export interface NoteItem {
  id: string;
  noteId?: string;
  text: string;
  type: NoteItemType;
  completed: boolean;
  assigneeId: string | null;
  assignee?: NotePerson | null;
  dueDate: string | null;
  taskId: string | null;
  task?: NoteLinkedTask | null;
  position: number;
}

export interface Note {
  id: string;
  title: string;
  createdById: string;
  organizationId?: string | null;
  createdAt: string;
  updatedAt: string;
  items: NoteItem[];
}

export interface NoteListItem extends Omit<Note, 'items'> {
  items: Array<Pick<NoteItem, 'id' | 'text' | 'type' | 'completed'>>;
}
