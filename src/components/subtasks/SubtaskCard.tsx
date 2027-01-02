import React from 'react';
import { Link } from 'react-router-dom';
import { Subtask } from '../../services/subtaskApi';
import SubtaskBadge from './SubtaskBadge';
import { SubtaskReviewBadge } from './SubtaskReviewBadge';
import { format } from 'date-fns';
import { DEFAULT_WORKING_DAYS_SETTINGS, OrganizationWorkingDaysSettings } from '../../utils/workingDaysCalculator';
import { buildSubtaskPlanningMetrics, delayAttributionLabel, SubtaskPlanningMetrics } from '../../utils/subtaskPlanningMetrics';
import { confirmDelete } from '../Common/confirmDelete';

interface SubtaskCardProps {
  subtask: Subtask;
  workingDaysSettings?: OrganizationWorkingDaysSettings;
  onClick?: () => void;
  showParentTask?: boolean;
  onDelete?: (subtaskId: string) => void;
  canDelete?: boolean;
  /**
   * Optional pre-computed metrics, used when the parent component computes
   * a transitive forecast map (multi-hop dependency propagation).
   */
  precomputedMetrics?: SubtaskPlanningMetrics;
}

const SubtaskCard: React.FC<SubtaskCardProps> = ({ 
  subtask, 
  workingDaysSettings = DEFAULT_WORKING_DAYS_SETTINGS,
  onClick, 
  showParentTask = false,
  onDelete,
  canDelete = false,
  precomputedMetrics
}) => {
  const isOverdue = subtask.dueDate && 
    new Date(subtask.dueDate) < new Date() && 
    subtask.status !== 'completed';

  const getDueDateColor = () => {
    if (!subtask.dueDate) return 'text-slate-500 dark:text-slate-400';
    if (subtask.status === 'completed') return 'text-slate-400 dark:text-slate-500';
    if (isOverdue) return 'text-rose-600 dark:text-rose-400/90';
    
    const daysUntilDue = Math.ceil(
      (new Date(subtask.dueDate).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
    );
    
    if (daysUntilDue <= 2) return 'text-amber-600 dark:text-amber-400/90';
    return 'text-slate-500 dark:text-slate-400';
  };

  const handleDelete = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (onDelete && (await confirmDelete({ title: 'Delete subtask', message: 'This action cannot be undone.', itemName: subtask.title }))) {
      onDelete(subtask.id);
    }
  };

  const metrics = precomputedMetrics ?? buildSubtaskPlanningMetrics(subtask as any, workingDaysSettings);
  const {
    baselineStart,
    baselineDue,
    forecastStart,
    forecastDue,
    actualStart,
    actualEnd,
    forecastVarianceDays,
    dependencyDelayDays,
    currentDelayDays,
    delayAttribution,
    delayHeadline,
  } = metrics;

  return (
    <div className="relative group">
      <Link 
        to={`/subtasks/${subtask.id}`}
        className="block rounded-lg border border-slate-100/80 p-3 transition-colors hover:bg-slate-50 dark:border-slate-800/40 dark:bg-slate-800/15 dark:hover:bg-slate-800/25 cursor-pointer"
        onClick={onClick}
      >
      <div className="flex items-start gap-3">
        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className={`text-sm font-medium leading-snug ${
              subtask.status === 'completed'
                ? 'text-slate-500 dark:text-slate-400'
                : 'text-slate-700 dark:text-slate-300'
            }`}>
              {subtask.title}
            </h4>
            <SubtaskBadge status={subtask.status} size="sm" />
            {/* Review status badge */}
            {subtask.reviewStatus && subtask.reviewStatus !== 'not_submitted' && (
              <SubtaskReviewBadge reviewStatus={subtask.reviewStatus} />
            )}
            {/*
              Manual-override badge: subtask has dependencies AND scheduleMode is manual.
              In this state the schedule is frozen but the dependency edges are still
              kept in the database for delay reporting / critical-path analysis.
            */}
            {subtask.scheduleMode === 'manual' && subtask.blockedBy && subtask.blockedBy.length > 0 && (
              <span
                className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                title="Manual override: dependencies preserved for reporting, schedule won't auto-shift"
              >
                Manual override
              </span>
            )}
            {isOverdue && (
              <span className="text-[11px] font-medium text-rose-500 dark:text-rose-400">
                Overdue
              </span>
            )}
            {subtask._count && subtask._count.comments > 0 && (
              <span className="text-[11px] text-slate-400 dark:text-slate-500 flex items-center gap-1">
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
                {subtask._count.comments}
              </span>
            )}
          </div>
          
          <div className="flex items-center gap-3 mt-2 text-[12px] text-slate-500 dark:text-slate-400 flex-wrap">
            <span className="flex items-center gap-1.5">
              <svg className="w-3.5 h-3.5 text-slate-400/80 dark:text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
              {subtask.assignee?.name || 'Unassigned'}
            </span>
            
            {subtask.dueDate && (
              <span className={`flex items-center gap-1 ${getDueDateColor()}`}>
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                {format(new Date(subtask.dueDate), 'MMM d, yyyy')}
              </span>
            )}
            
            {subtask.estimatedHours && (
              <span className="flex items-center gap-1">
                <svg className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                {Math.round((subtask.estimatedHours / 8) * 10) / 10}d
              </span>
            )}
          </div>
          
          {/* Parent task info (for "My Subtasks" view) */}
          {showParentTask && subtask.parentTask && (
            <div className="mt-1.5 text-[11px] text-slate-400 dark:text-slate-500 flex items-center gap-1">
              <span>Parent:</span>
              <Link 
                to={`/tasks/${subtask.parentTask.id}`}
                className="text-violet-600 dark:text-violet-400 hover:underline font-medium"
                onClick={(e) => e.stopPropagation()}
              >
                {subtask.parentTask.title}
              </Link>
            </div>
          )}
          
          {/* Blocked indicator */}
          {subtask.status === 'blocked' && subtask.blockedBy && subtask.blockedBy.length > 0 && (
            <p className="mt-1.5 text-[11px] text-amber-600 dark:text-amber-400">
              <span className="font-medium">Blocked by</span>{' '}
              {subtask.blockedBy.map((dep, idx) => (
                <span key={dep.id}>
                  {idx > 0 && ', '}
                  {dep.dependsOn?.title}
                </span>
              ))}
            </p>
          )}

          {/* Planning comparison — background wash only, no nested border */}
          {(subtask.startDate || subtask.dueDate || (subtask.blockedBy && subtask.blockedBy.length > 0)) && (
            <div className="mt-2.5 rounded-md bg-slate-50/80 px-2.5 py-2 dark:bg-slate-900/30">
              <div className="grid grid-cols-1 gap-y-2 text-[11px] sm:grid-cols-3 sm:gap-x-4">
                <div>
                  <p className="font-normal uppercase tracking-wide text-slate-400 dark:text-slate-500">Baseline</p>
                  <p className="mt-0.5 text-slate-600 dark:text-slate-300">
                    {baselineStart ? format(baselineStart, 'dd MMM yyyy') : '—'} → {baselineDue ? format(baselineDue, 'dd MMM yyyy') : '—'}
                  </p>
                </div>
                <div>
                  <p className="font-normal uppercase tracking-wide text-slate-400 dark:text-slate-500">Forecast</p>
                  <p className="mt-0.5 text-slate-600 dark:text-slate-300">
                    {forecastStart ? format(forecastStart, 'dd MMM yyyy') : '—'} → {forecastDue ? format(forecastDue, 'dd MMM yyyy') : '—'}
                  </p>
                </div>
                <div>
                  <p className="font-normal uppercase tracking-wide text-slate-400 dark:text-slate-500">Actual</p>
                  <p className="mt-0.5 text-slate-600 dark:text-slate-300">
                    {actualStart ? format(actualStart, 'dd MMM yyyy') : '—'} → {actualEnd ? format(actualEnd, 'dd MMM yyyy') : '—'}
                  </p>
                </div>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                <span title={delayHeadline}>
                  {currentDelayDays > 0 ? (
                    <span className="text-rose-600 dark:text-rose-400/90">
                      Delay: {currentDelayDays}d ({delayAttributionLabel(delayAttribution)})
                    </span>
                  ) : (
                    <span className="text-emerald-600/90 dark:text-emerald-400/80">On track</span>
                  )}
                </span>
                {forecastVarianceDays !== 0 && (
                  <span className={forecastVarianceDays > 0 ? 'text-rose-600/90 dark:text-rose-400/80' : 'text-slate-500 dark:text-slate-400'}>
                    Variance: {forecastVarianceDays > 0 ? '+' : ''}{forecastVarianceDays}d
                  </span>
                )}
                {dependencyDelayDays > 0 && (
                  <span>Dependency delay: {dependencyDelayDays}d</span>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </Link>
    
    {/* Delete button - only visible to admin and task creator */}
    {canDelete && onDelete && (
      <button
        onClick={handleDelete}
        className="absolute top-2.5 right-2.5 p-1.5 rounded-md text-slate-400 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-900/20 dark:hover:text-rose-400 opacity-0 group-hover:opacity-100 transition-colors"
        title="Delete subtask"
        aria-label="Delete subtask"
      >
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
        </svg>
      </button>
    )}
    </div>
  );
};

export default SubtaskCard;

