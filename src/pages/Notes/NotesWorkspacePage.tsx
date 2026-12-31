import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../../services/api';
import { detailPage } from '../../components/detail/styles';
import NoteItemRow from '../../components/notes/NoteItemRow';
import NoteItemMetaPopover from '../../components/notes/NoteItemMetaPopover';
import ConvertToTaskSheet from '../../components/notes/ConvertToTaskSheet';
import NotesListSidebar from '../../components/notes/NotesListSidebar';
import ShareNoteModal from '../../components/notes/ShareNoteModal';
import { useNotesList } from '../../hooks/useNotesList';
import type { Note, NoteItem, NotePerson } from '../../types/notes';
import { createBlankItem } from '../../utils/notes';
import { useAuth } from '../../contexts/AuthContext';
import { useListSort } from '../../hooks/useListSort';
import { sortByTime, timeOf } from '../../utils/listSort';
import { confirmDelete } from '../../components/Common/confirmDelete';

interface ProjectOption {
  id: string;
  name: string;
  isArchived?: boolean;
}

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

const serializeItems = (items: NoteItem[]) =>
  items.map((item, index) => ({
    id: item.id,
    text: item.text,
    type: item.type,
    completed: item.completed,
    assigneeId: item.assigneeId,
    dueDate: item.dueDate,
    taskId: item.taskId,
    position: index,
  }));

export default function NotesWorkspacePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { notes, loading: listLoading, creating, createNote, patchNote, removeNote } = useNotesList();
  const { order: notesOrder } = useListSort('notes');
  const sortedNotes = useMemo(
    () => sortByTime(notes, notesOrder, (note) => timeOf(note.updatedAt, note.createdAt)),
    [notes, notesOrder],
  );

  const [note, setNote] = useState<Note | null>(null);
  const [title, setTitle] = useState('');
  const [items, setItems] = useState<NoteItem[]>([]);
  const [editorLoading, setEditorLoading] = useState(Boolean(id));
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [focusId, setFocusId] = useState<string | null>(null);
  const [metaItemId, setMetaItemId] = useState<string | null>(null);
  const [metaAnchor, setMetaAnchor] = useState<DOMRect | null>(null);
  const [convertItemId, setConvertItemId] = useState<string | null>(null);
  const [converting, setConverting] = useState(false);
  const [convertError, setConvertError] = useState<string | null>(null);
  const [users, setUsers] = useState<NotePerson[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);

  const titleRef = useRef(title);
  const itemsRef = useRef(items);
  const saveTimer = useRef<number | null>(null);
  const saveGeneration = useRef(0);
  titleRef.current = title;
  itemsRef.current = items;

  const canEdit = Boolean(note) && note?.canEdit !== false && note?.accessRole !== 'viewer';
  const isOwner = Boolean(
    note &&
      (note.isOwner === true ||
        note.accessRole === 'owner' ||
        (!!user?.id && note.createdById === user.id)),
  );

  const persist = useCallback(async () => {
    if (!id || !canEdit) return;
    const generation = ++saveGeneration.current;
    setSaveStatus('saving');
    try {
      const response = await api.notes.update(id, {
        title: titleRef.current,
        items: serializeItems(itemsRef.current),
      });
      if (generation !== saveGeneration.current) return;
      const saved = response.data as Note;
      setNote(saved);
      patchNote(saved.id, {
        title: saved.title,
        updatedAt: saved.updatedAt,
        accessRole: saved.accessRole,
        isOwner: saved.isOwner,
        canEdit: saved.canEdit,
      });
      setItems((current) => {
        const byId = new Map(saved.items.map((item) => [item.id, item]));
        return current.map((item) => {
          const next = byId.get(item.id);
          if (!next) return item;
          return {
            ...item,
            assignee: next.assignee ?? item.assignee,
            task: next.task ?? item.task,
            taskId: next.taskId ?? item.taskId,
          };
        });
      });
      setSaveStatus('saved');
    } catch (error) {
      console.error('Failed to save note', error);
      if (generation === saveGeneration.current) setSaveStatus('error');
    }
  }, [id, canEdit, patchNote]);

  const scheduleSave = useCallback(() => {
    if (!canEdit) return;
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      void persist();
    }, 500);
  }, [canEdit, persist]);

  useEffect(() => {
    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!id) {
      setNote(null);
      setTitle('');
      setItems([]);
      setEditorLoading(false);
      setLoadError(null);
      return;
    }
    let cancelled = false;
    setEditorLoading(true);
    setLoadError(null);
    setShareOpen(false);
    const load = async () => {
      try {
        const [noteRes, usersRes, projectsRes] = await Promise.all([
          api.notes.get(id),
          users.length ? Promise.resolve({ data: users }) : api.get('/users').catch(() => ({ data: [] })),
          projects.length ? Promise.resolve({ data: projects }) : api.get('/projects').catch(() => ({ data: [] })),
        ]);
        if (cancelled) return;
        const loaded = noteRes.data as Note;
        setNote(loaded);
        setTitle(loaded.title ?? '');
        setItems(loaded.items?.length ? loaded.items : [createBlankItem('text', 0)]);
        setUsers(usersRes.data || []);
        setProjects(projectsRes.data || []);
      } catch (error) {
        console.error('Failed to load note', error);
        if (!cancelled) setLoadError('This note could not be found.');
      } finally {
        if (!cancelled) setEditorLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const updateItem = (itemId: string, patch: Partial<NoteItem>) => {
    if (!canEdit) return;
    setItems((current) =>
      current.map((item) => {
        if (item.id !== itemId) return item;
        const next = { ...item, ...patch };
        if (next.type === 'text') {
          next.completed = false;
          next.assigneeId = null;
          next.assignee = null;
          next.dueDate = null;
        }
        if (patch.assigneeId !== undefined) {
          next.assignee =
            patch.assignee !== undefined
              ? patch.assignee
              : users.find((entry) => entry.id === patch.assigneeId) ?? null;
        }
        return next;
      }),
    );
    scheduleSave();
  };

  const insertAfter = (itemId: string) => {
    if (!canEdit) return;
    setItems((current) => {
      const index = current.findIndex((item) => item.id === itemId);
      if (index < 0) return current;
      const source = current[index];
      const created = createBlankItem(source.type === 'checklist' ? 'checklist' : 'text', index + 1);
      const next = [...current.slice(0, index + 1), created, ...current.slice(index + 1)].map(
        (item, position) => ({ ...item, position }),
      );
      setFocusId(created.id);
      return next;
    });
    scheduleSave();
  };

  const removeItem = (itemId: string) => {
    if (!canEdit) return;
    setItems((current) => {
      if (current.length <= 1) {
        const only = current[0];
        if (only && only.text === '') return current;
        const blank = createBlankItem('text', 0);
        setFocusId(blank.id);
        return [blank];
      }
      const index = current.findIndex((item) => item.id === itemId);
      const next = current.filter((item) => item.id !== itemId).map((item, position) => ({ ...item, position }));
      const focus = next[Math.max(0, index - 1)];
      setFocusId(focus?.id ?? null);
      return next;
    });
    scheduleSave();
  };

  const handleDelete = async () => {
    if (!id || !isOwner) return;
    if (!(await confirmDelete({ title: 'Delete note' }))) return;
    try {
      await api.notes.delete(id);
      removeNote(id);
      const remaining = notes.filter((entry) => entry.id !== id);
      navigate(remaining[0] ? `/notes/${remaining[0].id}` : '/notes');
    } catch (error) {
      console.error('Failed to delete note', error);
    }
  };

  const metaItem = useMemo(
    () => items.find((item) => item.id === metaItemId) ?? null,
    [items, metaItemId],
  );
  const convertItem = useMemo(
    () => items.find((item) => item.id === convertItemId) ?? null,
    [items, convertItemId],
  );

  const handleConvert = async (payload: {
    title: string;
    description: string;
    projectId: string;
    assigneeId: string | null;
    dueDate: string | null;
    approvalType: '360';
  }) => {
    if (!id || !convertItem || !canEdit) return;
    setConverting(true);
    setConvertError(null);
    try {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
      await persist();
      const taskRes = await api.post('/tasks', {
        title: payload.title,
        description: payload.description || payload.title,
        projectId: payload.projectId,
        assigneeId: payload.assigneeId,
        ...(payload.assigneeId ? { assigneeType: 'user' } : {}),
        dueDate: payload.dueDate,
        approvalType: '360',
      });
      const taskId: string = taskRes.data.id;
      const response = await api.notes.updateItem(id, convertItem.id, {
        taskId,
        assigneeId: payload.assigneeId,
        dueDate: payload.dueDate,
        text: convertItem.text,
      });
      const saved = response.data as Note;
      setNote(saved);
      setItems(saved.items);
      setConvertItemId(null);
      setMetaItemId(null);
    } catch (error: any) {
      console.error('Failed to convert to task', error);
      setConvertError(error.response?.data?.error || 'Could not create the task.');
    } finally {
      setConverting(false);
    }
  };

  const showListOnMobile = !id;

  return (
    <div className={`flex h-full min-h-0 ${detailPage.bg}`}>
      <div className={showListOnMobile ? 'flex h-full w-full md:w-auto' : 'hidden h-full md:flex'}>
        {listLoading ? (
          <div className="flex h-full w-full flex-col border-r border-border-subtle bg-surface-sunken md:w-[240px]">
            <div className="px-3 py-4">
              <div className="h-6 w-20 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
            </div>
          </div>
        ) : (
          <NotesListSidebar
            notes={sortedNotes}
            activeId={id}
            creating={creating}
            onSelect={(noteId) => navigate(`/notes/${noteId}`)}
            onCreate={() => void createNote()}
          />
        )}
      </div>

      <section className={showListOnMobile ? 'hidden min-w-0 flex-1 md:flex md:flex-col' : 'flex min-w-0 flex-1 flex-col'}>
        {id ? (
          <>
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-3 py-2 dark:border-slate-800 sm:px-5">
              <button
                type="button"
                onClick={() => {
                  if (saveTimer.current) window.clearTimeout(saveTimer.current);
                  void persist();
                  navigate('/notes');
                }}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-sm text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 md:hidden"
              >
                Notes
              </button>
              <span className="hidden text-caption text-ink-caption md:inline">
                {!canEdit
                  ? 'View only'
                  : saveStatus === 'saving'
                    ? 'Saving'
                    : saveStatus === 'error'
                      ? 'Couldn’t save'
                      : saveStatus === 'saved'
                        ? 'Saved'
                        : note?.accessRole === 'editor'
                          ? 'Shared with you'
                          : ''}
              </span>
              <div className="ml-auto flex items-center gap-1">
                {note && (
                  <button
                    type="button"
                    onClick={() => setShareOpen(true)}
                    className={detailPage.btnGhost}
                  >
                    Share
                  </button>
                )}
                {isOwner && (
                  <button type="button" onClick={handleDelete} className={detailPage.btnGhost}>
                    Delete
                  </button>
                )}
              </div>
            </div>

            {editorLoading ? (
              <div className="px-5 pt-8">
                <div className="h-8 w-1/2 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
              </div>
            ) : loadError || !note ? (
              <div className="px-5 py-16 text-center">
                <p className="font-hand text-xl text-slate-500">{loadError || 'Note not found.'}</p>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto px-4 pb-24 pt-6 sm:px-8">
                <input
                  value={title}
                  readOnly={!canEdit}
                  onChange={(event) => {
                    if (!canEdit) return;
                    const nextTitle = event.target.value;
                    setTitle(nextTitle);
                    patchNote(id, { title: nextTitle });
                    scheduleSave();
                  }}
                  placeholder="Title"
                  className="w-full bg-transparent font-hand text-[36px] font-medium leading-tight text-slate-900 placeholder:text-slate-300 focus:outline-none read-only:cursor-default dark:text-slate-100 dark:placeholder:text-slate-600"
                />
                {!isOwner && note?.createdBy?.name && (
                  <p className="mt-1 text-caption text-ink-caption">
                    Shared by {note.createdBy.name}
                  </p>
                )}
                <div className="mt-6 space-y-0.5">
                  {items.map((item) => (
                    <NoteItemRow
                      key={item.id}
                      item={item}
                      autoFocus={canEdit && focusId === item.id}
                      readOnly={!canEdit}
                      onChange={(patch) => updateItem(item.id, patch)}
                      onInsertAfter={() => insertAfter(item.id)}
                      onRemove={() => removeItem(item.id)}
                      onOpenMeta={(anchor) => {
                        if (!canEdit) return;
                        setMetaItemId(item.id);
                        setMetaAnchor(anchor);
                      }}
                    />
                  ))}
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="hidden flex-1 items-center justify-center md:flex">
            <p className="font-hand text-2xl text-slate-400">Select a note</p>
          </div>
        )}
      </section>

      {metaItem && metaAnchor && canEdit && (
        <NoteItemMetaPopover
          item={metaItem}
          users={users}
          anchor={metaAnchor}
          onClose={() => {
            setMetaItemId(null);
            setMetaAnchor(null);
          }}
          onChange={(patch) => updateItem(metaItem.id, patch)}
          onConvertToTask={() => {
            setConvertItemId(metaItem.id);
            setConvertError(null);
            setMetaItemId(null);
            setMetaAnchor(null);
          }}
        />
      )}

      {convertItem && canEdit && (
        <ConvertToTaskSheet
          item={convertItem}
          users={users}
          projects={projects}
          submitting={converting}
          error={convertError}
          onClose={() => {
            if (!converting) {
              setConvertItemId(null);
              setConvertError(null);
            }
          }}
          onSubmit={handleConvert}
        />
      )}

      {shareOpen && note && id && (
        <ShareNoteModal
          noteId={id}
          noteTitle={title || note.title}
          isOwner={isOwner}
          onClose={() => setShareOpen(false)}
        />
      )}
    </div>
  );
}
