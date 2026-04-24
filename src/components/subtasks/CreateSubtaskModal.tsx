import React, { useState, useEffect } from 'react';
import subtaskAPI, { CreateSubtaskData } from '../../services/subtaskApi';
import { useToast } from '../../hooks/useToast';
import SearchableUserSelect from '../SearchableUserSelect';
import api from '../../services/api';
import { calculateDueDate, DEFAULT_WORKING_DAYS_SETTINGS, OrganizationWorkingDaysSettings } from '../../utils/workingDaysCalculator';

interface CreateSubtaskModalProps {
  parentTaskId: string;
  parentTaskDueDate?: string;
  onClose: () => void;
  onSuccess: () => void;
}

interface User {
  id: string;
  name: string;
  email: string;
}

interface ExistingSubtask {
  id: string;
  title: string;
  startDate?: string | null;
  dueDate?: string | null;
}

interface DependencySelection {
  dependsOnId: string;
  type: 'finish_to_start' | 'start_to_start';
}

interface DependencyAnchor {
  dependsOnId: string;
  type: 'finish_to_start' | 'start_to_start';
  anchorDate: Date;
}

const CreateSubtaskModal: React.FC<CreateSubtaskModalProps> = ({
  parentTaskId,
  parentTaskDueDate,
  onClose,
  onSuccess
}) => {
  const [formData, setFormData] = useState<CreateSubtaskData>({
    title: '',
    description: '',
    assigneeId: undefined,
    startDate: undefined,
    dueDate: undefined,
    estimatedHours: undefined,
    priority: undefined
  });
  const [loading, setLoading] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const [availableSubtasks, setAvailableSubtasks] = useState<ExistingSubtask[]>([]);
  const [dependencies, setDependencies] = useState<DependencySelection[]>([]);
  const [selectedDependencySubtask, setSelectedDependencySubtask] = useState('');
  const [selectedDependencyType, setSelectedDependencyType] = useState<'finish_to_start' | 'start_to_start'>('finish_to_start');
  const [requiredDays, setRequiredDays] = useState<number>(1);
  const [workingDaysSettings, setWorkingDaysSettings] = useState<OrganizationWorkingDaysSettings>(DEFAULT_WORKING_DAYS_SETTINGS);
  const { showToast } = useToast();

  const toDateInput = (value?: string | null): string | undefined => {
    if (!value) return undefined;
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return undefined;
    return d.toISOString().split('T')[0];
  };

  const resolveWorkingDays = (saturdayWorking: 'none' | 'all' | 'alternate' | '2nd_4th'): number[] => {
    if (saturdayWorking === 'none') return [1, 2, 3, 4, 5, 6];
    return [1, 2, 3, 4, 5];
  };

  // Fetch users for assignee selection
  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const response = await api.get('/users');
        setUsers(response.data);
      } catch (error) {
        console.error('Failed to fetch users:', error);
      }
    };
    fetchUsers();
  }, []);

  useEffect(() => {
    const fetchWorkingDaysSettings = async () => {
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
        console.error('Failed to fetch working days settings:', error);
        setWorkingDaysSettings(DEFAULT_WORKING_DAYS_SETTINGS);
      }
    };
    fetchWorkingDaysSettings();
  }, []);

  // Fetch existing subtasks for dependency-first planning
  useEffect(() => {
    const fetchSubtasks = async () => {
      try {
        const response = await subtaskAPI.getByParent(parentTaskId);
        setAvailableSubtasks(response.data || []);
      } catch (error) {
        console.error('Failed to fetch subtasks for dependency picker:', error);
      }
    };
    fetchSubtasks();
  }, [parentTaskId]);

  const handleAddDependency = () => {
    if (!selectedDependencySubtask) return;
    const exists = dependencies.some((d) => d.dependsOnId === selectedDependencySubtask);
    if (exists) {
      showToast('This dependency is already added', 'error');
      return;
    }
    setDependencies((prev) => [
      ...prev,
      { dependsOnId: selectedDependencySubtask, type: selectedDependencyType }
    ]);
    setSelectedDependencySubtask('');
  };

  const handleRemoveDependency = (index: number) => {
    setDependencies((prev) => prev.filter((_, i) => i !== index));
  };

  const getDependencyAnchors = (): DependencyAnchor[] => {
    const anchors: DependencyAnchor[] = [];
    for (const dep of dependencies) {
      const predecessor = availableSubtasks.find((s) => s.id === dep.dependsOnId);
      if (!predecessor) continue;
      const baseValue = dep.type === 'start_to_start' ? predecessor.startDate : predecessor.dueDate;
      if (!baseValue) continue;
      const parsed = new Date(baseValue);
      if (Number.isNaN(parsed.getTime())) continue;
      anchors.push({
        dependsOnId: dep.dependsOnId,
        type: dep.type,
        anchorDate: parsed
      });
    }
    return anchors;
  };

  const dependencyAnchorsForPreview = dependencies.length > 0 ? getDependencyAnchors() : [];
  const drivingDependencyForPreview = dependencyAnchorsForPreview.length > 0
    ? dependencyAnchorsForPreview.reduce((latest, current) =>
      current.anchorDate > latest.anchorDate ? current : latest,
    dependencyAnchorsForPreview[0])
    : null;
  const drivingSubtaskForPreview = drivingDependencyForPreview
    ? availableSubtasks.find((s) => s.id === drivingDependencyForPreview.dependsOnId)
    : null;

  // Auto-derive start/due dates when dependencies are selected
  useEffect(() => {
    if (dependencies.length === 0) return;
    const anchors = getDependencyAnchors();
    if (anchors.length === 0) {
      setFormData((prev) => ({ ...prev, startDate: undefined, dueDate: undefined }));
      return;
    }

    const baseDate = anchors.reduce((latest, current) =>
      current.anchorDate > latest ? current.anchorDate : latest,
    anchors[0].anchorDate);

    const dependencyBaseDate = baseDate.toISOString().split('T')[0];
    const computedDueDate = calculateDueDate(baseDate, requiredDays, workingDaysSettings);
    const autoDueDate = computedDueDate.toISOString().split('T')[0];
    setFormData((prev) => ({
      ...prev,
      startDate: dependencyBaseDate,
      dueDate: autoDueDate,
      estimatedHours: requiredDays > 0 ? requiredDays * 8 : prev.estimatedHours
    }));
  }, [dependencies, requiredDays, workingDaysSettings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.title.trim()) {
      showToast('Please enter a title', 'error');
      return;
    }

    // Validate date range
    if (formData.startDate && formData.dueDate) {
      if (new Date(formData.startDate) > new Date(formData.dueDate)) {
        showToast('Start date cannot be later than due date', 'error');
        return;
      }
    }

    // Validate due date
    if (formData.dueDate && parentTaskDueDate) {
      if (new Date(formData.dueDate) > new Date(parentTaskDueDate)) {
        showToast('Subtask due date cannot be later than parent task due date', 'error');
        return;
      }
    }

    // Dependency-first validation
    if (dependencies.length > 0) {
      if (!requiredDays || requiredDays <= 0) {
        showToast('Required days must be greater than 0', 'error');
        return;
      }
      if (!formData.startDate || !formData.dueDate) {
        showToast('Unable to derive schedule from selected dependency', 'error');
        return;
      }
    }

    const dependencyAnchors = dependencies.length > 0 ? getDependencyAnchors() : [];
    if (dependencies.length > 0 && dependencyAnchors.length === 0) {
      showToast('Selected dependencies do not have valid planning dates', 'error');
      return;
    }

    try {
      setLoading(true);
      const drivingDependency = dependencyAnchors.length > 0
        ? dependencyAnchors.reduce((latest, current) =>
            current.anchorDate > latest.anchorDate ? current : latest,
          dependencyAnchors[0])
        : null;

      const payload: CreateSubtaskData = {
        ...formData,
        ...(drivingDependency
          ? {
              dependsOnId: drivingDependency.dependsOnId,
              dependencyType: drivingDependency.type,
              requiredDays,
              estimatedHours: requiredDays * 8
            }
          : {})
      };
      const createResponse = await subtaskAPI.create(parentTaskId, payload);
      const createdSubtask = createResponse.data;

      if (dependencies.length > 0 && drivingDependency) {
        for (const dep of dependencies) {
          if (dep.dependsOnId === drivingDependency.dependsOnId && dep.type === drivingDependency.type) {
            continue;
          }
          try {
            await subtaskAPI.addDependency(createdSubtask.id, dep);
          } catch (depError) {
            console.error('Failed to create dependency:', depError);
          }
        }
      }

      showToast('Subtask created successfully', 'success');
      onSuccess();
      onClose();
    } catch (error: any) {
      console.error('Failed to create subtask:', error);
      showToast(error.response?.data?.error || 'Failed to create subtask', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
            Create Subtask
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Title */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Title <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-gray-100"
              placeholder="Enter subtask title"
              required
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Description
            </label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-gray-100"
              placeholder="Add more details..."
            />
          </div>

          {/* Assignee & Priority */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Assign To
              </label>
              <SearchableUserSelect
                users={users}
                value={formData.assigneeId || null}
                onChange={(userId) => setFormData({ ...formData, assigneeId: userId || undefined })}
                placeholder="Select assignee"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Priority
              </label>
              <select
                value={formData.priority || ''}
                onChange={(e) => setFormData({ ...formData, priority: e.target.value || undefined })}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-gray-100"
              >
                <option value="">None</option>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
          </div>

          {/* Dependency-first Planning */}
          <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-4 dark:border-blue-800 dark:bg-blue-900/20">
            <p className="mb-3 text-sm font-medium text-blue-800 dark:text-blue-200">
              Dependency-first planning (optional)
            </p>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Depends On
                </label>
                <select
                  value={selectedDependencySubtask}
                  onChange={(e) => setSelectedDependencySubtask(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-gray-100"
                >
                  <option value="">No dependency</option>
                  {availableSubtasks.map((subtask) => (
                    <option key={subtask.id} value={subtask.id}>
                      {subtask.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Dependency Type
                </label>
                <select
                  value={selectedDependencyType}
                  onChange={(e) => setSelectedDependencyType(e.target.value as 'finish_to_start' | 'start_to_start')}
                  disabled={!selectedDependencySubtask}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-gray-100 disabled:opacity-50"
                >
                  <option value="finish_to_start">Finish-to-Start (FS)</option>
                  <option value="start_to_start">Start-to-Start (SS)</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Required Days
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={requiredDays}
                  onChange={(e) => setRequiredDays(Math.max(1, parseInt(e.target.value || '1', 10)))}
                  disabled={dependencies.length === 0}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-gray-100 disabled:opacity-50"
                />
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between">
              <button
                type="button"
                onClick={handleAddDependency}
                disabled={!selectedDependencySubtask}
                className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-50"
              >
                Add Dependency
              </button>
              {dependencies.length > 0 && (
                <p className="text-xs text-blue-700 dark:text-blue-300">
                  Schedule is auto-driven by latest dependency anchor date.
                </p>
              )}
            </div>
            {dependencies.length > 0 && (
              <div className="mt-3 space-y-2">
                {dependencies.map((dep, index) => {
                  const subtask = availableSubtasks.find((s) => s.id === dep.dependsOnId);
                  return (
                    <div key={`${dep.dependsOnId}-${dep.type}-${index}`} className="flex items-center justify-between rounded border border-blue-200 bg-white px-3 py-2 text-sm dark:border-blue-800 dark:bg-gray-800">
                      <div>
                        <p className="font-medium text-gray-900 dark:text-gray-100">{subtask?.title || 'Unknown subtask'}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          {dep.type === 'finish_to_start' ? 'Finish-to-Start (FS)' : 'Start-to-Start (SS)'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveDependency(index)}
                        className="text-red-600 hover:text-red-700 dark:text-red-400"
                      >
                        Remove
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
            {dependencies.length > 0 && drivingDependencyForPreview && formData.startDate && formData.dueDate && (
              <div className="mt-3 rounded-md border border-blue-300 bg-white/80 px-3 py-2 text-xs dark:border-blue-700 dark:bg-gray-900/50">
                <p className="font-semibold text-blue-800 dark:text-blue-300">Dependency Schedule Preview</p>
                <p className="mt-1 text-gray-700 dark:text-gray-200">
                  Driver: <span className="font-medium">{drivingSubtaskForPreview?.title || 'Selected predecessor'}</span> (
                  {drivingDependencyForPreview.type === 'finish_to_start' ? 'FS' : 'SS'}) on{' '}
                  <span className="font-medium">{drivingDependencyForPreview.anchorDate.toLocaleDateString()}</span>
                </p>
                <p className="mt-1 text-gray-700 dark:text-gray-200">
                  Start: <span className="font-medium">{new Date(formData.startDate).toLocaleDateString()}</span>
                  {' '}| Finish: <span className="font-medium">{new Date(formData.dueDate).toLocaleDateString()}</span>
                  {' '}| Required Days: <span className="font-medium">{requiredDays}</span>
                </p>
              </div>
            )}
          </div>

          {/* Start Date, Due Date & Estimated Hours */}
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Start Date
              </label>
              <input
                type="date"
                value={formData.startDate || ''}
                onChange={(e) => setFormData({ ...formData, startDate: e.target.value || undefined })}
                disabled={dependencies.length > 0}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-gray-100"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Due Date
              </label>
              <input
                type="date"
                value={formData.dueDate || ''}
                onChange={(e) => setFormData({ ...formData, dueDate: e.target.value || undefined })}
                disabled={dependencies.length > 0}
                max={parentTaskDueDate ? parentTaskDueDate.split('T')[0] : undefined}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-gray-100"
              />
              {parentTaskDueDate && (
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  Parent due: {new Date(parentTaskDueDate).toLocaleDateString()}
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Estimated Days
              </label>
              <input
                type="number"
                min="0"
                step="0.1"
                value={formData.estimatedHours ? (formData.estimatedHours / 8).toFixed(1) : ''}
                onChange={(e) =>
                  setFormData({ ...formData, estimatedHours: e.target.value ? parseFloat(e.target.value) * 8 : undefined })
                }
                disabled={dependencies.length > 0}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-gray-100"
                placeholder="0.0"
              />
            </div>
          </div>

          {/* Buttons */}
          <div className="flex justify-end gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700"
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              disabled={loading}
            >
              {loading && (
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
              )}
              Create Subtask
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateSubtaskModal;

