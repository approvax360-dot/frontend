import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { format } from 'date-fns';
import api from '../services/api';
import { meetingRoute } from '../utils/meetingsV2';
import { composeSessionNotes, parseSessionNotes } from '../utils/meetingSessionNotes';
import { useToast } from '../hooks/useToast';
import { useMeetingKeyboard } from '../hooks/useMeetingKeyboard';
import { useMeetingTimer } from '../hooks/useMeetingTimer';
import ToastContainer from '../components/ToastContainer';
import DetailPageSkeleton from '../components/detail/DetailPageSkeleton';
import { detailPage } from '../components/detail/styles';
import MeetingControlBar from '../components/meeting/MeetingControlBar';
import ActiveTopicPanel from '../components/meeting/ActiveTopicPanel';
import CollapsedTopicRow from '../components/meeting/CollapsedTopicRow';
import NewTopicCapture from '../components/meeting/NewTopicCapture';
import MeetingShortcutsOverlay from '../components/meeting/MeetingShortcutsOverlay';
import MeetingMemoryStrip from '../components/meeting/MeetingMemoryStrip';
import ParkingLotPanel from '../components/meeting/ParkingLotPanel';
import MeetingCommandPalette, { type MeetingCommand } from '../components/meeting/MeetingCommandPalette';
import MeetingTimelinePeek from '../components/meeting/MeetingTimelinePeek';
import PreReadPanel from '../components/mom/PreReadPanel';
import MeetingSessionOverduePanel from '../components/mom/MeetingSessionOverduePanel';
import CarriedForwardSection, {
  getCarriedItems,
  isCarriedOrContainer,
} from '../components/mom/CarriedForwardSection';
import type { ActionDraft } from '../components/meeting/ActionCapture';
import type { ActionEditDraft } from '../components/meeting/ActionEditRow';
import {
  recentDecisions,
  type ParkingLotItem,
  type SessionEvent,
} from '../utils/meetingSessionState';
import { confirmDelete } from '../components/Common/confirmDelete';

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
  meetingStartedAt?: string | null;
  sessionEvents?: SessionEvent[] | null;
  parkingLotItems?: ParkingLotItem[] | null;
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

type TopicDraft = {
  discussionNotes: string;
  decision: string;
};

const emptyActionDraft = (): ActionDraft => ({
  title: '',
  assignedToId: '',
  dueDate: null,
});

const parseDateValue = (value: string | null | undefined): Date | null => {
  if (!value) return null;
  const dt = new Date(value);
  if (isNaN(dt.getTime())) return null;
  return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate(), 0, 0, 0, 0);
};

const draftFromAction = (action: AgendaItemRow): ActionEditDraft => ({
  title: action.title,
  assignedToId: action.assignedToId || '',
  reportToId: action.reportToId || '',
  dueDate: parseDateValue(action.dueDate),
  priority: action.priority || '',
});

function draftsFromDocument(items: AgendaItemRow[]): Record<string, TopicDraft> {
  const out: Record<string, TopicDraft> = {};
  for (const item of items) {
    if (item.category === 'action_item' || item.parentAgendaItemId) continue;
    out[item.id] = parseSessionNotes(item.discussionNotes);
  }
  return out;
}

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
  const [actionDraft, setActionDraft] = useState<ActionDraft>(emptyActionDraft());
  const [newTopicTitle, setNewTopicTitle] = useState('');
  const [newTopicDescription, setNewTopicDescription] = useState('');
  const [addingTopic, setAddingTopic] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showPrepPanels, setShowPrepPanels] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const [topicDrafts, setTopicDrafts] = useState<Record<string, TopicDraft>>({});
  const [sessionEvents, setSessionEvents] = useState<SessionEvent[]>([]);
  const [parkingLotItems, setParkingLotItems] = useState<ParkingLotItem[]>([]);
  const [meetingStartedAt, setMeetingStartedAt] = useState<string | null>(null);
  const [addingParking, setAddingParking] = useState(false);
  const [promotingId, setPromotingId] = useState<string | null>(null);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [showParkingLot, setShowParkingLot] = useState(false);
  const [editingActionId, setEditingActionId] = useState<string | null>(null);
  const [actionEditDraft, setActionEditDraft] = useState<ActionEditDraft | null>(null);
  const [savingActionEdit, setSavingActionEdit] = useState(false);

  const notesRef = useRef<HTMLTextAreaElement | null>(null);
  const decisionRef = useRef<HTMLInputElement | null>(null);
  const actionTitleRef = useRef<HTMLInputElement | null>(null);
  const topicInputRef = useRef<HTMLInputElement | null>(null);
  const parkingInputRef = useRef<HTMLInputElement | null>(null);

  const refreshSessionState = useCallback(async () => {
    if (!id) return;
    try {
      const res = await api.get(`/documents/${id}/session-context`);
      setSessionEvents(res.data.sessionEvents ?? []);
      setParkingLotItems(res.data.parkingLotItems ?? []);
      if (res.data.meetingStartedAt) {
        setMeetingStartedAt(res.data.meetingStartedAt);
      }
    } catch {
      /* non-blocking */
    }
  }, [id]);

  const applyDocumentSessionFields = useCallback((doc: DocumentRow) => {
    setSessionEvents(Array.isArray(doc.sessionEvents) ? doc.sessionEvents : []);
    setParkingLotItems(Array.isArray(doc.parkingLotItems) ? doc.parkingLotItems : []);
    setMeetingStartedAt(doc.meetingStartedAt ?? null);
  }, []);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const [docRes, usersRes] = await Promise.all([
        api.get(`/documents/${id}`),
        api.get('/users'),
      ]);
      setDocument(docRes.data);
      setTopicDrafts(draftsFromDocument(docRes.data.agendaItems || []));
      applyDocumentSessionFields(docRes.data);
      setUsers(usersRes.data || []);
      void refreshSessionState();
    } catch {
      navigate(meetingRoute(id));
    } finally {
      setLoading(false);
    }
  }, [id, navigate, applyDocumentSessionFields, refreshSessionState]);

  useEffect(() => {
    load();
  }, [load]);

  const discussionBlocks = useMemo(() => {
    if (!document?.agendaItems) return [];
    return document.agendaItems.filter(
      (i) =>
        i.category !== 'action_item' &&
        !i.parentAgendaItemId &&
        !isCarriedOrContainer(i),
    );
  }, [document]);

  const carriedItems = useMemo(
    () => (document?.agendaItems ? getCarriedItems(document.agendaItems) : []),
    [document],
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

  const activeBlock = discussionBlocks[activeIdx] ?? null;
  const activeDraft = activeBlock ? topicDrafts[activeBlock.id] ?? { discussionNotes: '', decision: '' } : null;

  const discussedCount = discussionBlocks.filter((b) => b.discussedAt).length;
  const pendingActions = document?.agendaItems.filter((i) => i.category === 'action_item').length ?? 0;
  const decisionCount =
    sessionEvents.filter((e) => e.type === 'decision_recorded').length ||
    Object.values(topicDrafts).filter((d) => d.decision.trim()).length;
  const memoryDecisions = useMemo(() => recentDecisions(sessionEvents), [sessionEvents]);
  const elapsedLabel = useMeetingTimer(meetingStartedAt);

  const setActiveDraft = useCallback((patch: Partial<TopicDraft>) => {
    if (!activeBlock) return;
    setTopicDrafts((prev) => ({
      ...prev,
      [activeBlock.id]: { ...(prev[activeBlock.id] ?? { discussionNotes: '', decision: '' }), ...patch },
    }));
  }, [activeBlock]);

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
                    : a,
                ),
              }
            : prev,
        );
        void refreshSessionState();
      } catch {
        showToast('Failed to save', 'error');
      } finally {
        setSavingId(null);
      }
    },
    [showToast, refreshSessionState],
  );

  const saveActiveNotes = useCallback(async () => {
    if (!activeBlock || !activeDraft) return;
    const composed = composeSessionNotes(activeDraft.decision, activeDraft.discussionNotes);
    const stored = activeBlock.discussionNotes || '';
    if (composed === stored.trim()) return;
    await patchItem(activeBlock.id, { discussionNotes: composed || undefined });
  }, [activeBlock, activeDraft, patchItem]);

  const goToTopic = useCallback(
    async (idx: number) => {
      if (idx < 0 || idx >= discussionBlocks.length) return;
      await saveActiveNotes();
      setActiveIdx(idx);
      setActionDraft(emptyActionDraft());
    },
    [discussionBlocks.length, saveActiveNotes],
  );

  const toggleDiscussed = useCallback(
    (discussed?: boolean) => {
      const block = discussionBlocks[activeIdx];
      if (!block) return;
      const next = discussed ?? !block.discussedAt;
      patchItem(block.id, { discussed: next });
    },
    [activeIdx, discussionBlocks, patchItem],
  );

  const addAction = async () => {
    if (!actionDraft.title.trim() || !id || !activeBlock) return;
    try {
      const res = await api.post(`/documents/${id}/session-actions`, {
        parentAgendaItemId: activeBlock.id,
        title: actionDraft.title.trim(),
        assignedToId: actionDraft.assignedToId || undefined,
        dueDate: actionDraft.dueDate ? format(actionDraft.dueDate, 'yyyy-MM-dd') : undefined,
      });
      setDocument((prev) =>
        prev ? { ...prev, agendaItems: [...prev.agendaItems, res.data] } : prev,
      );
      setActionDraft(emptyActionDraft());
      showToast('Action added', 'success');
      actionTitleRef.current?.focus();
      void refreshSessionState();
    } catch {
      showToast('Failed to add action item', 'error');
    }
  };

  const startEditAction = useCallback((action: AgendaItemRow) => {
    setEditingActionId(action.id);
    setActionEditDraft(draftFromAction(action));
  }, []);

  const cancelEditAction = useCallback(() => {
    setEditingActionId(null);
    setActionEditDraft(null);
  }, []);

  const saveActionEdit = useCallback(async () => {
    if (!editingActionId || !actionEditDraft || !actionEditDraft.title.trim()) return;
    setSavingActionEdit(true);
    try {
      const res = await api.patch(`/documents/session-actions/${editingActionId}`, {
        title: actionEditDraft.title.trim(),
        assignedToId: actionEditDraft.assignedToId || null,
        reportToId: actionEditDraft.reportToId || null,
        dueDate: actionEditDraft.dueDate ? format(actionEditDraft.dueDate, 'yyyy-MM-dd') : null,
        priority: actionEditDraft.priority || null,
      });
      setDocument((prev) =>
        prev
          ? {
              ...prev,
              agendaItems: prev.agendaItems.map((a) => (a.id === editingActionId ? { ...a, ...res.data } : a)),
            }
          : prev,
      );
      setEditingActionId(null);
      setActionEditDraft(null);
      showToast('Action updated', 'success');
      void refreshSessionState();
    } catch {
      showToast('Failed to update action item', 'error');
    } finally {
      setSavingActionEdit(false);
    }
  }, [editingActionId, actionEditDraft, showToast, refreshSessionState]);

  const deleteAction = useCallback(
    async (actionId: string) => {
      if (!(await confirmDelete({ title: 'Remove action item', mode: 'hold', actionLabel: 'Remove' }))) return;
      try {
        await api.delete(`/documents/session-actions/${actionId}`);
        setDocument((prev) =>
          prev ? { ...prev, agendaItems: prev.agendaItems.filter((a) => a.id !== actionId) } : prev,
        );
        if (editingActionId === actionId) {
          setEditingActionId(null);
          setActionEditDraft(null);
        }
        showToast('Action removed', 'success');
        void refreshSessionState();
      } catch (err: any) {
        showToast(err.response?.data?.error || 'Failed to remove action item', 'error');
      }
    },
    [editingActionId, showToast, refreshSessionState],
  );

  const addTopic = async () => {
    if (!newTopicTitle.trim() || !id) return;
    setAddingTopic(true);
    try {
      const res = await api.post(`/documents/${id}/session-topics`, {
        title: newTopicTitle.trim(),
        description: newTopicDescription.trim() || undefined,
      });
      setDocument((prev) => {
        if (!prev) return prev;
        const next = { ...prev, agendaItems: [...prev.agendaItems, res.data] };
        setTopicDrafts((drafts) => ({
          ...drafts,
          [res.data.id]: parseSessionNotes(res.data.discussionNotes),
        }));
        return next;
      });
      setNewTopicTitle('');
      setNewTopicDescription('');
      showToast('Topic added', 'success');
      const newBlocks = [...discussionBlocks, res.data];
      setActiveIdx(newBlocks.length - 1);
      void refreshSessionState();
    } catch {
      showToast('Failed to add topic', 'error');
    } finally {
      setAddingTopic(false);
    }
  };

  const addParkingItem = async (title: string) => {
    if (!id || !title.trim()) return;
    setAddingParking(true);
    try {
      const res = await api.post(`/documents/${id}/parking-lot`, {
        title: title.trim(),
        sourceAgendaItemId: activeBlock?.id,
      });
      setParkingLotItems(res.data.parkingLotItems ?? []);
      void refreshSessionState();
      showToast('Added to parking lot', 'success');
      parkingInputRef.current?.focus();
    } catch {
      showToast('Failed to add parking lot item', 'error');
    } finally {
      setAddingParking(false);
    }
  };

  const removeParkingItem = async (itemId: string) => {
    if (!id) return;
    try {
      const res = await api.delete(`/documents/${id}/parking-lot/${itemId}`);
      setParkingLotItems(res.data.parkingLotItems ?? []);
      void refreshSessionState();
    } catch {
      showToast('Failed to remove parking lot item', 'error');
    }
  };

  const promoteParkingItem = async (itemId: string) => {
    if (!id) return;
    setPromotingId(itemId);
    try {
      const res = await api.post(`/documents/${id}/parking-lot/${itemId}/promote`);
      setParkingLotItems(res.data.parkingLotItems ?? []);
      if (res.data.topic) {
        const topicRes = await api.get(`/documents/${id}`);
        setDocument(topicRes.data);
        setTopicDrafts(draftsFromDocument(topicRes.data.agendaItems || []));
        const blocks = topicRes.data.agendaItems.filter(
          (i: AgendaItemRow) =>
            i.category !== 'action_item' && !i.parentAgendaItemId && !isCarriedOrContainer(i),
        );
        const idx = blocks.findIndex((b: AgendaItemRow) => b.id === res.data.topic.id);
        if (idx >= 0) setActiveIdx(idx);
      }
      void refreshSessionState();
      showToast('Promoted to agenda topic', 'success');
    } catch {
      showToast('Failed to promote item', 'error');
    } finally {
      setPromotingId(null);
    }
  };

  const openParkingLot = useCallback(() => {
    setShowParkingLot(true);
    requestAnimationFrame(() => parkingInputRef.current?.focus());
  }, []);

  const insertDecisionReference = (text: string) => {
    if (!activeDraft) return;
    const prefix = activeDraft.discussionNotes.trim();
    const snippet = `(Ref: ${text})`;
    setActiveDraft({
      discussionNotes: prefix ? `${prefix}\n${snippet}` : snippet,
    });
    notesRef.current?.focus();
  };

  const finishMeeting = async (force = false, carryIds?: Set<string>) => {
    if (!id) return;
    await saveActiveNotes();
    setFinishing(true);
    try {
      const carryForwardOnFinish =
        carryIds && carryIds.size > 0
          ? undiscussedTopics
              .filter((t) => carryIds.has(t.id))
              .map((t) => ({
                agendaItemId: t.id,
                documentId: t.documentId,
                candidateType: 'topic' as const,
              }))
          : undefined;

      await api.post(`/documents/${id}/finish-meeting`, {
        force,
        applySummary: true,
        carryForwardOnFinish,
      });
      setFinishWarnings(null);
      setUndiscussedTopics([]);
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

  const meetingCommands = useMemo((): MeetingCommand[] => {
    const cmds: MeetingCommand[] = [
      {
        id: 'action',
        label: 'Capture action',
        shortcut: 'A',
        keywords: 'add action task',
        onSelect: () => actionTitleRef.current?.focus(),
      },
      {
        id: 'decision',
        label: 'Capture decision',
        shortcut: 'D',
        keywords: 'decide',
        onSelect: () => decisionRef.current?.focus(),
      },
      {
        id: 'topic',
        label: 'Add topic',
        shortcut: 'N',
        keywords: 'new agenda',
        onSelect: () => topicInputRef.current?.focus(),
      },
      {
        id: 'parking',
        label: 'Parking lot',
        shortcut: 'P',
        keywords: 'defer later',
        onSelect: () => openParkingLot(),
      },
      {
        id: 'discussed',
        label: 'Mark topic discussed',
        shortcut: 'Space',
        onSelect: () => toggleDiscussed(),
      },
      {
        id: 'shortcuts',
        label: 'Keyboard shortcuts',
        shortcut: '?',
        onSelect: () => setShowShortcuts(true),
      },
      {
        id: 'finish',
        label: 'Finish meeting',
        keywords: 'end close',
        onSelect: () => void finishMeeting(false),
      },
      {
        id: 'exit',
        label: 'Exit live session',
        keywords: 'leave workspace',
        onSelect: () => navigate(meetingRoute(id!)),
      },
    ];
    discussionBlocks.forEach((block, idx) => {
      cmds.unshift({
        id: `topic-${block.id}`,
        label: `Go to: ${block.displayNumber ?? idx + 1}. ${block.title}`,
        keywords: `jump navigate topic ${block.title}`,
        onSelect: () => void goToTopic(idx),
      });
    });
    return cmds;
  }, [discussionBlocks, id, navigate, toggleDiscussed, goToTopic, openParkingLot]);

  useMeetingKeyboard({
    enabled: !finishWarnings && discussionBlocks.length > 0,
    allowInTextarea: true,
    onNextTopic: () => goToTopic(Math.min(activeIdx + 1, discussionBlocks.length - 1)),
    onPrevTopic: () => goToTopic(Math.max(activeIdx - 1, 0)),
    onToggleDiscussed: () => toggleDiscussed(),
    onFocusAction: () => actionTitleRef.current?.focus(),
    onFocusDecision: () => decisionRef.current?.focus(),
    onFocusNewTopic: () => topicInputRef.current?.focus(),
    onFocusParking: () => openParkingLot(),
    onShowShortcuts: () => setShowShortcuts(true),
    onOpenCommandPalette: () => setShowCommandPalette(true),
    onSaveAndNext: async () => {
      await saveActiveNotes();
      if (activeIdx < discussionBlocks.length - 1) {
        setActiveIdx((i) => i + 1);
        setActionDraft(emptyActionDraft());
      }
    },
  });

  useEffect(() => {
    if (!showShortcuts) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowShortcuts(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showShortcuts]);

  if (loading || !document) {
    return <DetailPageSkeleton variant="live" />;
  }

  const topicProgress = discussionBlocks.map((block, idx) => ({
    id: block.id,
    title: block.title,
    displayNumber: block.displayNumber,
    discussed: Boolean(block.discussedAt),
    active: idx === activeIdx,
  }));

  return (
    <div className={`flex h-full flex-col ${detailPage.bgMuted}`}>
      <ToastContainer toasts={toasts} onRemove={removeToast} />

      <MeetingControlBar
        title={document.title}
        elapsedLabel={elapsedLabel}
        activeTopicIndex={activeIdx + 1}
        discussedCount={discussedCount}
        totalTopics={discussionBlocks.length}
        pendingActions={pendingActions}
        decisionCount={decisionCount}
        parkingCount={parkingLotItems.length}
        finishing={finishing}
        topicProgress={topicProgress}
        onTopicSelect={goToTopic}
        onExit={() => navigate(meetingRoute(id!))}
        onFinish={() => finishMeeting(false)}
        onMarkDiscussed={() => toggleDiscussed()}
        onFocusAction={() => actionTitleRef.current?.focus()}
        onFocusDecision={() => decisionRef.current?.focus()}
        onFocusNewTopic={() => topicInputRef.current?.focus()}
        onFocusParking={() => openParkingLot()}
        onShowShortcuts={() => setShowShortcuts(true)}
      />

      <main className={`${detailPage.container} flex-1 space-y-4 overflow-y-auto py-6`}>
        <MeetingMemoryStrip
          decisions={memoryDecisions}
          onInsertDecision={insertDecisionReference}
        />

        <MeetingTimelinePeek events={sessionEvents} />

        {(carriedItems.length > 0 || id) && (
          <div>
            <button
              type="button"
              onClick={() => setShowPrepPanels((v) => !v)}
              className="text-xs font-medium text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
            >
              {showPrepPanels ? 'Hide' : 'Show'} prep panels
              {carriedItems.length > 0 ? ` (${carriedItems.length} carried forward)` : ''}
            </button>
            {showPrepPanels && (
              <div className="mt-3 space-y-4">
                <PreReadPanel documentId={id!} defaultCollapsed hideOverdueSection />
                {carriedItems.length > 0 && (
                  <CarriedForwardSection
                    items={carriedItems}
                    variant="session"
                    savingId={savingId}
                    onToggleReviewed={(itemId, reviewed) =>
                      patchItem(itemId, { discussed: reviewed })
                    }
                    onSaveNote={(itemId, note) =>
                      patchItem(itemId, { discussionNotes: note })
                    }
                  />
                )}
                <MeetingSessionOverduePanel documentId={id!} />
              </div>
            )}
          </div>
        )}

        {activeBlock && activeDraft ? (
          <ActiveTopicPanel
            displayNumber={activeBlock.displayNumber}
            title={activeBlock.title}
            description={activeBlock.description}
            isDiscussed={Boolean(activeBlock.discussedAt)}
            isSaving={savingId === activeBlock.id}
            isCarriedForward={activeBlock.isCarriedForward}
            discussionNotes={activeDraft.discussionNotes}
            decision={activeDraft.decision}
            actions={actionsByParent.get(activeBlock.id) || []}
            users={users}
            actionDraft={actionDraft}
            editingActionId={editingActionId}
            actionEditDraft={actionEditDraft}
            savingActionEdit={savingActionEdit}
            notesRef={notesRef}
            decisionRef={decisionRef}
            actionTitleRef={actionTitleRef}
            onToggleDiscussed={(discussed) => toggleDiscussed(discussed)}
            onNotesChange={(value) => setActiveDraft({ discussionNotes: value })}
            onNotesBlur={() => void saveActiveNotes()}
            onDecisionChange={(value) => setActiveDraft({ decision: value })}
            onDecisionBlur={() => void saveActiveNotes()}
            onActionDraftChange={setActionDraft}
            onAddAction={() => void addAction()}
            onStartEditAction={(action) => startEditAction(action as AgendaItemRow)}
            onActionEditChange={setActionEditDraft}
            onSaveActionEdit={() => void saveActionEdit()}
            onCancelActionEdit={cancelEditAction}
            onDeleteAction={(actionId) => void deleteAction(actionId)}
          />
        ) : (
          <div className="rounded-xl border border-dashed border-slate-200 px-6 py-12 text-center dark:border-slate-700">
            <p className="text-sm text-slate-500">No discussion topics yet.</p>
          </div>
        )}

        <div className="space-y-2">
          {discussionBlocks.map((block, idx) => {
            if (idx === activeIdx) return null;
            const actions = actionsByParent.get(block.id) || [];
            return (
              <CollapsedTopicRow
                key={block.id}
                displayNumber={block.displayNumber}
                title={block.title}
                isDiscussed={Boolean(block.discussedAt)}
                isNext={idx === activeIdx + 1}
                actionCount={actions.length}
                onClick={() => void goToTopic(idx)}
              />
            );
          })}
        </div>

        <div>
          <button
            type="button"
            onClick={() => setShowParkingLot((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 hover:text-amber-800 dark:text-amber-400 dark:hover:text-amber-300"
          >
            {showParkingLot ? 'Hide' : 'Show'} parking lot
            {parkingLotItems.length > 0 ? ` (${parkingLotItems.length})` : ''}
            <kbd className="hidden rounded border border-amber-200 px-1 text-[10px] font-normal text-amber-500 sm:inline dark:border-amber-800">
              P
            </kbd>
          </button>
          {showParkingLot && (
            <div className="mt-3">
              <ParkingLotPanel
                items={parkingLotItems}
                adding={addingParking}
                promotingId={promotingId}
                inputRef={parkingInputRef}
                onAdd={(title) => void addParkingItem(title)}
                onRemove={(itemId) => void removeParkingItem(itemId)}
                onPromote={(itemId) => void promoteParkingItem(itemId)}
              />
            </div>
          )}
        </div>

        <NewTopicCapture
          title={newTopicTitle}
          description={newTopicDescription}
          adding={addingTopic}
          titleRef={topicInputRef}
          onTitleChange={setNewTopicTitle}
          onDescriptionChange={setNewTopicDescription}
          onSubmit={() => void addTopic()}
        />
      </main>

      <MeetingShortcutsOverlay open={showShortcuts} onClose={() => setShowShortcuts(false)} />
      <MeetingCommandPalette
        open={showCommandPalette}
        commands={meetingCommands}
        onClose={() => setShowCommandPalette(false)}
      />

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
              <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-900/40">
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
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
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600"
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
                className={detailPage.btnSecondary}
              >
                Go back
              </button>
              <button
                type="button"
                onClick={() => finishMeeting(true, selectedCarryIds)}
                disabled={finishing}
                className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-500 disabled:opacity-60"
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
