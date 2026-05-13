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
}

const SubtaskList: React.FC<SubtaskListProps> = ({ 
  parentTaskId, 
  canManage, 
  onSubtaskCreated,
  taskCreatorId,
  currentUserId,
  isAdmin = false
}) => {
  const navigate = useNavigate();
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(true);
  const [workingDaysSettings, setWorkingDaysSettings] = useState<OrganizationWorkingDaysSettings>(DEFAULT_WORKING_DAYS_SETTINGS);
  const { showToast } = useToast();
  
  // Check if user can delete subtasks (admin or task creator only)
  const canDelete = isAdmin || (currentUserId === taskCreatorId);

  useEffect(() => {
    loadSubtasks();
    loadWorkingDaysSettings();
  }, [parentTaskId]);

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
      setWorkingDaysSettings({
        workingDays: resolveWorkingDays(saturdayWorking),
        holidays: holidayDates
      });
    } catch (error) {
      console.error('Failed to load working days settings:', error);
      setWorkingDaysSettings(DEFAULT_WORKING_DAYS_SETTINGS);
    }
  };

  const loadSubtasks = async () => {
    try {
      setLoading(true);
      const response = await subtaskAPI.getByParent(parentTaskId);
      setSubtasks(response.data);
    } catch (error: any) {
      console.error('Failed to load subtasks:', error);
      showToast(error.response?.data?.error || 'Failed to load subtasks', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSubtaskCreated = () => {
    loadSubtasks();
    if (onSubtaskCreated) {
      onSubtaskCreated();
    }
  };

  const handleDeleteSubtask = async (subtaskId: string) => {
    try {
      await subtaskAPI.delete(subtaskId);
      showToast('Subtask deleted', 'success');
      loadSubtasks();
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
      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
        <div className="flex items-center justify-center p-6">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-400 border-t-transparent" />
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
      {/* Header */}
      <header className="border-b border-slate-100 px-3 py-2 sm:px-6 sm:py-4 dark:border-slate-700">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              onClick={() => setExpanded(!expanded)}
              className="text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition flex-shrink-0"
            >
              <svg 
                className={`w-5 h-5 transition-transform ${expanded ? 'rotate-90' : ''}`} 
                fill="none" 
                stroke="currentColor" 
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
            <h2 className="text-lg sm:text-xl font-semibold text-slate-900 dark:text-slate-100">
              Subtasks
            </h2>
            {totalCount > 0 && (
              <span className="text-sm text-slate-500 dark:text-slate-400 hidden sm:inline">
                {completedCount} of {totalCount} completed ({progressPercentage.toFixed(0)}%)
              </span>
            )}
          </div>
          
          {canManage && (
            <button
              onClick={() => navigate(`/tasks/${parentTaskId}/subtasks/create`)}
              className="px-3 py-1.5 sm:px-4 sm:py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors flex items-center gap-2 text-sm font-medium flex-shrink-0"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              <span className="hidden sm:inline">Create Subtask</span>
              <span className="sm:hidden">Create</span>
            </button>
          )}
        </div>
        
        {/* Progress bar */}
        {totalCount > 0 && (
          <div className="mt-3">
            <div className="flex items-center justify-between mb-1 sm:hidden">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {completedCount} / {totalCount} ({progressPercentage.toFixed(0)}%)
              </span>
            </div>
            <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2">
              <div
                className="bg-indigo-600 h-2 rounded-full transition-all duration-300"
                style={{ width: `${progressPercentage}%` }}
              />
            </div>
          </div>
        )}
      </header>

      {/* Subtasks list */}
      {expanded && (
        <div className="px-3 py-2 sm:px-6 sm:py-6">
          {subtasks.length === 0 ? (
            <div className="text-center py-8">
              <svg 
                className="w-16 h-16 mx-auto text-slate-400 dark:text-slate-600 mb-4"
                fill="none" 
                stroke="currentColor" 
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
              <p className="text-slate-500 dark:text-slate-400 mb-2 font-medium">No subtasks yet</p>
              {canManage && (
                <p className="text-sm text-slate-400 dark:text-slate-500">
                  Break down this task into smaller, manageable subtasks
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-3">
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
    </section>
  );
};

export default SubtaskList;

