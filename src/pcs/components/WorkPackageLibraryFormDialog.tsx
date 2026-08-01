import { useEffect, useState } from 'react';
import type { WorkPackageLibrary } from '../types';
import { cn } from '../../lib/cn';

const LIBRARY_STATUS_OPTIONS = [
  { value: 'draft', label: 'Draft' },
  { value: 'active', label: 'Active' },
  { value: 'archived', label: 'Archived' },
] as const;

interface WorkPackageLibraryFormDialogProps {
  open: boolean;
  mode: 'create' | 'edit';
  initial?: WorkPackageLibrary | null;
  saving?: boolean;
  onClose: () => void;
  onSubmit: (values: {
    code: string;
    name: string;
    description?: string;
    libraryStatus: string;
    defaultDurationDays?: number | null;
  }) => void;
}

export default function WorkPackageLibraryFormDialog({
  open,
  mode,
  initial,
  saving,
  onClose,
  onSubmit,
}: WorkPackageLibraryFormDialogProps) {
  const [code, setCode] = useState(initial?.code ?? '');
  const [name, setName] = useState(initial?.name ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [libraryStatus, setLibraryStatus] = useState(initial?.libraryStatus ?? 'active');
  const [defaultDurationDays, setDefaultDurationDays] = useState(
    initial?.defaultDurationDays != null ? String(initial.defaultDurationDays) : ''
  );

  useEffect(() => {
    if (open) {
      setCode(initial?.code ?? '');
      setName(initial?.name ?? '');
      setDescription(initial?.description ?? '');
      setLibraryStatus(initial?.libraryStatus ?? 'active');
      setDefaultDurationDays(
        initial?.defaultDurationDays != null ? String(initial.defaultDurationDays) : ''
      );
    }
  }, [open, initial]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      code: code.trim(),
      name: name.trim(),
      description: description.trim() || undefined,
      libraryStatus,
      defaultDurationDays: defaultDurationDays ? Number(defaultDurationDays) : null,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div
        className="w-full max-w-md rounded-lg border border-border-subtle bg-surface p-6 shadow-lg"
        role="dialog"
        aria-modal="true"
        aria-labelledby="wp-lib-form-title"
      >
        <h2 id="wp-lib-form-title" className="text-section font-semibold text-ink-primary">
          {mode === 'create' ? 'New Work Package template' : 'Edit Work Package template'}
        </h2>
        <p className="mt-1 text-caption text-ink-caption">
          Reusable deliverable work definition for your organization library.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-caption font-medium text-ink-secondary">Code</label>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="mt-1 w-full rounded-md border border-border-subtle bg-surface px-3 py-2 text-body focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary/30"
              placeholder="RAFT, SLAB, MEP-RI"
              required
            />
          </div>

          <div>
            <label className="block text-caption font-medium text-ink-secondary">Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-md border border-border-subtle bg-surface px-3 py-2 text-body focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary/30"
              placeholder="Raft Foundation, Slab, MEP Rough-in"
              required
            />
          </div>

          <div>
            <label className="block text-caption font-medium text-ink-secondary">
              Description (optional)
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              className="mt-1 w-full rounded-md border border-border-subtle bg-surface px-3 py-2 text-body focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary/30"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-caption font-medium text-ink-secondary">Status</label>
              <select
                value={libraryStatus}
                onChange={(e) => setLibraryStatus(e.target.value)}
                className="mt-1 w-full rounded-md border border-border-subtle bg-surface px-3 py-2 text-body"
              >
                {LIBRARY_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-caption font-medium text-ink-secondary">
                Default days
              </label>
              <input
                type="number"
                min={0}
                value={defaultDurationDays}
                onChange={(e) => setDefaultDurationDays(e.target.value)}
                className="mt-1 w-full rounded-md border border-border-subtle bg-surface px-3 py-2 text-body"
                placeholder="Optional"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md px-4 py-2 text-caption font-medium text-ink-secondary hover:bg-surface-sunken"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !code.trim() || !name.trim()}
              className={cn(
                'rounded-md bg-primary px-4 py-2 text-caption font-medium text-white',
                'hover:bg-primary-hover disabled:opacity-50'
              )}
            >
              {saving ? 'Saving…' : mode === 'create' ? 'Create' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
