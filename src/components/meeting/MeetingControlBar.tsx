import { cn } from '../../lib/cn';
import { detailPage } from '../detail/styles';

export interface MeetingControlBarProps {
  title: string;
  elapsedLabel: string;
  activeTopicIndex: number;
  discussedCount: number;
  totalTopics: number;
  pendingActions: number;
  decisionCount: number;
  parkingCount: number;
  finishing: boolean;
  topicProgress: Array<{
    id: string;
    title: string;
    displayNumber?: string | null;
    discussed: boolean;
    active: boolean;
  }>;
  onTopicSelect: (index: number) => void;
  onExit: () => void;
  onFinish: () => void;
  onMarkDiscussed: () => void;
  onFocusAction: () => void;
  onFocusDecision: () => void;
  onFocusNewTopic: () => void;
  onFocusParking?: () => void;
  onShowShortcuts?: () => void;
}

export default function MeetingControlBar({
  title,
  elapsedLabel,
  activeTopicIndex,
  discussedCount,
  totalTopics,
  pendingActions,
  decisionCount,
  parkingCount,
  finishing,
  topicProgress,
  onTopicSelect,
  onExit,
  onFinish,
  onMarkDiscussed,
  onFocusAction,
  onFocusDecision,
  onFocusNewTopic,
  onFocusParking,
  onShowShortcuts,
}: MeetingControlBarProps) {
  const topicPosition = totalTopics > 0 ? Math.min(activeTopicIndex, totalTopics) : 0;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
      <div className={cn(detailPage.container, 'py-3')}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700 dark:bg-red-900/30 dark:text-red-300">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500" aria-hidden />
                Live
              </span>
              <span className="text-xs tabular-nums text-slate-600 dark:text-slate-300">
                Meeting started · {elapsedLabel}
              </span>
            </div>

            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs tabular-nums text-slate-500 dark:text-slate-400">
              {totalTopics > 0 && (
                <span>
                  Topic {topicPosition}/{totalTopics}
                </span>
              )}
              <span>
                {decisionCount} decision{decisionCount !== 1 ? 's' : ''}
              </span>
              <span>
                {pendingActions} action{pendingActions !== 1 ? 's' : ''}
              </span>
              {parkingCount > 0 && (
                <span>
                  {parkingCount} parked
                </span>
              )}
              {discussedCount > 0 && totalTopics > 0 && (
                <span className="text-slate-400">
                  · {discussedCount} discussed
                </span>
              )}
            </div>

            <h1 className="mt-1 truncate text-lg font-semibold text-slate-900 dark:text-slate-100">
              {title}
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {onShowShortcuts && (
              <button
                type="button"
                onClick={onShowShortcuts}
                className={detailPage.btnGhost}
                title="Keyboard shortcuts"
              >
                ?
              </button>
            )}
            <button type="button" onClick={onExit} className={detailPage.btnSecondary}>
              Exit
            </button>
            <button
              type="button"
              onClick={onFinish}
              disabled={finishing}
              className={detailPage.btnPrimary}
            >
              {finishing ? 'Finishing…' : 'Finish meeting'}
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" onClick={onFocusAction} className={detailPage.btnGhost}>
            + Action
            <kbd className="ml-1.5 hidden rounded border border-slate-200 px-1 text-[10px] font-normal text-slate-400 sm:inline dark:border-slate-600">
              A
            </kbd>
          </button>
          <button type="button" onClick={onFocusDecision} className={detailPage.btnGhost}>
            + Decision
            <kbd className="ml-1.5 hidden rounded border border-slate-200 px-1 text-[10px] font-normal text-slate-400 sm:inline dark:border-slate-600">
              D
            </kbd>
          </button>
          <button type="button" onClick={onFocusNewTopic} className={detailPage.btnGhost}>
            + Topic
            <kbd className="ml-1.5 hidden rounded border border-slate-200 px-1 text-[10px] font-normal text-slate-400 sm:inline dark:border-slate-600">
              N
            </kbd>
          </button>
          {onFocusParking && (
            <button type="button" onClick={onFocusParking} className={detailPage.btnGhost}>
              + Parking
              <kbd className="ml-1.5 hidden rounded border border-slate-200 px-1 text-[10px] font-normal text-slate-400 sm:inline dark:border-slate-600">
                P
              </kbd>
            </button>
          )}
          <button type="button" onClick={onMarkDiscussed} className={detailPage.btnGhost}>
            Mark discussed
            <kbd className="ml-1.5 hidden rounded border border-slate-200 px-1 text-[10px] font-normal text-slate-400 sm:inline dark:border-slate-600">
              Space
            </kbd>
          </button>
          <span className="hidden text-xs text-slate-400 lg:inline">
            J/K navigate · Ctrl+Enter save &amp; next
          </span>
        </div>

        {topicProgress.length > 0 && (
          <nav
            className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-0.5"
            aria-label="Agenda navigator"
          >
            {topicProgress.map((block, idx) => (
              <button
                key={block.id}
                type="button"
                onClick={() => onTopicSelect(idx)}
                title={block.title}
                className={cn(
                  'flex h-7 min-w-[1.75rem] shrink-0 items-center justify-center rounded-md px-1.5 text-[11px] font-medium tabular-nums transition-colors',
                  block.discussed
                    ? 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                    : block.active
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-500 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700',
                )}
              >
                {block.displayNumber ?? idx + 1}
              </button>
            ))}
          </nav>
        )}
      </div>
    </header>
  );
}
