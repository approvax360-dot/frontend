import { useState } from 'react';
import { Link } from 'react-router-dom';
import { isAxiosError } from 'axios';
import PcsFeatureGate from '../components/PcsFeatureGate';
import WorkPackageLibraryFormDialog from '../components/WorkPackageLibraryFormDialog';
import {
  useCreateWorkPackage,
  useDeleteWorkPackage,
  useUpdateWorkPackage,
  useWorkPackageLibrary,
} from '../hooks/usePcsQueries';
import type { WorkPackageLibrary } from '../types';
import { LIBRARY_STATUS_LABELS } from '../types';
import { cn } from '../../lib/cn';
import { confirmDelete } from '../../components/Common/confirmDelete';

export default function PcsWorkPackageLibraryPage() {
  const { data: library = [], isLoading } = useWorkPackageLibrary();
  const createPkg = useCreateWorkPackage();
  const updatePkg = useUpdateWorkPackage();
  const deletePkg = useDeleteWorkPackage();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<WorkPackageLibrary | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const openCreate = () => {
    setEditTarget(null);
    setDialogOpen(true);
  };

  const openEdit = (pkg: WorkPackageLibrary) => {
    setEditTarget(pkg);
    setDialogOpen(true);
  };

  const handleDelete = async (pkg: WorkPackageLibrary) => {
    setDeleteError(null);
    if (!(await confirmDelete({ title: 'Delete template', message: 'This cannot be undone.', itemName: pkg.name }))) return;
    try {
      await deletePkg.mutateAsync(pkg.id);
    } catch (err) {
      const msg = isAxiosError(err)
        ? (err.response?.data as { error?: string })?.error ?? 'Delete failed'
        : 'Delete failed';
      setDeleteError(msg);
    }
  };

  return (
    <PcsFeatureGate>
      <div className="border-b border-border-subtle bg-surface-raised/60">
        <div className="mx-auto max-w-4xl px-4 py-4 sm:px-6">
          <nav className="mb-1 text-caption text-ink-caption">
            <Link to="/pcs" className="hover:text-primary">
              Project Control
            </Link>
            <span className="mx-1.5">/</span>
            <span className="text-ink-secondary">Work Package library</span>
          </nav>
          <h1 className="text-section font-semibold text-ink-primary">Work Package library</h1>
          <p className="mt-1 text-body text-ink-secondary">
            Org-wide templates — Raft, Slab, MEP, and more. Attach these to projects without
            Primavera.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
        <div className="flex items-center justify-between">
          <p className="text-caption text-ink-caption">
            {library.length} template{library.length === 1 ? '' : 's'}
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="rounded-md bg-primary px-3 py-2 text-caption font-medium text-white hover:bg-primary-hover"
          >
            New template
          </button>
        </div>

        {deleteError && (
          <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-caption text-red-800">
            {deleteError}
          </div>
        )}

        {isLoading ? (
          <p className="mt-8 text-body text-ink-secondary">Loading…</p>
        ) : library.length === 0 ? (
          <div className="mt-8 rounded-lg border border-dashed border-border-subtle p-10 text-center">
            <p className="text-body text-ink-secondary">No Work Package templates yet.</p>
            <p className="mt-2 text-caption text-ink-caption">
              Create Raft, Columns, Slab, MEP Rough-in — then attach them on any project.
            </p>
            <button
              type="button"
              onClick={openCreate}
              className="mt-4 rounded-md bg-primary px-4 py-2 text-caption font-medium text-white"
            >
              Create first template
            </button>
          </div>
        ) : (
          <div className="mt-6 overflow-hidden rounded-lg border border-border-subtle">
            <table className="w-full text-left text-body">
              <thead className="border-b border-border-subtle bg-surface-sunken text-caption font-semibold uppercase text-ink-caption">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Default days</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {library.map((pkg) => (
                  <tr key={pkg.id} className="hover:bg-surface-sunken/50">
                    <td className="px-4 py-3 font-mono text-caption">{pkg.code}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-ink-primary">{pkg.name}</div>
                      {pkg.description && (
                        <div className="text-caption text-ink-caption">{pkg.description}</div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          'rounded px-2 py-0.5 text-caption capitalize',
                          pkg.libraryStatus === 'active'
                            ? 'bg-green-100 text-green-800'
                            : pkg.libraryStatus === 'archived'
                              ? 'bg-gray-100 text-gray-600'
                              : 'bg-amber-100 text-amber-800'
                        )}
                      >
                        {LIBRARY_STATUS_LABELS[pkg.libraryStatus] ?? pkg.libraryStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-ink-secondary">
                      {pkg.defaultDurationDays ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openEdit(pkg)}
                        className="mr-2 text-caption text-primary hover:underline"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(pkg)}
                        className="text-caption text-red-600 hover:underline"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <WorkPackageLibraryFormDialog
        open={dialogOpen}
        mode={editTarget ? 'edit' : 'create'}
        initial={editTarget}
        saving={createPkg.isLoading || updatePkg.isLoading}
        onClose={() => setDialogOpen(false)}
        onSubmit={async (values) => {
          if (editTarget) {
            await updatePkg.mutateAsync({ id: editTarget.id, ...values });
          } else {
            await createPkg.mutateAsync(values);
          }
          setDialogOpen(false);
        }}
      />
    </PcsFeatureGate>
  );
}
