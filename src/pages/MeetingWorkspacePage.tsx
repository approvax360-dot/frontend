import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from 'react-query';
import api from '../services/api';
import {
  useMeetingWorkspaceQuery,
  type MeetingWorkspaceState,
  type WorkspaceAgendaItem,
} from '../hooks/useMeetingWorkspaceQuery';
import type { ActionEditDraft } from '../components/meeting/ActionEditRow';
import { useToast } from '../hooks/useToast';
import ToastContainer from '../components/ToastContainer';
import DetailPageSkeleton from '../components/detail/DetailPageSkeleton';
import DetailStickyHeader from '../components/detail/DetailStickyHeader';
import MetaCell from '../components/detail/MetaCell';
import SidebarPanel from '../components/detail/SidebarPanel';
import SectionLabel from '../components/detail/SectionLabel';
import { detailPage } from '../components/detail/styles';
import MeetingLiveRedirect from '../components/meeting/MeetingLiveRedirect';
import CommentsPanel from '../components/CommentsPanel';
import ApprovalBox from '../components/ApprovalBox';
import PreReadPanel from '../components/mom/PreReadPanel';
import VersionHistory from '../components/mom/VersionHistory';
import CarriedForwardSection, {
  getCarriedItems,
  isCarriedOrContainer,
} from '../components/mom/CarriedForwardSection';
import { meetingLiveRoute, meetingEditRoute } from '../utils/meetingsV2';
import { cn } from '../lib/cn';
import {
  ActionItemsSection,
  DecisionsSection,
  DiscussionTopic,
  fmtDate,
  fmtDateTime,
  internalParticipantCount,
  IntelligencePayload,
  isReviewMode,
  MeetingActivityPanel,
  MeetingOutcome,
  mergeActionItems,
  STATE_LABEL,
} from '../components/meeting/workspace/meetingWorkspaceSections';
import MeetingPrepareLayout from '../components/meeting/workspace/MeetingPrepareLayout';
import { MeetingParkingLotPanel } from '../components/meeting/workspace/MeetingParkingLotPanel';
import type { ParkingLotItem } from '../utils/meetingSessionState';
import { confirmDelete } from '../components/Common/confirmDelete';

const STATUS_PILL: Record<MeetingWorkspaceState, string> = {
  prepare: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
  live: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
  wrapup: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
  in_approval: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300',
  changes_requested: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
  rejected: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
  approved: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
};

export default function MeetingWorkspacePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toasts, showToast, removeToast } = useToast();

  const { data, isLoading, error } = useMeetingWorkspaceQuery(id);

  const [busy, setBusy] = useState<string | null>(null);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [suggestText, setSuggestText] = useState('');
  const [comment, setComment] = useState('');
  const [commentBusy, setCommentBusy] = useState(false);
  const [editingActionId, setEditingActionId] = useState<string | null>(null);
  const [actionEditDraft, setActionEditDraft] = useState<ActionEditDraft | null>(null);
  const [savingActionEdit, setSavingActionEdit] = useState(false);

  const refresh = () => queryClient.invalidateQueries(['meeting-workspace', id]);

  const { data: users = [] } = useQuery<Array<{ id: string; name: string; email: string }>>(
    ['users'],
    async () => (await api.get('/users')).data,
    { enabled: !!id && data?.state === 'prepare' && data?.permissions.canEdit, staleTime: 5 * 60_000 },
  );

  const run = async (key: string, fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(key);
    try {
      await fn();
    } catch (err: any) {
      showToast(err.response?.data?.error || 'Something went wrong', 'error');
    } finally {
      setBusy(null);
    }
  };

  const startMeeting = () =>
    run('start', async () => {
      await api.patch(`/documents/${id}/meeting-phase`, { meetingPhase: 'live' });
      navigate(meetingLiveRoute(id!));
    });

  const submitForApproval = () =>
    run('submit', async () => {
      await api.post(`/documents/${id}/submit`);
      showToast('Submitted for approval', 'success');
      refresh();
    });

  const approve = () =>
    run('approve', async () => {
      await api.post(`/documents/${id}/approve`, { action: 'approve' });
      showToast('Approved', 'success');
      refresh();
    });

  const suggestChanges = () =>
    run('suggest', async () => {
      if (!suggestText.trim()) {
        showToast('Describe the changes you need', 'warning');
        return;
      }
      await api.post(`/documents/${id}/approve`, {
        action: 'suggest_changes',
        comments: suggestText.trim(),
      });
      setSuggestOpen(false);
      setSuggestText('');
      showToast('Changes requested', 'success');
      refresh();
    });

  const reject = () =>
    run('reject', async () => {
      const reason = window.prompt('Reason for rejection (optional):');
      if (reason === null) return;
      await api.post(`/documents/${id}/approve`, { action: 'reject', comments: reason || undefined });
      showToast('Meeting record rejected', 'success');
      refresh();
    });

  const generateTasks = () =>
    run('tasks', async () => {
      const res = await api.post(`/documents/${id}/generate-tasks`);
      const { created = 0, skipped = 0 } = res.data || {};
      showToast(`Tasks: ${created} created, ${skipped} skipped`, created > 0 ? 'success' : 'info');
      refresh();
    });

  const startEditAction = (action: WorkspaceAgendaItem) => {
    setEditingActionId(action.id);
    setActionEditDraft({
      title: action.title,
      assignedToId: action.assignedTo?.id || '',
      reportToId: action.reportTo?.id || '',
      dueDate: action.dueDate ? new Date(action.dueDate) : null,
      priority: action.priority || '',
    });
  };

  const cancelEditAction = () => {
    setEditingActionId(null);
    setActionEditDraft(null);
  };

  const saveActionEdit = async () => {
    if (!editingActionId || !actionEditDraft || !actionEditDraft.title.trim()) return;
    setSavingActionEdit(true);
    try {
      await api.patch(`/documents/session-actions/${editingActionId}`, {
        title: actionEditDraft.title.trim(),
        assignedToId: actionEditDraft.assignedToId || null,
        reportToId: actionEditDraft.reportToId || null,
        dueDate: actionEditDraft.dueDate ? format(actionEditDraft.dueDate, 'yyyy-MM-dd') : null,
        priority: actionEditDraft.priority || null,
      });
      setEditingActionId(null);
      setActionEditDraft(null);
      showToast('Action updated', 'success');
      refresh();
    } catch (err: any) {
      showToast(err.response?.data?.error || 'Failed to update action item', 'error');
    } finally {
      setSavingActionEdit(false);
    }
  };

  const deleteAction = async (actionId: string) => {
    if (!(await confirmDelete({ title: 'Remove action item', mode: 'hold', actionLabel: 'Remove' }))) return;
    try {
      await api.delete(`/documents/session-actions/${actionId}`);
      if (editingActionId === actionId) {
        setEditingActionId(null);
        setActionEditDraft(null);
      }
      showToast('Action removed', 'success');
      refresh();
    } catch (err: any) {
      showToast(err.response?.data?.error || 'Failed to remove action item', 'error');
    }
  };

  const handleAddComment = async (value: string) => {
    if (!value.trim() || !id) return;
    setCommentBusy(true);
    try {
      await api.post(`/documents/${id}/comments`, { content: value.trim() });
      setComment('');
      refresh();
    } catch {
      showToast('Failed to post comment', 'error');
    } finally {
      setCommentBusy(false);
    }
  };

  const agenda = useMemo(() => {
    const items = data?.meeting.agendaItems ?? [];
    const mains = items.filter((i) => !i.parentAgendaItemId && !isCarriedOrContainer(i));
    const childrenByParent = new Map<string, typeof items>();
    for (const item of items) {
      if (item.parentAgendaItemId) {
        const list = childrenByParent.get(item.parentAgendaItemId) ?? [];
        list.push(item);
        childrenByParent.set(item.parentAgendaItemId, list);
      }
    }
    return { mains, childrenByParent };
  }, [data?.meeting.agendaItems]);

  const carriedItems = useMemo(
    () => getCarriedItems(data?.meeting.agendaItems ?? []).filter((i) => i.category !== 'action_item'),
    [data?.meeting.agendaItems],
  );

  const showOutcomeFlow = data?.state === 'approved' || data?.state === 'wrapup';

  const { data: intelligence, isLoading: intelLoading } = useQuery<IntelligencePayload>(
    ['meeting-intelligence', id],
    async () => (await api.get(`/documents/${id}/intelligence`)).data,
    { enabled: !!id && showOutcomeFlow, staleTime: 5 * 60_000 },
  );

  const allActionItems = useMemo(() => {
    const items = (data?.meeting.agendaItems ?? []).filter((i) => i.category === 'action_item');
    return mergeActionItems(items);
  }, [data?.meeting.agendaItems]);

  const mergedDecisions = useMemo(() => {
    const items = data?.meeting.agendaItems ?? [];
    const agendaDecisions = items
      .filter((i) => i.category === 'decision' || (i.decision && i.decision.trim()))
      .map((i) => ({
        id: i.id,
        title: i.title,
        decision: i.decision,
        decisionMaker: i.decisionMaker,
      }));

    const intelligenceDecisions = (intelligence?.decisions ?? []).map((d, i) => ({
      id: d.agendaItemId ?? `intel-${i}`,
      title: d.topic || d.title || 'Decision',
      decision: d.decision || d.title || '',
      decisionMaker: d.decisionMaker ?? d.decidedBy ?? null,
    }));

    const seen = new Set<string>();
    const out: typeof agendaDecisions = [];
    for (const d of [...agendaDecisions, ...intelligenceDecisions]) {
      const key = d.decision || d.title;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(d);
    }
    return out;
  }, [data?.meeting.agendaItems, intelligence]);

  if (isLoading) {
    return <DetailPageSkeleton variant="detail" />;
  }

  if (error || !data) {
    return (
      <div className={`flex min-h-full flex-col items-center justify-center py-24 ${detailPage.bgMuted}`}>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          {(error as any)?.response?.data?.error || 'Could not load this meeting.'}
        </p>
        <Link to="/meetings" className="mt-2 text-sm font-medium text-indigo-600 hover:text-indigo-500">
          Back to Meetings
        </Link>
      </div>
    );
  }

  const { meeting, permissions, state, health } = data;

  if (state === 'live') {
    return (
      <>
        <ToastContainer toasts={toasts} onRemove={removeToast} />
        <MeetingLiveRedirect
          meetingTitle={meeting.title}
          onRejoin={() => navigate(meetingLiveRoute(meeting.id))}
          onExit={() => navigate('/meetings')}
        />
      </>
    );
  }

  if (state === 'prepare') {
    return (
      <>
        <ToastContainer toasts={toasts} onRemove={removeToast} />
        <MeetingPrepareLayout
          meeting={meeting}
          permissions={permissions}
          busy={busy}
          onStart={startMeeting}
          onBack={() => navigate('/meetings')}
          onEdit={() => navigate(meetingEditRoute(meeting.id))}
          headerActions={
            permissions.canEdit ? (
              <button
                type="button"
                onClick={() => navigate(meetingEditRoute(meeting.id))}
                className={detailPage.btnGhost + ' !px-2.5 !py-1 text-xs'}
              >
                Edit
              </button>
            ) : undefined
          }
          users={users}
          editingActionId={editingActionId}
          actionEditDraft={actionEditDraft}
          savingActionEdit={savingActionEdit}
          onStartEditAction={startEditAction}
          onActionEditChange={setActionEditDraft}
          onSaveActionEdit={() => void saveActionEdit()}
          onCancelActionEdit={cancelEditAction}
          onDeleteAction={(actionId) => void deleteAction(actionId)}
        />
      </>
    );
  }

  const review = isReviewMode(state);
  const changeComments = meeting.approvers.filter(
    (a) => a.status === 'changes_requested' && a.comments,
  );
  const internalParticipants = meeting.participants.filter((p) => p.userId);
  const participantCount = internalParticipantCount(meeting.participants);
  const attendancePct =
    health.attendanceTotal > 0
      ? Math.round((health.attendanceAccepted / health.attendanceTotal) * 100)
      : null;

  const hero = buildHeroContent(state, meeting, health, permissions, busy, {
    startMeeting,
    submitForApproval,
    approve,
    reject,
    generateTasks,
    navigate,
    setSuggestOpen,
    meetingEditRoute,
  });

  const headerActions = (
    <>
      {meeting.meetingSeriesId && (
        <Link
          to={`/meetings/series/${meeting.meetingSeriesId}`}
          className={detailPage.btnGhost + ' !px-2.5 !py-1 text-xs'}
        >
          View series
        </Link>
      )}
      {permissions.canEdit && (
        <button
          type="button"
          onClick={() => navigate(meetingEditRoute(meeting.id))}
          className={detailPage.btnGhost + ' !px-2.5 !py-1 text-xs'}
        >
          Edit
        </button>
      )}
    </>
  );

  return (
    <div className={`min-h-full ${detailPage.bg}`}>
      <ToastContainer toasts={toasts} onRemove={removeToast} />

      <DetailStickyHeader
        onBack={() => navigate('/meetings')}
        breadcrumb={
          <>
            <Link to="/meetings" className="shrink-0 font-medium hover:text-slate-800 dark:hover:text-slate-200">
              Meetings
            </Link>
            {meeting.project && (
              <>
                <span className="shrink-0 text-slate-300 dark:text-slate-600">/</span>
                <span className="truncate" title={meeting.project.name}>
                  {meeting.project.name}
                </span>
              </>
            )}
            <span className="shrink-0 text-slate-300 dark:text-slate-600">/</span>
            <span className="truncate font-medium text-slate-800 dark:text-slate-200" title={meeting.title}>
              {meeting.title}
            </span>
          </>
        }
        actions={headerActions}
      />

      <main
        className={cn(
          detailPage.container,
          'grid grid-cols-12 gap-6 pb-8 pt-[88px] print:block print:pt-4',
        )}
      >
        {/* Main column — UNDERSTAND then EXECUTE */}
        <div className="col-span-12 min-w-0 lg:col-span-8">
          <div className="pt-2 pb-5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold',
                  STATUS_PILL[state],
                )}
              >
                {STATE_LABEL[state]}
              </span>
            </div>

            <h1 className="mt-2 text-[27px] font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              {meeting.recurrenceType && (
                <span className="mr-2 text-slate-400" title={`Repeats ${meeting.recurrenceType}`}>
                  ⟳
                </span>
              )}
              {meeting.title}
            </h1>

            {hero.contextTitle && (
              <p className="mt-2 text-sm font-medium text-slate-800 dark:text-slate-200">{hero.contextTitle}</p>
            )}
            {hero.contextSub && (
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{hero.contextSub}</p>
            )}

            {changeComments.length > 0 && state === 'changes_requested' && (
              <ul className="mt-3 space-y-1 rounded-lg bg-amber-50 px-3 py-2 dark:bg-amber-900/20">
                {changeComments.map((a) => (
                  <li key={a.id} className="text-sm text-amber-900 dark:text-amber-200">
                    <span className="font-medium">{a.approver?.name}:</span> {a.comments}
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
              <MetaCell label="Date" emphasis="high">
                {fmtDate(meeting.meetingDate) || 'Not set'}
              </MetaCell>
              <MetaCell label="Time" emphasis="high">
                {meeting.meetingTime || '—'}
              </MetaCell>
              <MetaCell label="Location">{meeting.meetingLocation || '—'}</MetaCell>
              <MetaCell label="Participants">{participantCount}</MetaCell>
              {attendancePct !== null && (
                <MetaCell label={state === 'prepare' ? 'RSVP in' : 'Attendance'}>
                  {attendancePct}%
                </MetaCell>
              )}
              {review && (
                <>
                  <MetaCell label="Action items">{health.actionsTotal}</MetaCell>
                  <MetaCell label="Open actions" emphasis={health.actionsOpen > 0 ? 'high' : 'normal'}>
                    {health.actionsOpen}
                  </MetaCell>
                  <MetaCell label="Decisions">{health.decisionsCount}</MetaCell>
                </>
              )}
              {meeting.department && <MetaCell label="Department">{meeting.department.name}</MetaCell>}
              {meeting.chair && <MetaCell label="Chair">{meeting.chair.name}</MetaCell>}
            </div>

            {(hero.cta || suggestOpen) && (
              <div className="mt-5 print:hidden">
                {hero.cta}
                {suggestOpen && permissions.canApprove && (
                  <div className="mt-3">
                    <textarea
                      value={suggestText}
                      onChange={(e) => setSuggestText(e.target.value)}
                      rows={3}
                      placeholder="Describe the changes you need before you can approve…"
                      className={detailPage.textarea}
                    />
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        onClick={suggestChanges}
                        disabled={busy === 'suggest'}
                        className="rounded-lg bg-amber-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-amber-500 disabled:opacity-50"
                      >
                        Request changes
                      </button>
                      <button
                        type="button"
                        onClick={() => setSuggestOpen(false)}
                        className={detailPage.btnGhost}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="space-y-8">
            {review && showOutcomeFlow && (
              <MeetingOutcome intelligence={intelligence} loading={intelLoading} />
            )}

            {review && <DecisionsSection decisions={mergedDecisions} />}
            {review && <ActionItemsSection items={allActionItems} />}

            {carriedItems.length > 0 && (
              <section>
                <SectionLabel as="h2">Carry forward</SectionLabel>
                <CarriedForwardSection items={carriedItems} variant="detail" />
              </section>
            )}

            <section>
              <SectionLabel as="h2">Discussion topics</SectionLabel>
              {agenda.mains.length === 0 ? (
                <p className="py-2 text-sm text-slate-400">No discussion topics.</p>
              ) : (
                <div>
                  {agenda.mains.map((item, index) => (
                    <DiscussionTopic
                      key={item.id}
                      item={item}
                      children={agenda.childrenByParent.get(item.id)}
                      defaultOpen={!review && index === 0}
                    />
                  ))}
                </div>
              )}
            </section>

            {meeting.parentMeeting && (
              <p className="text-xs text-slate-400">
                Continues{' '}
                <Link
                  to={`/meetings/${meeting.parentMeeting.id}`}
                  className="font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
                >
                  {meeting.parentMeeting.title}
                </Link>
                {meeting.parentMeeting.meetingDate && ` (${fmtDate(meeting.parentMeeting.meetingDate)})`}
              </p>
            )}

            {review && meeting.summary && (
              <section>
                <SectionLabel as="h2">Executive summary</SectionLabel>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                  {meeting.summary}
                </p>
              </section>
            )}

            {review && meeting.conclusion && (
              <section>
                <SectionLabel as="h2">Conclusion</SectionLabel>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                  {meeting.conclusion}
                </p>
              </section>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <aside className="col-span-12 space-y-4 print:hidden lg:col-span-4">
          <div className="lg:sticky lg:top-[88px] lg:space-y-4">
            <SidebarPanel title="People" count={internalParticipants.length}>
              <ul className="space-y-1.5">
                {meeting.participants.map((p) => (
                  <li key={p.id} className="flex items-baseline gap-2 text-xs">
                    <span className="min-w-0 flex-1 truncate text-slate-800 dark:text-slate-200">
                      {p.user?.name ?? p.name ?? p.email ?? 'External'}
                    </span>
                    <span className="text-slate-400">{p.role.replace(/_/g, ' ')}</span>
                  </li>
                ))}
              </ul>
            </SidebarPanel>

            {review && meeting.approvers.length > 0 && (
              <ApprovalBox
                approvers={meeting.approvers.map((a) => ({
                  ...a,
                  approverUserId: a.approverUserId,
                  status: a.status as 'pending' | 'approved' | 'rejected' | 'changes_requested',
                }))}
                canApprove={permissions.canApprove}
                isPending={state === 'in_approval'}
                onApprove={approve}
                onReject={reject}
                onSuggestChanges={() => setSuggestOpen(true)}
              />
            )}

            {review && (
              <SidebarPanel title="Attachments" count={meeting.attachments.length}>
                {meeting.attachments.length === 0 ? (
                  <p className="text-xs text-slate-400">No attachments</p>
                ) : (
                  <ul className="space-y-1.5">
                    {meeting.attachments.map((att) => (
                      <li key={att.id} className="text-xs">
                        <a
                          href={att.filepath}
                          target="_blank"
                          rel="noreferrer"
                          className="font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
                        >
                          {att.filename}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </SidebarPanel>
            )}

            {review && (
              <CommentsPanel
                taskId={meeting.id}
                comments={meeting.comments.map((c) => ({
                  id: c.id,
                  content: c.content,
                  createdAt: c.createdAt,
                  user: c.user ? { id: c.user.id, name: c.user.name } : undefined,
                }))}
                commentValue={comment}
                onChangeComment={setComment}
                onSubmit={handleAddComment}
                isSubmitting={commentBusy}
              />
            )}

            {review && <MeetingActivityPanel meeting={meeting} />}

            {review && meeting.parkingLotItems && meeting.parkingLotItems.length > 0 && (
              <MeetingParkingLotPanel items={meeting.parkingLotItems as ParkingLotItem[]} />
            )}

            {review && (
              <SidebarPanel title="Versions" defaultOpen={false}>
                <VersionHistory documentId={meeting.id} autoHideWhenEmpty={false} />
              </SidebarPanel>
            )}
          </div>
        </aside>
      </main>
    </div>
  );
}

function buildHeroContent(
  state: MeetingWorkspaceState,
  meeting: NonNullable<ReturnType<typeof useMeetingWorkspaceQuery>['data']>['meeting'],
  health: NonNullable<ReturnType<typeof useMeetingWorkspaceQuery>['data']>['health'],
  permissions: NonNullable<ReturnType<typeof useMeetingWorkspaceQuery>['data']>['permissions'],
  busy: string | null,
  actions: {
    startMeeting: () => void;
    submitForApproval: () => void;
    approve: () => void;
    reject: () => void;
    generateTasks: () => void;
    navigate: ReturnType<typeof useNavigate>;
    setSuggestOpen: React.Dispatch<React.SetStateAction<boolean>>;
    meetingEditRoute: (id: string) => string;
  },
): { contextTitle?: string; contextSub?: string; cta?: React.ReactNode } {
  switch (state) {
    case 'prepare':
      return {
        contextTitle: meeting.meetingDate
          ? `Scheduled for ${fmtDate(meeting.meetingDate)}${meeting.meetingTime ? ` at ${meeting.meetingTime}` : ''}`
          : 'Not scheduled yet',
        contextSub:
          health.attendanceTotal > 0
            ? `${health.attendanceAccepted} of ${health.attendanceTotal} participants confirmed`
            : 'Review the agenda, then start the live session when ready.',
        cta: permissions.canStartSession ? (
          <button
            type="button"
            onClick={actions.startMeeting}
            disabled={busy === 'start'}
            className={detailPage.btnPrimary}
          >
            Start meeting
          </button>
        ) : null,
      };
    case 'wrapup':
      return {
        contextTitle: 'Meeting finished — wrap up the record',
        contextSub: 'Review outcomes, then submit the minutes for approval.',
        cta: permissions.canSubmit ? (
          <button
            type="button"
            onClick={actions.submitForApproval}
            disabled={busy === 'submit'}
            className={detailPage.btnPrimary}
          >
            Submit for approval
          </button>
        ) : null,
      };
    case 'in_approval':
      return {
        contextTitle: `Waiting for approval (${approvedCountFrom(meeting)} of ${meeting.approvers.length} approved)`,
        contextSub: pendingNamesFrom(meeting),
        cta: permissions.canApprove ? (
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={actions.approve} disabled={busy === 'approve'} className={detailPage.btnPrimary}>
              Approve
            </button>
            <button type="button" onClick={() => actions.setSuggestOpen(true)} className={detailPage.btnSecondary}>
              Suggest changes
            </button>
            <button type="button" onClick={actions.reject} disabled={busy === 'reject'} className={detailPage.btnGhost}>
              Reject
            </button>
          </div>
        ) : null,
      };
    case 'changes_requested':
      return {
        contextTitle: 'Changes requested',
        contextSub: 'Address the feedback, then edit and resubmit.',
        cta: permissions.canEdit ? (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => actions.navigate(actions.meetingEditRoute(meeting.id))}
              className={detailPage.btnPrimary}
            >
              Edit &amp; resubmit
            </button>
          </div>
        ) : null,
      };
    case 'rejected':
      return {
        contextTitle: 'This meeting record was rejected',
        contextSub: meeting.rejectionReason || undefined,
      };
    case 'approved':
      return {
        contextSub:
          health.actionsMissingTask > 0
            ? `${health.actionsMissingTask} action item${health.actionsMissingTask > 1 ? 's' : ''} not yet turned into tasks`
            : 'All assigned action items are tracked as tasks.',
        cta: (
          <div className="flex flex-wrap items-center gap-2">
            {permissions.canGenerateTasks && health.actionsMissingTask > 0 && (
              <button
                type="button"
                onClick={actions.generateTasks}
                disabled={busy === 'tasks'}
                className={detailPage.btnPrimary}
              >
                Generate tasks
              </button>
            )}
            <button type="button" onClick={() => window.print()} className={detailPage.btnSecondary}>
              Print / PDF
            </button>
          </div>
        ),
      };
    default:
      return {};
  }
}

function approvedCountFrom(
  meeting: NonNullable<ReturnType<typeof useMeetingWorkspaceQuery>['data']>['meeting'],
) {
  return meeting.approvers.filter((a) => a.status === 'approved').length;
}

function pendingNamesFrom(
  meeting: NonNullable<ReturnType<typeof useMeetingWorkspaceQuery>['data']>['meeting'],
) {
  const pending = meeting.approvers.filter((a) => a.status === 'pending');
  if (pending.length === 0) return 'Waiting for approvals';
  return `Waiting on ${pending.map((a) => a.approver?.name).filter(Boolean).join(', ')}`;
}
