import React from 'react';
import { Link } from 'react-router-dom';
import { Subtask } from '../../services/subtaskApi';
import SubtaskBadge from './SubtaskBadge';
import { SubtaskReviewBadge } from './SubtaskReviewBadge';
import { format } from 'date-fns';
import { DEFAULT_WORKING_DAYS_SETTINGS, OrganizationWorkingDaysSettings } from '../../utils/workingDaysCalculator';
import { buildSubtaskPlanningMetrics, delayAttributionLabel, SubtaskPlanningMetrics } from '../../utils/subtaskPlanningMetrics';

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
    if (subtask.status === 'completed') return 'text-emerald-600 dark:text-emerald-400';
    if (isOverdue) return 'text-rose-600 dark:text-rose-400';
    
    const daysUntilDue = Math.ceil(
      (new Date(subtask.dueDate).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
    );
    
    if (daysUntilDue <= 2) return 'text-amber-600 dark:text-amber-400';
    return 'text-slate-600 dark:text-slate-400';
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (onDelete && confirm('Delete this subtask? This action cannot be undone.')) {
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
        className="block p-4 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-all hover:shadow-sm cursor-pointer"
        onClick={onClick}
      >
      <div className="flex items-start gap-3">
        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className={`font-medium text-slate-900 dark:text-slate-100 ${
              subtask.status === 'completed' ? 'line-through text-slate-500 dark:text-slate-400' : ''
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
                className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-900/30 dark:text-amber-300"
                title="Manual override: dependencies preserved for reporting, schedule won't auto-shift"
              >
                Manual override
              </span>
            )}
            {isOverdue && (
              <span className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                ⏰ Overdue
              </span>
            )}
            {subtask._count && subtask._count.comments > 0 && (
              <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
                {subtask._count.comments}
              </span>
            )}
          </div>
          
          <div className="flex items-center gap-3 mt-2 text-sm text-slate-600 dark:text-slate-400 flex-wrap">
            <span className="flex items-center gap-1">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
              {subtask.assignee?.name || 'Unassigned'}
            </span>
            
            {subtask.dueDate && (
              <span className={`flex items-center gap-1 ${getDueDateColor()}`}>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                {format(new Date(subtask.dueDate), 'MMM d, yyyy')}
              </span>
            )}
            
            {subtask.estimatedHours && (
              <span className="flex items-center gap-1">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                {Math.round((subtask.estimatedHours / 8) * 10) / 10}d
              </span>
            )}
          </div>
          
          {/* Parent task info (for "My Subtasks" view) */}
          {showParentTask && subtask.parentTask && (
            <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <span>↳ Parent:</span>
              <Link 
                to={`/tasks/${subtask.parentTask.id}`}
                className="text-indigo-600 dark:text-indigo-400 hover:underline font-medium"
                onClick={(e) => e.stopPropagation()}
              >
                {subtask.parentTask.title}
              </Link>
            </div>
          )}
          
          {/* Blocked indicator */}
          {subtask.status === 'blocked' && subtask.blockedBy && subtask.blockedBy.length > 0 && (
            <div className="mt-2 px-2 py-1 rounded bg-amber-50 dark:bg-amber-900/20 text-xs text-amber-700 dark:text-amber-400 flex items-start gap-1">
              <span className="font-medium">🔗 Blocked by:</span>
              <span className="flex-1">
                {subtask.blockedBy.map((dep, idx) => (
                  <span key={dep.id}>
                    {idx > 0 && ', '}
                    {dep.dependsOn?.title}
                  </span>
                ))}
              </span>
            </div>
          )}

          {/* Planning comparison row */}
          {(subtask.startDate || subtask.dueDate || (subtask.blockedBy && subtask.blockedBy.length > 0)) && (
            <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-900/40">
              <div className="grid grid-cols-1 gap-1 text-xs sm:grid-cols-3">
                <p className="text-slate-600 dark:text-slate-300">
                  <span className="font-semibold">Baseline:</span>{' '}
                  {baselineStart ? format(baselineStart, 'dd MMM') : '—'} → {baselineDue ? format(baselineDue, 'dd MMM') : '—'}
                </p>
                <p className="text-indigo-700 dark:text-indigo-300">
                  <span className="font-semibold">Forecast:</span>{' '}
                  {forecastStart ? format(forecastStart, 'dd MMM') : '—'} → {forecastDue ? format(forecastDue, 'dd MMM') : '—'}
                </p>
                <p className="text-emerald-700 dark:text-emerald-300">
                  <span className="font-semibold">Actual:</span>{' '}
                  {actualStart ? format(actualStart, 'dd MMM') : '—'} → {actualEnd ? format(actualEnd, 'dd MMM') : '—'}
                </p>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${
                    currentDelayDays > 0
                      ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300'
                      : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                  }`}
                  title={delayHeadline}
                >
                  {currentDelayDays > 0
                    ? `Current delay: ${currentDelayDays}d (${delayAttributionLabel(delayAttribution)})`
                    : 'On track'}
                </span>
                <span className={`${forecastVarianceDays > 0 ? 'text-rose-600 dark:text-rose-300' : 'text-emerald-600 dark:text-emerald-300'} font-medium`}>
                  Forecast variance: {forecastVarianceDays > 0 ? '+' : ''}{forecastVarianceDays}d
                </span>
                <span className="text-slate-500 dark:text-slate-400">Dependency delay: {dependencyDelayDays}d</span>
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
        className="absolute top-3 right-3 p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20 opacity-0 group-hover:opacity-100 transition-opacity shadow-sm"
        title="Delete subtask"
        aria-label="Delete subtask"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
        </svg>
      </button>
    )}
    </div>
  );
};

export default SubtaskCard;

