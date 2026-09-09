import { RefObject } from 'react';
import { cn } from '../../lib/cn';
import SectionLabel from '../detail/SectionLabel';
import { detailPage } from '../detail/styles';
import ActionCapture, { ActionDraft, formatActionMeta } from './ActionCapture';
import ActionEditRow, { ActionEditDraft } from './ActionEditRow';
import DecisionCapture from './DecisionCapture';

interface SessionAction {
  id: string;
  title: string;
  isCarriedForward?: boolean;
  assignedToId?: string | null;
  assignedTo?: { name: string } | null;
  reportToId?: string | null;
  dueDate?: string | null;
  priority?: string | null;
  taskId?: string | null;
}

export interface ActiveTopicPanelProps {
  displayNumber?: string | null;
  title: string;
  description?: string | null;
  isDiscussed: boolean;
  isSaving: boolean;
  isCarriedForward?: boolean;
  discussionNotes: string;
  decision: string;
  actions: SessionAction[];
  users: Array<{ id: string; name: string; email: string }>;
  actionDraft: ActionDraft;
  editingActionId?: string | null;
  actionEditDraft?: ActionEditDraft | null;
  savingActionEdit?: boolean;
  notesRef?: RefObject<HTMLTextAreaElement | null>;
  decisionRef?: RefObject<HTMLInputElement | null>;
  actionTitleRef?: RefObject<HTMLInputElement | null>;
  onToggleDiscussed: (discussed: boolean) => void;
  onNotesChange: (value: string) => void;
  onNotesBlur: () => void;
  onDecisionChange: (value: string) => void;
  onDecisionBlur: () => void;
  onActionDraftChange: (draft: ActionDraft) => void;
  onAddAction: () => void;
  onStartEditAction?: (action: SessionAction) => void;
  onActionEditChange?: (draft: ActionEditDraft) => void;
  onSaveActionEdit?: () => void;
  onCancelActionEdit?: () => void;
  onDeleteAction?: (actionId: string) => void;
}

export default function ActiveTopicPanel({
  displayNumber,
  title,
  description,
  isDiscussed,
  isSaving,
  isCarriedForward,
  discussionNotes,
  decision,
  actions,
  users,
  actionDraft,
  editingActionId,
  actionEditDraft,
  savingActionEdit,
  notesRef,
  decisionRef,
  actionTitleRef,
  onToggleDiscussed,
  onNotesChange,
  onNotesBlur,
  onDecisionChange,
  onDecisionBlur,
  onActionDraftChange,
  onAddAction,
  onStartEditAction,
  onActionEditChange,
  onSaveActionEdit,
  onCancelActionEdit,
  onDeleteAction,
}: ActiveTopicPanelProps) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white px-4 py-5 sm:px-6 sm:py-6 dark:border-slate-700 dark:bg-slate-900/40">
      <div className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={isDiscussed}
          onChange={(e) => onToggleDiscussed(e.target.checked)}
          className="mt-1.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          aria-label="Mark topic discussed"
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {displayNumber && (
              <span className="text-xs tabular-nums text-slate-400">{displayNumber}</span>
            )}
            {isCarriedForward && (
              <span className="text-[10px] font-medium uppercase tracking-wide text-slate-400">
                Carried forward
              </span>
            )}
            <h2 className={detailPage.title}>{title}</h2>
            {isSaving && <span className="text-xs text-slate-400">Saving…</span>}
          </div>

          {description && <p className={cn('mt-2', detailPage.subtitle)}>{description}</p>}

          <div className="mt-5">
            <SectionLabel>Discussion</SectionLabel>
            <textarea
              ref={notesRef}
              value={discussionNotes}
              onChange={(e) => onNotesChange(e.target.value)}
              onBlur={onNotesBlur}
              rows={5}
              placeholder="Capture what was said…"
              className={cn(detailPage.textarea, 'mt-2')}
            />
          </div>

          <DecisionCapture
            value={decision}
            inputRef={decisionRef}
            onChange={onDecisionChange}
            onBlur={onDecisionBlur}
            disabled={isSaving}
          />

          {actions.length > 0 && (
            <ul className="mt-4 space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800">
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
                    {action.taskId && (
                      <span className="text-[10px] font-medium uppercase tracking-wide text-indigo-500 dark:text-indigo-400">
                        Task created
                      </span>
                    )}
                    {onStartEditAction && (
                      <button
                        type="button"
                        onClick={() => onStartEditAction(action)}
                        className="ml-auto text-xs font-medium text-slate-400 opacity-0 transition-opacity hover:text-indigo-600 group-hover:opacity-100 dark:hover:text-indigo-400"
                      >
                        Edit
                      </button>
                    )}
                    {onDeleteAction && !action.taskId && (
                      <button
                        type="button"
                        onClick={() => onDeleteAction(action.id)}
                        className="text-xs font-medium text-slate-400 opacity-0 transition-opacity hover:text-red-600 group-hover:opacity-100 dark:hover:text-red-400"
                      >
                        Delete
                      </button>
                    )}
                  </li>
                ),
              )}
            </ul>
          )}

          <ActionCapture
            users={users}
            draft={actionDraft}
            titleInputRef={actionTitleRef}
            onChange={onActionDraftChange}
            onSubmit={onAddAction}
            disabled={isSaving}
          />
        </div>
      </div>
    </section>
  );
}
