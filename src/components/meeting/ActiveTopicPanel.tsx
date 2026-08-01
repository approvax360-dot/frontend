import { RefObject } from 'react';
import { cn } from '../../lib/cn';
import SectionLabel from '../detail/SectionLabel';
import { detailPage } from '../detail/styles';
import ActionCapture, { ActionDraft, formatActionMeta } from './ActionCapture';
import DecisionCapture from './DecisionCapture';

interface SessionAction {
  id: string;
  title: string;
  isCarriedForward?: boolean;
  assignedTo?: { name: string } | null;
  dueDate?: string | null;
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
              {actions.map((action) => (
                <li
                  key={action.id}
                  className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm text-slate-700 dark:text-slate-200"
                >
                  <span className="text-slate-400">→</span>
                  <span className="font-medium">{action.title}</span>
                  {formatActionMeta(action.assignedTo?.name, action.dueDate) && (
                    <span className="text-xs text-slate-400">
                      {formatActionMeta(action.assignedTo?.name, action.dueDate)}
                    </span>
                  )}
                </li>
              ))}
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
