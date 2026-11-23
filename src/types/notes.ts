export type NoteItemType = 'text' | 'checklist';
export type NoteAccessRole = 'owner' | 'viewer' | 'editor';
export type NoteShareRole = 'viewer' | 'editor';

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
  createdBy?: NotePerson | null;
  organizationId?: string | null;
  createdAt: string;
  updatedAt: string;
  items: NoteItem[];
  accessRole?: NoteAccessRole;
  isOwner?: boolean;
  canEdit?: boolean;
}

export interface NoteListItem extends Omit<Note, 'items'> {
  items: Array<Pick<NoteItem, 'id' | 'text' | 'type' | 'completed'>>;
}

export interface NotePermission {
  id: string;
  noteId: string;
  userId: string;
  role: NoteShareRole;
  grantedBy?: string | null;
  grantedAt: string;
  user: NotePerson;
  grantedByUser?: NotePerson | null;
}
