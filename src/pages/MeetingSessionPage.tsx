import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../services/api';
import { meetingRoute } from '../utils/meetingsV2';
import { useToast } from '../hooks/useToast';
import ToastContainer from '../components/ToastContainer';
import PreReadPanel from '../components/mom/PreReadPanel';
import MeetingSessionOverduePanel from '../components/mom/MeetingSessionOverduePanel';
import CarriedForwardSection, {
  getCarriedItems,
  isCarriedOrContainer,
} from '../components/mom/CarriedForwardSection';
import SearchableUserSelect from '../components/SearchableUserSelect';
import ModernCalendar from '../components/shared/ModernCalendar';
import { format } from 'date-fns';

interface User {
  id: string;
  name: string;
  email: string;
}

interface AgendaItemRow {
  id: string;
  title: string;
  description?: string | null;
  category: string;
  parentAgendaItemId?: string | null;
  itemNumber: number;
  displayNumber?: string | null;
  discussedAt?: string | null;
  discussionNotes?: string | null;
  assignedToId?: string | null;
  reportToId?: string | null;
  dueDate?: string | null;
  priority?: string | null;
  isCarriedForward?: boolean;
  taskId?: string | null;
  assignedTo?: User | null;
  reportTo?: User | null;
}

interface DocumentRow {
  id: string;
  title: string;
  meetingPhase?: string;
  meetingDate?: string | null;
  agendaItems: AgendaItemRow[];
}

type FinishWarning = {
  type: string;
  agendaItemId?: string;
  taskId?: string;
  title: string;
  message: string;
};

type UndiscussedTopic = {
  id: string;
  title: string;
  documentId: string;
  candidateType: 'topic';
};

export default function MeetingSessionPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toasts, showToast, removeToast } = useToast();
  const [document, setDocument] = useState<DocumentRow | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [finishWarnings, setFinishWarnings] = useState<FinishWarning[] | null>(null);
  const [undiscussedTopics, setUndiscussedTopics] = useState<UndiscussedTopic[]>([]);
  const [selectedCarryIds, setSelectedCarryIds] = useState<Set<string>>(new Set());
  const [finishing, setFinishing] = useState(false);
  const [actionDraft, setActionDraft] = useState<
    Record<string, { title: string; assignedToId: string; reportToId: string; dueDate: Date | null }>
  >({});
  const [newTopicTitle, setNewTopicTitle] = useState('');
  const [newTopicDescription, setNewTopicDescription] = useState('');
  const [addingTopic, setAddingTopic] = useState(false);

  // Keyboard navigation: the "active" topic that Space / `a` act on.
  const [activeIdx, setActiveIdx] = useState(0);
  const blockRefs = useRef<Record<string, HTMLElement | null>>({});
  const actionInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const topicInputRef = useRef<HTMLInputElement | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const [docRes, usersRes] = await Promise.all([
        api.get(`/documents/${id}`),
        api.get('/users'),
      ]);
      setDocument(docRes.data);
      setUsers(usersRes.data || []);
    } catch {
      navigate(meetingRoute(id));
    } finally {
      setLoading(false);
    }
  }, [id, navigate]);

  useEffect(() => {
    load();
  }, [load]);

  const discussionBlocks = useMemo(() => {
    if (!document?.agendaItems) return [];
    return document.agendaItems.filter(
      (i) =>
        i.category !== 'action_item' &&
        !i.parentAgendaItemId &&
        !isCarriedOrContainer(i)
    );
  }, [document]);

  const carriedItems = useMemo(
    () => (document?.agendaItems ? getCarriedItems(document.agendaItems) : []),
    [document]
  );

  const actionsByParent = useMemo(() => {
    const map = new Map<string, AgendaItemRow[]>();
    document?.agendaItems
      ?.filter((i) => i.category === 'action_item' && i.parentAgendaItemId)
      .forEach((a) => {
        const key = a.parentAgendaItemId!;
        if (!map.has(key)) map.set(key, []);
        map.get(key)!.push(a);
      });
    return map;
  }, [document]);

  const discussedCount = discussionBlocks.filter((b) => b.discussedAt).length;

  const jumpToBlock = useCallback(
    (idx: number) => {
      const block = discussionBlocks[idx];
      if (!block) return;
      setActiveIdx(idx);
      blockRefs.current[block.id]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    },
    [discussionBlocks],
  );

  const patchItem = useCallback(
    async (itemId: string, patch: { discussed?: boolean; discussionNotes?: string }) => {
      setSavingId(itemId);
      try {
        const res = await api.patch(`/documents/agenda-items/${itemId}/session`, patch);
        setDocument((prev) =>
          prev
            ? {
                ...prev,
                agendaItems: prev.agendaItems.map((a) =>
                  a.id === itemId
                    ? {
                        ...a,
                        discussedAt: res.data.discussedAt,
                        discussionNotes: res.data.discussionNotes,
                      }
                    : a
                ),
              }
            : prev
        );
      } catch {
        showToast('Failed to save', 'error');
      } finally {
        setSavingId(null);
      }
    },
    [showToast]
  );

  // Keyboard shortcuts: j/k or arrows to move, Space toggles discussed,
  // `a` focuses the active topic's add-action input, `t` focuses add-topic.
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }
      if (finishWarnings || discussionBlocks.length === 0) return;

      if (e.key === 'j' || e.key === 'ArrowDown') {
        e.preventDefault();
        jumpToBlock(Math.min(activeIdx + 1, discussionBlocks.length - 1));
      } else if (e.key === 'k' || e.key === 'ArrowUp') {
        e.preventDefault();
        jumpToBlock(Math.max(activeIdx - 1, 0));
      } else if (e.key === ' ') {
        e.preventDefault();
        const block = discussionBlocks[activeIdx];
        if (block) patchItem(block.id, { discussed: !block.discussedAt });
      } else if (e.key === 'a') {
        e.preventDefault();
        const block = discussionBlocks[activeIdx];
        if (block) {
          blockRefs.current[block.id]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          actionInputRefs.current[block.id]?.focus();
        }
      } else if (e.key === 't') {
        e.preventDefault();
        topicInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        topicInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [activeIdx, discussionBlocks, finishWarnings, jumpToBlock, patchItem]);

  const addAction = async (parentId: string) => {
    const draft = actionDraft[parentId];
    if (!draft?.title?.trim() || !id) return;
    try {
      const res = await api.post(`/documents/${id}/session-actions`, {
        parentAgendaItemId: parentId,
        title: draft.title.trim(),
        assignedToId: draft.assignedToId || undefined,
        reportToId: draft.reportToId || undefined,
        dueDate: draft.dueDate ? format(draft.dueDate, 'yyyy-MM-dd') : undefined,
      });
      setDocument((prev) =>
        prev ? { ...prev, agendaItems: [...prev.agendaItems, res.data] } : prev
      );
      setActionDraft((prev) => {
        const n = { ...prev };
        delete n[parentId];
        return n;
      });
      showToast('Action added', 'success');
    } catch {
      showToast('Failed to add action item', 'error');
    }
  };

  const addTopic = async () => {
    if (!newTopicTitle.trim() || !id) return;
    setAddingTopic(true);
    try {
      const res = await api.post(`/documents/${id}/session-topics`, {
        title: newTopicTitle.trim(),
        description: newTopicDescription.trim() || undefined,
      });
      setDocument((prev) =>
        prev ? { ...prev, agendaItems: [...prev.agendaItems, res.data] } : prev
      );
      setNewTopicTitle('');
      setNewTopicDescription('');
      showToast('Topic added', 'success');
    } catch {
      showToast('Failed to add topic', 'error');
    } finally {
      setAddingTopic(false);
    }
  };

  const finishMeeting = async (force = false, carryIds?: Set<string>) => {
    if (!id) return;
    setFinishing(true);
    try {
      const carryForwardOnFinish =
        carryIds && carryIds.size > 0
          ? undiscussedTopics
              .filter((t) => carryIds.has(t.id))
              .map((t) => ({
                agendaItemId: t.id,
                documentId: t.documentId,
                candidateType: 'topic',
              }))
          : undefined;

      await api.post(`/documents/${id}/finish-meeting`, {
        force,
        applySummary: true,
        carryForwardOnFinish,
      });
      setFinishWarnings(null);
      setUndiscussedTopics([]);
      // Resolve in place: land on the meeting workspace in its Wrap-up state,
      // not the edit form.
      navigate(meetingRoute(id));
    } catch (err: any) {
      if (err.response?.status === 409 && err.response?.data?.warnings) {
        setFinishWarnings(err.response.data.warnings);
        const topics: UndiscussedTopic[] = err.response.data.undiscussedTopics || [];
        setUndiscussedTopics(topics);
        setSelectedCarryIds(new Set(topics.map((t) => t.id)));
      } else {
        showToast(err.response?.data?.error || 'Failed to finish meeting', 'error');
      }
    } finally {
      setFinishing(false);
    }
  };

  if (loading || !document) {
    return (
      <div className="flex h-full items-center justify-center bg-slate-50 dark:bg-slate-900">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-indigo-400 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-slate-50 dark:bg-slate-900">
      <ToastContainer toasts={toasts} onRemove={removeToast} />
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 sm:px-6">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
              Live meeting
            </p>
            <h1 className="truncate text-lg font-semibold text-slate-900 dark:text-slate-100">
              {document.title}
            </h1>
            <p className="text-xs text-slate-500">
              {discussedCount}/{discussionBlocks.length} topics discussed
              <span className="ml-2 hidden text-slate-400 sm:inline">
                Space discussed · A add action · T add topic · J/K move
              </span>
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              onClick={() => navigate(meetingRoute(id!))}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 dark:border-slate-600 dark:text-slate-200"
            >
              Exit
            </button>
            <button
              type="button"
              onClick={() => finishMeeting(false)}
              disabled={finishing}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {finishing ? 'Finishing…' : 'Finish meeting'}
            </button>
          </div>
        </div>
        {/* Persistent topic progress rail */}
        {discussionBlocks.length > 0 && (
          <div className="mx-auto mt-2 flex max-w-4xl items-center gap-1 overflow-x-auto">
            {discussionBlocks.map((block, idx) => (
              <button
                key={block.id}
                type="button"
                onClick={() => jumpToBlock(idx)}
                title={block.title}
                className={`h-1.5 min-w-[1.25rem] flex-1 rounded-full transition-colors ${
                  block.discussedAt
                    ? 'bg-emerald-500'
                    : idx === activeIdx
                      ? 'bg-indigo-500'
                      : 'bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600'
                }`}
              />
            ))}
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 overflow-y-auto px-4 py-6 sm:px-6">
        <PreReadPanel documentId={id!} defaultCollapsed hideOverdueSection />

        <CarriedForwardSection
          items={carriedItems}
          variant="session"
          savingId={savingId}
          onToggleReviewed={(itemId, reviewed) => patchItem(itemId, { discussed: reviewed })}
          onSaveNote={(itemId, note) => patchItem(itemId, { discussionNotes: note })}
        />

        <MeetingSessionOverduePanel documentId={id!} />

        {discussionBlocks.map((block, idx) => {
          const actions = actionsByParent.get(block.id) || [];
          const draft = actionDraft[block.id] || {
            title: '',
            assignedToId: '',
            reportToId: '',
            dueDate: null,
          };
          const isDiscussed = Boolean(block.discussedAt);
          const isActive = idx === activeIdx;

          return (
            <section
              key={block.id}
              ref={(el) => (blockRefs.current[block.id] = el)}
              onClick={() => setActiveIdx(idx)}
              className={`rounded-xl border bg-white p-4 shadow-sm transition-shadow dark:bg-slate-800/80 ${
                isDiscussed
                  ? 'border-emerald-200 dark:border-emerald-800/50'
                  : 'border-slate-200 dark:border-slate-700'
              } ${isActive ? 'ring-2 ring-indigo-400/40' : ''}`}
            >
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={isDiscussed}
                  onChange={(e) => patchItem(block.id, { discussed: e.target.checked })}
                  className="mt-1 h-5 w-5 rounded border-slate-300 text-indigo-600"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {block.displayNumber && (
                      <span className="text-xs font-bold text-indigo-600">{block.displayNumber}</span>
                    )}
                    {block.isCarriedForward && (
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-800">
                        Carried forward
                      </span>
                    )}
                    <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      {block.title}
                    </h2>
                    {savingId === block.id && (
                      <span className="text-xs text-slate-400">Saving…</span>
                    )}
                  </div>
                  {block.description && (
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{block.description}</p>
                  )}
                  <textarea
                    className="mt-3 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
                    rows={3}
                    placeholder="Discussion notes…"
                    defaultValue={block.discussionNotes || ''}
                    onBlur={(e) => {
                      const v = e.target.value;
                      if (v !== (block.discussionNotes || '')) {
                        patchItem(block.id, { discussionNotes: v });
                      }
                    }}
                  />

                  {actions.length > 0 && (
                    <ul className="mt-3 space-y-1 border-t border-slate-100 pt-3 dark:border-slate-700">
                      {actions.map((a) => (
                        <li key={a.id} className="flex flex-wrap gap-2 text-xs text-slate-600 dark:text-slate-300">
                          <span className="font-medium text-slate-800 dark:text-slate-100">{a.title}</span>
                          {a.isCarriedForward && (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-800">Carried forward</span>
                          )}
                          {a.assignedTo?.name && <span>→ {a.assignedTo.name}</span>}
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="mt-3 rounded-lg border border-dashed border-slate-200 p-3 dark:border-slate-600">
                    <p className="mb-2 text-xs font-semibold uppercase text-slate-500">Add action</p>
                    <input
                      type="text"
                      ref={(el) => (actionInputRefs.current[block.id] = el)}
                      value={draft.title}
                      onChange={(e) =>
                        setActionDraft((prev) => ({
                          ...prev,
                          [block.id]: { ...draft, title: e.target.value },
                        }))
                      }
                      placeholder="Action title"
                      className="mb-2 w-full rounded border border-slate-200 px-2 py-1.5 text-sm dark:border-slate-600 dark:bg-slate-900"
                    />
                    <div className="grid gap-2 sm:grid-cols-3">
                      <SearchableUserSelect
                        users={users}
                        value={draft.assignedToId || null}
                        onChange={(uid) =>
                          setActionDraft((prev) => ({
                            ...prev,
                            [block.id]: { ...draft, assignedToId: uid || '' },
                          }))
                        }
                        placeholder="Assignee"
                        className="w-full"
                      />
                      <SearchableUserSelect
                        users={users}
                        value={draft.reportToId || null}
                        onChange={(uid) =>
                          setActionDraft((prev) => ({
                            ...prev,
                            [block.id]: { ...draft, reportToId: uid || '' },
                          }))
                        }
                        placeholder="Report to"
                        className="w-full"
                      />
                      <ModernCalendar
                        value={draft.dueDate}
                        onChange={(d) =>
                          setActionDraft((prev) => ({
                            ...prev,
                            [block.id]: { ...draft, dueDate: d },
                          }))
                        }
                        placeholder="Due date"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => addAction(block.id)}
                      disabled={!draft.title.trim()}
                      className="mt-2 rounded bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                    >
                      Add action
                    </button>
                  </div>
                </div>
              </div>
            </section>
          );
        })}

        <section className="rounded-xl border border-dashed border-indigo-300 bg-indigo-50/30 p-4 dark:border-indigo-800 dark:bg-indigo-950/20">
          <h3 className="text-sm font-semibold text-indigo-900 dark:text-indigo-200">Add discussion topic</h3>
          <p className="mt-1 text-xs text-indigo-700/80 dark:text-indigo-300/80">
            For items raised during the meeting that were not on the original agenda.
          </p>
          <input
            type="text"
            ref={topicInputRef}
            value={newTopicTitle}
            onChange={(e) => setNewTopicTitle(e.target.value)}
            placeholder="Topic title"
            className="mt-3 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
          />
          <textarea
            value={newTopicDescription}
            onChange={(e) => setNewTopicDescription(e.target.value)}
            placeholder="Optional context"
            rows={2}
            className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
          />
          <button
            type="button"
            onClick={addTopic}
            disabled={!newTopicTitle.trim() || addingTopic}
            className="mt-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {addingTopic ? 'Adding…' : 'Add topic'}
          </button>
        </section>
      </main>

      {finishWarnings && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[85vh] w-full max-w-lg overflow-auto rounded-xl bg-white p-6 shadow-xl dark:bg-slate-800">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Review before finishing
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-300">
              {finishWarnings.map((w) => (
                <li key={w.agendaItemId || w.taskId || w.message}>• {w.message}</li>
              ))}
            </ul>

            {undiscussedTopics.length > 0 && (
              <div className="mt-4 rounded-lg border border-violet-200 bg-violet-50/50 p-3 dark:border-violet-800 dark:bg-violet-950/30">
                <p className="text-sm font-medium text-violet-900 dark:text-violet-200">
                  Carry undiscussed topics to next meeting?
                </p>
                <ul className="mt-2 space-y-2">
                  {undiscussedTopics.map((t) => (
                    <li key={t.id} className="flex items-start gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={selectedCarryIds.has(t.id)}
                        onChange={(e) => {
                          setSelectedCarryIds((prev) => {
                            const next = new Set(prev);
                            if (e.target.checked) next.add(t.id);
                            else next.delete(t.id);
                            return next;
                          });
                        }}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-violet-600"
                      />
                      <span>{t.title}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-6 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setFinishWarnings(null);
                  setUndiscussedTopics([]);
                }}
                className="rounded-lg border px-4 py-2 text-sm"
              >
                Go back
              </button>
              <button
                type="button"
                onClick={() => finishMeeting(true, selectedCarryIds)}
                disabled={finishing}
                className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white"
              >
                Finish anyway
                {selectedCarryIds.size > 0 ? ` & carry ${selectedCarryIds.size}` : ''}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
