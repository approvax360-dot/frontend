import React, { useState, useEffect } from 'react';
import { UpdateSubtaskData } from '../../services/subtaskApi';
import subtaskAPI from '../../services/subtaskApi';
import SearchableUserSelect from '../SearchableUserSelect';
import { useToast } from '../../hooks/useToast';
import api from '../../services/api';

interface User {
  id: string;
  name: string;
  email: string;
}

interface Subtask {
  id: string;
  title: string;
  description?: string;
  status: string;
  assigneeId?: string;
  startDate?: string | null;
  dueDate?: string | null;
  estimatedHours?: number | null;
  priority?: string | null;
}

interface EditSubtaskModalProps {
  subtask: Subtask;
  parentTaskDueDate?: string;
  onClose: () => void;
  onSuccess: () => void;
}

const EditSubtaskModal: React.FC<EditSubtaskModalProps> = ({
  subtask,
  parentTaskDueDate,
  onClose,
  onSuccess
}) => {
  const [formData, setFormData] = useState<UpdateSubtaskData>({
    title: subtask.title,
    description: subtask.description || '',
    assigneeId: subtask.assigneeId,
    startDate: subtask.startDate || undefined,
    dueDate: subtask.dueDate || undefined,
    estimatedHours: subtask.estimatedHours || undefined,
    priority: subtask.priority || undefined
  });
  const [loading, setLoading] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const { showToast } = useToast();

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.title?.trim()) {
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

    try {
      setLoading(true);
      await subtaskAPI.update(subtask.id, formData);
      showToast('Subtask updated successfully', 'success');
      onSuccess();
      onClose();
    } catch (error: any) {
      console.error('Failed to update subtask:', error);
      showToast(error.response?.data?.error || 'Failed to update subtask', 'error');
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
            Edit Subtask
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
        <form onSubmit={handleSubmit} className="px-6 py-4 space-y-4">
          {/* Title */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Title <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={formData.title || ''}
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
              value={formData.description || ''}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-gray-100"
              placeholder="Enter description (optional)"
            />
          </div>

          {/* Assignee & Priority */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Assignee
              </label>
              <SearchableUserSelect
                users={users}
                value={formData.assigneeId}
                onChange={(userId) => setFormData({ ...formData, assigneeId: userId })}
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
                Estimated Hours
              </label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={formData.estimatedHours || ''}
                onChange={(e) => setFormData({ ...formData, estimatedHours: e.target.value ? parseFloat(e.target.value) : undefined })}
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
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              )}
              {loading ? 'Updating...' : 'Update Subtask'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditSubtaskModal;








