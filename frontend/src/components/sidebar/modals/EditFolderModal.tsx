import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import api from '../../../services/api';

interface EditFolderModalProps {
  isOpen: boolean;
  onClose: () => void;
  folderId: string;
  projectId: string;
  initialData: {
    name: string;
    description?: string | null;
    color?: string | null;
  };
  onFolderUpdated?: () => void;
}

const PRESET_COLORS = [
  '#6366f1', // indigo
  '#8b5cf6', // violet
  '#ec4899', // pink
  '#f43f5e', // rose
  '#f97316', // orange
  '#eab308', // yellow
  '#84cc16', // lime
  '#10b981', // emerald
  '#06b6d4', // cyan
  '#3b82f6', // blue
];

const EditFolderModal = ({ 
  isOpen, 
  onClose, 
  folderId, 
  projectId,
  initialData,
  onFolderUpdated 
}: EditFolderModalProps) => {
  const [name, setName] = useState(initialData.name);
  const [description, setDescription] = useState(initialData.description || '');
  const [color, setColor] = useState(initialData.color || PRESET_COLORS[0]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Update form when initialData changes
  useEffect(() => {
    if (isOpen) {
      setName(initialData.name);
      setDescription(initialData.description || '');
      setColor(initialData.color || PRESET_COLORS[0]);
      setError(null);
    }
  }, [isOpen, initialData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setIsSubmitting(true);
    setError(null);
    
    try {
      await api.put(`/task-folders/${folderId}`, {
        name: name.trim(),
        description: description.trim() || undefined,
        color,
      });

      onFolderUpdated?.();
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to update folder');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-lg bg-white shadow-xl dark:bg-slate-800">
        <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-700">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Edit Folder
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Update folder details
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6">
          <div className="space-y-4">
            <div>
              <label
                htmlFor="edit-folder-name"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Folder Name *
              </label>
              <input
                id="edit-folder-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Backend Tasks"
                required
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
                autoFocus
              />
            </div>

            <div>
              <label
                htmlFor="edit-folder-description"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Description (optional)
              </label>
              <textarea
                id="edit-folder-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief description of the folder"
                rows={3}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                Color
              </label>
              <div className="flex flex-wrap gap-2">
                {PRESET_COLORS.map((presetColor) => (
                  <button
                    key={presetColor}
                    type="button"
                    onClick={() => setColor(presetColor)}
                    className={`h-8 w-8 rounded-full border-2 transition-all ${
                      color === presetColor
                        ? 'border-slate-900 scale-110 dark:border-slate-100'
                        : 'border-slate-300 hover:scale-105 dark:border-slate-600'
                    }`}
                    style={{ backgroundColor: presetColor }}
                    aria-label={`Select color ${presetColor}`}
                  />
                ))}
              </div>
            </div>

            {error && (
              <div className="rounded-md bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-900/20 dark:text-rose-400">
                {error}
              </div>
            )}
          </div>

          <div className="mt-6 flex gap-3">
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

export default EditFolderModal;

