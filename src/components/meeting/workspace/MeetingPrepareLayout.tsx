import { Link } from 'react-router-dom';
import { cn } from '../../../lib/cn';
import { detailPage } from '../../detail/styles';
import SectionLabel from '../../detail/SectionLabel';
import MetaCell from '../../detail/MetaCell';
import DetailStickyHeader from '../../detail/DetailStickyHeader';
import PreReadPanel from '../../mom/PreReadPanel';
import ActionEditRow, { ActionEditDraft } from '../ActionEditRow';
import { formatActionMeta } from '../ActionCapture';
import { fmtDate, internalParticipantCount } from './meetingWorkspaceSections';
import type { MeetingWorkspaceDto, WorkspaceAgendaItem } from '../../../hooks/useMeetingWorkspaceQuery';

interface MeetingPrepareLayoutProps {
  meeting: MeetingWorkspaceDto['meeting'];
  permissions: MeetingWorkspaceDto['permissions'];
  busy: string | null;
  onStart: () => void;
  onBack: () => void;
  onEdit: () => void;
  headerActions?: React.ReactNode;
  users?: Array<{ id: string; name: string; email: string }>;
  editingActionId?: string | null;
  actionEditDraft?: ActionEditDraft | null;
  savingActionEdit?: boolean;
  onStartEditAction?: (action: WorkspaceAgendaItem) => void;
  onActionEditChange?: (draft: ActionEditDraft) => void;
  onSaveActionEdit?: () => void;
  onCancelActionEdit?: () => void;
  onDeleteAction?: (actionId: string) => void;
}

export default function MeetingPrepareLayout({
  meeting,
  permissions,
  busy,
  onStart,
  onBack,
  onEdit,
  headerActions,
  users = [],
  editingActionId,
  actionEditDraft,
  savingActionEdit,
  onStartEditAction,
  onActionEditChange,
  onSaveActionEdit,
  onCancelActionEdit,
  onDeleteAction,
}: MeetingPrepareLayoutProps) {
  const topics = meeting.agendaItems.filter(
    (i) =>
      i.category !== 'action_item' &&
      !i.parentAgendaItemId &&
      !['Carried Forward Items', 'Carried Forward Topics'].includes(i.title),
  );
  const actionsByParent = new Map<string, WorkspaceAgendaItem[]>();
  meeting.agendaItems
    .filter((i) => i.category === 'action_item' && i.parentAgendaItemId)
    .forEach((a) => {
      const key = a.parentAgendaItemId!;
      if (!actionsByParent.has(key)) actionsByParent.set(key, []);
      actionsByParent.get(key)!.push(a);
    });
  const canEditActions = permissions.canEdit && Boolean(onStartEditAction);
  const participantCount = internalParticipantCount(meeting.participants);
  const rsvpAccepted = meeting.participants.filter(
    (p) => p.userId && p.invitationStatus === 'accepted',
  ).length;

  return (
    <div className={cn('min-h-full', detailPage.bgMuted)}>
      <DetailStickyHeader
        onBack={onBack}
        breadcrumb={
          <>
            <Link to="/meetings" className="shrink-0 font-medium hover:text-slate-800 dark:hover:text-slate-200">
              Meetings
            </Link>
            <span className="shrink-0 text-slate-300 dark:text-slate-600">/</span>
            <span className="truncate font-medium text-slate-800 dark:text-slate-200">{meeting.title}</span>
          </>
        }
        actions={headerActions}
      />

      <main className={cn(detailPage.container, 'mx-auto max-w-3xl pb-12 pt-[88px]')}>
        <span className="inline-flex rounded-full bg-blue-100 px-2.5 py-1 text-xs font-semibold text-blue-800 dark:bg-blue-900/30 dark:text-blue-300">
          Prepare
        </span>
        <h1 className="mt-3 text-[27px] font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          {meeting.title}
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          Review the agenda and participants, then start the live session when ready.
        </p>

        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
          <MetaCell label="Date" emphasis="high">
            {fmtDate(meeting.meetingDate) || 'Not set'}
          </MetaCell>
          <MetaCell label="Time">{meeting.meetingTime || '—'}</MetaCell>
          <MetaCell label="Participants">{participantCount}</MetaCell>
          {rsvpAccepted > 0 && (
            <MetaCell label="Confirmed">{rsvpAccepted} accepted</MetaCell>
          )}
        </div>

        {permissions.canStartSession && (
          <div className="mt-6 print:hidden">
            <button
              type="button"
              onClick={onStart}
              disabled={busy === 'start'}
              className={detailPage.btnPrimary}
            >
              {busy === 'start' ? 'Starting…' : 'Start meeting'}
            </button>
          </div>
        )}

        <section className="mt-8">
          <SectionLabel as="h2">Agenda · {topics.length} topic{topics.length !== 1 ? 's' : ''}</SectionLabel>
          {topics.length === 0 ? (
            <p className="mt-2 text-sm text-slate-400">No topics yet.</p>
          ) : (
            <ol className="mt-3 space-y-2">
              {topics.map((item) => {
                const actions = actionsByParent.get(item.id) || [];
                return (
                  <li
                    key={item.id}
                    className="rounded-lg border border-slate-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-900/60"
                  >
                    <span className="text-xs tabular-nums text-slate-400">{item.displayNumber ?? item.itemNumber}.</span>{' '}
                    <span className="text-sm font-medium text-slate-800 dark:text-slate-200">{item.title}</span>
                    {item.description && (
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{item.description}</p>
                    )}
                    {actions.length > 0 && (
                      <ul className="mt-2 space-y-1.5 border-t border-slate-100 pt-2 dark:border-slate-800">
                        {actions.map((action) =>
                          editingActionId === action.id && actionEditDraft ? (
                            <li key={action.id}>
                              <ActionEditRow
                                users={users}
                                draft={actionEditDraft}
                                saving={savingActionEdit}
                                onChange={(d) => onActionEditChange?.(d)}
                                onSave={() => onSaveActionEdit?.()}
                                onCancel={() => onCancelActionEdit?.()}
                              />
                            </li>
                          ) : (
                            <li
                              key={action.id}
                              className="group flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm text-slate-700 dark:text-slate-200"
                            >
                              <span className="text-slate-400">→</span>
                              <span className="font-medium">{action.title}</span>
                              {formatActionMeta(action.assignedTo?.name, action.dueDate) && (
                                <span className="text-xs text-slate-400">
                                  {formatActionMeta(action.assignedTo?.name, action.dueDate)}
                                </span>
                              )}
                              {canEditActions && (
                                <button
                                  type="button"
                                  onClick={() => onStartEditAction?.(action)}
                                  className="ml-auto text-xs font-medium text-slate-400 opacity-0 transition-opacity hover:text-indigo-600 group-hover:opacity-100 dark:hover:text-indigo-400 print:hidden"
                                >
                                  Edit
                                </button>
                              )}
                              {canEditActions && !action.taskId && (
                                <button
                                  type="button"
                                  onClick={() => onDeleteAction?.(action.id)}
                                  className="text-xs font-medium text-slate-400 opacity-0 transition-opacity hover:text-red-600 group-hover:opacity-100 dark:hover:text-red-400 print:hidden"
                                >
                                  Delete
                                </button>
                              )}
                            </li>
                          ),
                        )}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
          {permissions.canEdit && (
            <button type="button" onClick={onEdit} className={cn(detailPage.btnGhost, 'mt-3 !px-0')}>
              Edit agenda →
            </button>
          )}
        </section>

        <section className="mt-8">
          <SectionLabel as="h2">Participants</SectionLabel>
          <ul className="mt-2 space-y-1.5">
            {meeting.participants.map((p) => (
              <li key={p.id} className="flex items-baseline gap-2 text-sm">
                <span className="min-w-0 flex-1 text-slate-800 dark:text-slate-200">
                  {p.user?.name ?? p.name ?? p.email ?? 'External'}
                </span>
                <span className="text-xs text-slate-400">{p.role.replace(/_/g, ' ')}</span>
              </li>
            ))}
          </ul>
        </section>

        <div className="mt-8 print:hidden">
          <PreReadPanel documentId={meeting.id} defaultCollapsed autoHideWhenEmpty />
        </div>
      </main>
    </div>
  );
}
