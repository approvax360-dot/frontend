import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Subtask } from '../../services/subtaskApi';
import subtaskAPI from '../../services/subtaskApi';
import SubtaskCard from './SubtaskCard';
import { useToast } from '../../hooks/useToast';
import api from '../../services/api';
import { DEFAULT_WORKING_DAYS_SETTINGS, OrganizationWorkingDaysSettings } from '../../utils/workingDaysCalculator';
import { buildPlanningMetricsMap } from '../../utils/subtaskPlanningMetrics';

interface SubtaskListProps {
  parentTaskId: string;
  canManage: boolean;
  onSubtaskCreated?: () => void;
  taskCreatorId?: string;
  currentUserId?: string;
  isAdmin?: boolean;
  /**
   * Controlled mode: when `subtasks` is provided, the parent owns the data and
   * this component renders from props instead of fetching its own copy. This
   * avoids the duplicate subtasks + working-days requests that happened when
   * both the page and this list fetched independently. Mutations call
   * `onChanged` so the parent can refetch.
   */
  subtasks?: Subtask[];
  loading?: boolean;
  workingDaysSettings?: OrganizationWorkingDaysSettings;
  onChanged?: () => void;
}

const SubtaskList: React.FC<SubtaskListProps> = ({ 
  parentTaskId, 
  canManage, 
  onSubtaskCreated,
  taskCreatorId,
  currentUserId,
  isAdmin = false,
  subtasks: providedSubtasks,
  loading: providedLoading,
  workingDaysSettings: providedWorkingDaysSettings,
  onChanged,
}) => {
  const navigate = useNavigate();
  const isControlled = providedSubtasks !== undefined;
  const [internalSubtasks, setInternalSubtasks] = useState<Subtask[]>([]);
  const [internalLoading, setInternalLoading] = useState(true);
  const [expanded, setExpanded] = useState(true);
  const [internalWorkingDaysSettings, setInternalWorkingDaysSettings] = useState<OrganizationWorkingDaysSettings>(DEFAULT_WORKING_DAYS_SETTINGS);
  const { showToast } = useToast();

  const subtasks = isControlled ? (providedSubtasks as Subtask[]) : internalSubtasks;
  const loading = isControlled ? (providedLoading ?? false) : internalLoading;
  const workingDaysSettings = isControlled
    ? (providedWorkingDaysSettings ?? DEFAULT_WORKING_DAYS_SETTINGS)
    : internalWorkingDaysSettings;

  // In controlled mode, refreshing is the parent's job.
  const refresh = () => {
    if (isControlled) {
      onChanged?.();
    } else {
      loadSubtasks();
    }
  };

  // Check if user can delete subtasks (admin or task creator only)
  const canDelete = isAdmin || (currentUserId === taskCreatorId);

  useEffect(() => {
    // Controlled mode pulls data from props; skip the self-fetch entirely.
    if (isControlled) return;
    loadSubtasks();
    loadWorkingDaysSettings();
  }, [parentTaskId, isControlled]);

  const resolveWorkingDays = (saturdayWorking: 'none' | 'all' | 'alternate' | '2nd_4th'): number[] => {
    if (saturdayWorking === 'none') return [1, 2, 3, 4, 5, 6];
    return [1, 2, 3, 4, 5];
  };

  const loadWorkingDaysSettings = async () => {
    try {
      const [holidaysResponse, saturdayConfigResponse] = await Promise.all([
        api.get('/bank-holidays'),
        api.get('/bank-holidays/saturday-config')
      ]);
      const holidayDates = (holidaysResponse.data || []).map((h: any) => h.date).filter(Boolean);
      const saturdayWorking = (saturdayConfigResponse.data?.saturdayWorking || 'all') as
        'none' | 'all' | 'alternate' | '2nd_4th';
      setInternalWorkingDaysSettings({
        workingDays: resolveWorkingDays(saturdayWorking),
        holidays: holidayDates
      });
    } catch (error) {
      console.error('Failed to load working days settings:', error);
      setInternalWorkingDaysSettings(DEFAULT_WORKING_DAYS_SETTINGS);
    }
  };

  const loadSubtasks = async () => {
    try {
      setInternalLoading(true);
      const response = await subtaskAPI.getByParent(parentTaskId);
      setInternalSubtasks(response.data);
    } catch (error: any) {
      console.error('Failed to load subtasks:', error);
      showToast(error.response?.data?.error || 'Failed to load subtasks', 'error');
    } finally {
      setInternalLoading(false);
    }
  };

  const handleSubtaskCreated = () => {
    refresh();
    if (onSubtaskCreated) {
      onSubtaskCreated();
    }
  };

  const handleDeleteSubtask = async (subtaskId: string) => {
    try {
      await subtaskAPI.delete(subtaskId);
      showToast('Subtask deleted', 'success');
      refresh();
      if (onSubtaskCreated) {
        onSubtaskCreated(); // Refresh parent task data
      }
    } catch (error: any) {
      console.error('Failed to delete subtask:', error);
      showToast(error.response?.data?.error || 'Failed to delete subtask', 'error');
    }
  };

  // Compute transitive planning metrics so multi-hop dependencies (A → B → C)
  // resolve C's forecast against B's forecast, not B's stale baseline.
  const metricsMap = useMemo(
    () => buildPlanningMetricsMap(subtasks as any, workingDaysSettings),
    [subtasks, workingDaysSettings]
  );

  const completedCount = subtasks.filter(s => s.status === 'completed').length;
  const totalCount = subtasks.length;
  const progressPercentage = totalCount > 0 ? (completedCount / totalCount) * 100 : 0;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-6">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-violet-400 border-t-transparent" />
      </div>
    );
  }

  return (
    <div>
      {/* Header — matches the dense, borderless eyebrow style used across the page */}
      <div className="flex items-center justify-between gap-2">
        <button
          onClick={() => setExpanded(!expanded)}
          className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition"
        >
          <svg
            className={`h-3 w-3 transition-transform ${expanded ? 'rotate-90' : ''}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
          Subtasks
          {totalCount > 0 && (
            <span className="font-normal normal-case text-slate-400">
              ({completedCount}/{totalCount} · {progressPercentage.toFixed(0)}%)
            </span>
          )}
        </button>

        {canManage && (
          <button
            onClick={() => navigate(`/tasks/${parentTaskId}/subtasks/create`)}
            className="flex-shrink-0 text-xs font-medium text-violet-600 hover:text-violet-800 dark:text-violet-400 dark:hover:text-violet-200 transition"
          >
            + Create subtask
          </button>
        )}
      </div>

      {/* Progress bar — thin, matches Checklist's */}
      {totalCount > 0 && (
        <div className="mt-2 h-0.5 w-full rounded-full bg-slate-100 dark:bg-slate-800/80">
          <div
            className="h-0.5 rounded-full bg-emerald-500 dark:bg-emerald-600/70 transition-all duration-300"
            style={{ width: `${progressPercentage}%` }}
          />
        </div>
      )}

      {/* Subtasks list */}
      {expanded && (
        <div className="mt-3">
          {subtasks.length === 0 ? (
            <div>
              <p className="text-sm text-slate-400 dark:text-slate-500">No subtasks yet</p>
              {canManage && (
                <button
                  type="button"
                  onClick={() => navigate(`/tasks/${parentTaskId}/subtasks/create`)}
                  className="mt-1 text-sm font-medium text-violet-600 hover:text-violet-800 dark:text-violet-400 dark:hover:text-violet-200 transition"
                >
                  + Create first subtask
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {subtasks.map((subtask) => (
                <SubtaskCard 
                  key={subtask.id} 
                  subtask={subtask}
                  workingDaysSettings={workingDaysSettings}
                  precomputedMetrics={metricsMap.get(subtask.id)}
                  onClick={handleSubtaskCreated}
                  onDelete={handleDeleteSubtask}
                  canDelete={canDelete}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default SubtaskList;

