import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useProjectStore } from '../../stores/projectStore';
import PcsFeatureGate from '../components/PcsFeatureGate';
import PcsProjectNav from '../components/PcsProjectNav';
import WorkPackageInstanceLifecyclePanel from '../components/WorkPackageInstanceLifecyclePanel';
import {
  useCreateWorkItem,
  useCreateWorkPackageInstance,
  usePlanningUnitTree,
  useWorkItems,
  useWorkPackageInstances,
  useWorkPackageLibrary,
} from '../hooks/usePcsQueries';
import { LIFECYCLE_LABELS } from '../types';
import { cn } from '../../lib/cn';

export default function PcsProjectPackagesPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const [searchParams] = useSearchParams();
  const preselectedNode = searchParams.get('planningUnitId');
  const { getProjectById } = useProjectStore();
  const project = projectId ? getProjectById(projectId) : undefined;

  const { data: library = [] } = useWorkPackageLibrary();
  const activeLibrary = library.filter((p) => p.libraryStatus === 'active');
  const { data: tree = [] } = usePlanningUnitTree(projectId);
  const { data: instances = [], isLoading } = useWorkPackageInstances(projectId);
  const [selectedInstanceId, setSelectedInstanceId] = useState<string | null>(null);
  const selectedInstance = instances.find((i) => i.id === selectedInstanceId) ?? null;
  const { data: workItems = [] } = useWorkItems(projectId, selectedInstanceId ?? undefined);

  const createInstance = useCreateWorkPackageInstance(projectId!);
  const createItem = useCreateWorkItem(projectId!, selectedInstanceId!);

  const [showAttach, setShowAttach] = useState(false);
  const [attachForm, setAttachForm] = useState({
    workPackageId: '',
    instanceCode: '',
    name: '',
    controlNodeId: preselectedNode ?? '',
  });
  const [itemForm, setItemForm] = useState({ code: '', name: '' });

  if (!projectId) return null;

  const flatNodes: Array<{ id: string; label: string }> = [];
  const walk = (nodes: typeof tree, prefix = '') => {
    for (const n of nodes) {
      flatNodes.push({ id: n.id, label: `${prefix}${n.name}` });
      walk(n.children, `${prefix}  `);
    }
  };
  walk(tree);

  return (
    <PcsFeatureGate>
      <PcsProjectNav projectName={project?.name} />

      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-body font-semibold text-ink-primary">Work Packages on project</h2>
            <p className="text-caption text-ink-caption">
              Attach library templates, add Work Items, and advance lifecycle.
            </p>
          </div>
          <div className="flex gap-2">
            <Link
              to="/pcs/library"
              className="rounded-md border border-border-subtle px-3 py-2 text-caption font-medium text-ink-secondary hover:bg-surface-sunken"
            >
              Manage library
            </Link>
            <button
              type="button"
              onClick={() => setShowAttach(true)}
              disabled={activeLibrary.length === 0}
              className="rounded-md bg-primary px-3 py-2 text-caption font-medium text-white hover:bg-primary-hover disabled:opacity-50"
            >
              Attach package
            </button>
          </div>
        </div>

        {activeLibrary.length === 0 && (
          <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-caption text-amber-900">
            No active templates in library.{' '}
            <Link to="/pcs/library" className="font-medium underline">
              Create Work Package templates
            </Link>{' '}
            first — no Primavera required.
          </div>
        )}

        {isLoading ? (
          <p className="mt-6 text-body text-ink-secondary">Loading…</p>
        ) : (
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <div className="space-y-4">
              <div className="rounded-lg border border-border-subtle">
                <div className="border-b border-border-subtle px-4 py-2 text-caption font-semibold uppercase text-ink-caption">
                  Instances
                </div>
                <ul className="divide-y divide-border-subtle">
                  {instances.length === 0 && (
                    <li className="px-4 py-6 text-center text-body text-ink-secondary">
                      No Work Package instances yet.
                    </li>
                  )}
                  {instances.map((inst) => {
                    const lc = inst.lifecycleStatus as keyof typeof LIFECYCLE_LABELS;
                    return (
                      <li key={inst.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedInstanceId(inst.id)}
                          className={cn(
                            'flex w-full items-start justify-between px-4 py-3 text-left hover:bg-surface-sunken',
                            selectedInstanceId === inst.id && 'bg-primary/5'
                          )}
                        >
                          <div>
                            <div className="font-medium text-ink-primary">{inst.name}</div>
                            <div className="text-caption text-ink-caption">{inst.instanceCode}</div>
                            {inst._count && (
                              <div className="text-caption text-ink-caption">
                                {inst._count.workItems} item{inst._count.workItems === 1 ? '' : 's'}
                              </div>
                            )}
                          </div>
                          <span className="rounded bg-surface-sunken px-2 py-0.5 text-caption">
                            {LIFECYCLE_LABELS[lc] ?? inst.lifecycleStatus.replace('_', ' ')}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {selectedInstance && (
                <WorkPackageInstanceLifecyclePanel
                  projectId={projectId}
                  instance={selectedInstance}
                  workItemCount={selectedInstance._count?.workItems ?? workItems.length}
                />
              )}
            </div>

            <div className="rounded-lg border border-border-subtle">
              <div className="border-b border-border-subtle px-4 py-2 text-caption font-semibold uppercase text-ink-caption">
                Work Items
              </div>
              {!selectedInstanceId ? (
                <p className="px-4 py-6 text-body text-ink-secondary">
                  Select a Work Package instance to manage Work Items.
                </p>
              ) : (
                <>
                  <ul className="divide-y divide-border-subtle">
                    {workItems.map((item) => (
                      <li key={item.id} className="flex justify-between px-4 py-3">
                        <span className="text-body">{item.name}</span>
                        <span className="text-caption text-ink-caption">{item.code}</span>
                      </li>
                    ))}
                    {workItems.length === 0 && (
                      <li className="px-4 py-4 text-body text-ink-secondary">
                        No Work Items yet — add at least one before committing to Planned.
                      </li>
                    )}
                  </ul>
                  <form
                    className="flex gap-2 border-t border-border-subtle p-3"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await createItem.mutateAsync(itemForm);
                      setItemForm({ code: '', name: '' });
                    }}
                  >
                    <input
                      placeholder="Code"
                      value={itemForm.code}
                      onChange={(e) => setItemForm((f) => ({ ...f, code: e.target.value }))}
                      className="flex-1 rounded border border-border-subtle px-2 py-1 text-body"
                      required
                    />
                    <input
                      placeholder="Name"
                      value={itemForm.name}
                      onChange={(e) => setItemForm((f) => ({ ...f, name: e.target.value }))}
                      className="flex-1 rounded border border-border-subtle px-2 py-1 text-body"
                      required
                    />
                    <button
                      type="submit"
                      className="rounded bg-primary px-3 py-1 text-caption text-white"
                    >
                      Add
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        )}

        {showAttach && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <form
              className="w-full max-w-md rounded-lg border border-border-subtle bg-surface p-6 shadow-lg"
              onSubmit={async (e) => {
                e.preventDefault();
                const pkg = library.find((p) => p.id === attachForm.workPackageId);
                await createInstance.mutateAsync({
                  ...attachForm,
                  controlNodeId: attachForm.controlNodeId || null,
                  name: attachForm.name || pkg?.name || attachForm.instanceCode,
                });
                setShowAttach(false);
                setAttachForm({
                  workPackageId: '',
                  instanceCode: '',
                  name: '',
                  controlNodeId: preselectedNode ?? '',
                });
              }}
            >
              <h3 className="text-section font-semibold">Attach Work Package</h3>
              <div className="mt-4 space-y-3">
                <select
                  value={attachForm.workPackageId}
                  onChange={(e) => {
                    const pkg = activeLibrary.find((p) => p.id === e.target.value);
                    setAttachForm((f) => ({
                      ...f,
                      workPackageId: e.target.value,
                      name: f.name || pkg?.name || '',
                      instanceCode: f.instanceCode || pkg?.code || '',
                    }));
                  }}
                  className="w-full rounded-md border border-border-subtle px-3 py-2"
                  required
                >
                  <option value="">Library package…</option>
                  {activeLibrary.map((pkg) => (
                    <option key={pkg.id} value={pkg.id}>
                      {pkg.name} ({pkg.code})
                    </option>
                  ))}
                </select>
                <select
                  value={attachForm.controlNodeId}
                  onChange={(e) => setAttachForm((f) => ({ ...f, controlNodeId: e.target.value }))}
                  className="w-full rounded-md border border-border-subtle px-3 py-2"
                >
                  <option value="">No Planning Unit</option>
                  {flatNodes.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.label}
                    </option>
                  ))}
                </select>
                <input
                  placeholder="Instance code"
                  value={attachForm.instanceCode}
                  onChange={(e) => setAttachForm((f) => ({ ...f, instanceCode: e.target.value }))}
                  className="w-full rounded-md border border-border-subtle px-3 py-2"
                  required
                />
                <input
                  placeholder="Display name"
                  value={attachForm.name}
                  onChange={(e) => setAttachForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full rounded-md border border-border-subtle px-3 py-2"
                  required
                />
              </div>
              <div className="mt-4 flex justify-end gap-2">
                <button type="button" onClick={() => setShowAttach(false)} className="px-4 py-2">
                  Cancel
                </button>
                <button type="submit" className="rounded-md bg-primary px-4 py-2 text-white">
                  Attach
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </PcsFeatureGate>
  );
}
