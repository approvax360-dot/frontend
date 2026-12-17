import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useProjectStore } from '../../../stores/projectStore';
import { useOrganizationStore } from '../../../stores/organizationStore';
import { useAuth } from '../../../contexts/AuthContext';
import { PCS_FEATURE_KEY } from '../../../pcs/types';

interface EditProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: string;
  initialData: {
    name: string;
    description?: string | null;
    color?: string | null;
    pcsEnabled?: boolean;
  };
}

const PRESET_COLORS = [
  '#6366f1',
  '#8b5cf6',
  '#ec4899',
  '#f43f5e',
  '#f97316',
  '#eab308',
  '#84cc16',
  '#10b981',
  '#06b6d4',
  '#3b82f6',
];

const EditProjectModal = ({ isOpen, onClose, projectId, initialData }: EditProjectModalProps) => {
  const { updateProject } = useProjectStore();
  const { isFeatureEnabled, fetchFeatures } = useOrganizationStore();
  const { user } = useAuth();
  const [name, setName] = useState(initialData.name);
  const [description, setDescription] = useState(initialData.description || '');
  const [color, setColor] = useState(initialData.color || PRESET_COLORS[0]);
  const [pcsEnabled, setPcsEnabled] = useState(initialData.pcsEnabled ?? false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const orgHasPcs = isFeatureEnabled(PCS_FEATURE_KEY);
  const isAdmin = user?.role === 'admin';
  const showPcsToggle = isAdmin && orgHasPcs;

  useEffect(() => {
    if (isOpen) {
      fetchFeatures();
    }
  }, [isOpen, fetchFeatures]);

  useEffect(() => {
    if (isOpen) {
      setName(initialData.name);
      setDescription(initialData.description || '');
      setColor(initialData.color || PRESET_COLORS[0]);
      setPcsEnabled(initialData.pcsEnabled ?? false);
      setError(null);
    }
  }, [isOpen, initialData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setIsSubmitting(true);
    setError(null);

    try {
      await updateProject(projectId, {
        name: name.trim(),
        description: description.trim() || undefined,
        color,
        ...(showPcsToggle && { pcsEnabled }),
      });

      onClose();
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      setError(axiosErr.response?.data?.error || 'Failed to update project');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50">
      <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl dark:bg-slate-800">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Edit Project</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Update project details</p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="edit-project-name"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Project Name *
            </label>
            <input
              id="edit-project-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Marketing Campaign"
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
              autoFocus
            />
          </div>

          <div>
            <label
              htmlFor="edit-project-description"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Description (optional)
            </label>
            <textarea
              id="edit-project-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief description of the project"
              rows={3}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
            />
          </div>

          {showPcsToggle && (
            <div className="rounded-lg border border-indigo-200 bg-indigo-50/50 p-4 dark:border-indigo-900/50 dark:bg-indigo-950/30">
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={pcsEnabled}
                  onChange={(e) => setPcsEnabled(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <div>
                  <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    Use as Project Control project
                  </span>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                    Workspaces stay for tasks. Turn this on when this workspace is a Snagger project.
                  </p>
                </div>
              </label>
            </div>
          )}

          {error && (
            <div className="rounded-md bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-900/20 dark:text-rose-400">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Color</label>
            <div className="mt-2 flex flex-wrap gap-2">
              {PRESET_COLORS.map((presetColor) => (
                <button
                  key={presetColor}
                  type="button"
                  onClick={() => setColor(presetColor)}
                  className={`h-8 w-8 rounded-md transition-transform hover:scale-110 ${
                    color === presetColor ? 'ring-2 ring-slate-400 ring-offset-2' : ''
                  }`}
                  style={{ backgroundColor: presetColor }}
                  title={presetColor}
                />
              ))}
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!name.trim() || isSubmitting}
              className="flex-1 rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-indigo-500 dark:hover:bg-indigo-600"
            >
              {isSubmitting ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};

export default EditProjectModal;
