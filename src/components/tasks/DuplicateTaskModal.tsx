import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import api from '../../services/api';
import { useProjectStore } from '../../stores/projectStore';

interface DuplicateTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  taskId: string;
  currentProjectId?: string | null;
  currentFolderId?: string | null;
  onSuccess?: (duplicatedTask: any) => void;
}

interface Project {
  id: string;
  name: string;
  color?: string;
}

interface TaskFolder {
  id: string;
  name: string;
  projectId: string;
  description?: string | null;
  isArchived?: boolean;
}

const DuplicateTaskModal = ({
  isOpen,
  onClose,
  taskId,
  currentProjectId,
  currentFolderId,
  onSuccess,
}: DuplicateTaskModalProps) => {
  const { projects, fetchProjects } = useProjectStore();
  const [selectedProjectId, setSelectedProjectId] = useState<string>(currentProjectId || '');
  const [selectedFolderId, setSelectedFolderId] = useState<string>(currentFolderId || '');
  const [folders, setFolders] = useState<TaskFolder[]>([]);
  const [includeSubtasks, setIncludeSubtasks] = useState(true);
  const [resetDates, setResetDates] = useState(false);
  const [resetStatus, setResetStatus] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadingFolders, setLoadingFolders] = useState(false);

  // Filter out 'all' project option
  const availableProjects = projects.filter((p: Project) => p.id !== 'all');

  // Fetch folders when project changes
  useEffect(() => {
    if (isOpen && selectedProjectId) {
      fetchFolders(selectedProjectId);
    } else {
      setFolders([]);
      setSelectedFolderId('');
    }
  }, [selectedProjectId, isOpen]);

  // Reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      setSelectedProjectId(currentProjectId || '');
      setSelectedFolderId(currentFolderId || '');
      setIncludeSubtasks(true);
      setResetDates(false);
      setResetStatus(true);
      setError(null);
      if (currentProjectId) {
        fetchFolders(currentProjectId);
      }
    }
  }, [isOpen, currentProjectId, currentFolderId]);

  // Fetch projects on mount
  useEffect(() => {
    if (isOpen) {
      fetchProjects();
    }
  }, [isOpen, fetchProjects]);

  const fetchFolders = async (projectId: string) => {
    if (!projectId) {
      setFolders([]);
      return;
    }

    setLoadingFolders(true);
    try {
      const response = await api.get(`/task-folders?projectId=${projectId}`);
      const projectFolders = (response.data || []).filter(
        (f: TaskFolder) => !f.isArchived
      );
      setFolders(projectFolders);
      
      // If current folder doesn't belong to selected project, clear it
      if (selectedFolderId) {
        const folderExists = projectFolders.some((f: TaskFolder) => f.id === selectedFolderId);
        if (!folderExists) {
          setSelectedFolderId('');
        }
      }
    } catch (err: any) {
      console.error('Failed to fetch folders:', err);
      setFolders([]);
    } finally {
      setLoadingFolders(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedProjectId) {
      setError('Please select a project');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const response = await api.tasks.duplicate(taskId, {
        projectId: selectedProjectId,
        folderId: selectedFolderId || undefined,
        includeSubtasks,
        resetDates,
        resetStatus,
      });

      if (onSuccess) {
        onSuccess(response.data.task);
      }

      onClose();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to duplicate task');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50">
      <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl dark:bg-slate-800">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          Duplicate Task
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Create a copy of this task in the selected project
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Project Selection */}
          <div>
            <label
              htmlFor="duplicate-project"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Project *
            </label>
            <select
              id="duplicate-project"
              value={selectedProjectId}
              onChange={(e) => {
                setSelectedProjectId(e.target.value);
                setSelectedFolderId(''); // Clear folder when project changes
              }}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
              required
            >
              <option value="">Select a project</option>
              {availableProjects.map((project: Project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </div>

          {/* Folder Selection */}
          <div>
            <label
              htmlFor="duplicate-folder"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Folder
            </label>
            <select
              id="duplicate-folder"
              value={selectedFolderId}
              onChange={(e) => setSelectedFolderId(e.target.value)}
              disabled={!selectedProjectId || loadingFolders}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-100 disabled:text-slate-500 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:disabled:bg-slate-800 dark:disabled:text-slate-600"
            >
              <option value="">No folder</option>
              {folders.map((folder: TaskFolder) => (
                <option key={folder.id} value={folder.id}>
                  {folder.name}
                </option>
              ))}
            </select>
          </div>

          {/* Options */}
          <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-700">
            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={includeSubtasks}
                onChange={(e) => setIncludeSubtasks(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-700"
              />
              <span className="text-sm text-slate-700 dark:text-slate-300">
                Include subtasks
              </span>
            </label>

            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={resetDates}
                onChange={(e) => setResetDates(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-700"
              />
              <span className="text-sm text-slate-700 dark:text-slate-300">
                Reset dates (unchecked = smart relative dates)
              </span>
            </label>

            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={resetStatus}
                onChange={(e) => setResetStatus(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-700"
              />
              <span className="text-sm text-slate-700 dark:text-slate-300">
                Reset status to 'Open'
              </span>
            </label>
          </div>

          {/* Error Message */}
          {error && (
            <div className="rounded-md bg-red-50 p-3 text-sm text-red-800 dark:bg-red-900/20 dark:text-red-300">
              {error}
            </div>
          )}

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !selectedProjectId}
              className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-50"
            >
              {isSubmitting ? 'Duplicating...' : 'Duplicate'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};

export default DuplicateTaskModal;
