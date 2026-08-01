import { useMemo, useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useProjectStore } from '../../stores/projectStore';
import PcsFeatureGate from '../components/PcsFeatureGate';
import PcsProjectNav from '../components/PcsProjectNav';
import PlanningUnitTree from '../components/PlanningUnitTree';
import type { PlanningUnitTreeNode } from '../types';
import {
  useCreatePlanningUnit,
  useCreatePlanningUnitType,
  useDeletePlanningUnit,
  usePlanningUnitTree,
  usePlanningUnitTypes,
  useUpdatePlanningUnit,
  useWorkPackageInstances,
} from '../hooks/usePcsQueries';

function findNode(tree: PlanningUnitTreeNode[], id: string): PlanningUnitTreeNode | null {
  for (const node of tree) {
    if (node.id === id) return node;
    const found = findNode(node.children, id);
    if (found) return found;
  }
  return null;
}

export default function PcsProjectSetupPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { getProjectById, fetchProjects } = useProjectStore();
  const project = projectId ? getProjectById(projectId) : undefined;

  useEffect(() => {
    fetchProjects(false);
  }, [fetchProjects]);

  const { data: types = [], isLoading: typesLoading } = usePlanningUnitTypes();
  const { data: tree = [], isLoading: treeLoading, error: treeError } = usePlanningUnitTree(projectId);
  const { data: instances = [] } = useWorkPackageInstances(projectId);

  const createUnit = useCreatePlanningUnit(projectId!);
  const updateUnit = useUpdatePlanningUnit(projectId!);
  const deleteUnit = useDeletePlanningUnit(projectId!);
  const createType = useCreatePlanningUnitType();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = useMemo(
    () => (selectedId ? findNode(tree, selectedId) : null),
    [tree, selectedId]
  );

  const instanceCountByNode = useMemo(() => {
    const map = new Map<string, number>();
    for (const inst of instances) {
      if (inst.controlNodeId) {
        map.set(inst.controlNodeId, (map.get(inst.controlNodeId) ?? 0) + 1);
      }
    }
    return map;
  }, [instances]);

  if (!projectId) return null;

  return (
    <PcsFeatureGate>
      <PcsProjectNav projectName={project?.name} />

      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          {treeLoading ? (
            <p className="text-body text-ink-secondary">Loading hierarchy…</p>
          ) : treeError ? (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-body text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
              Could not load Planning Units. Ensure PCS is enabled on this project.
            </div>
          ) : (
            <PlanningUnitTree
              tree={tree}
              types={types}
              typesLoading={typesLoading}
              selectedId={selectedId}
              onSelect={(node) => setSelectedId(node?.id ?? null)}
              onCreate={async (values, parentId) => {
                await createUnit.mutateAsync({ ...values, parentNodeId: parentId ?? null });
              }}
              onUpdate={async (id, values) => {
                await updateUnit.mutateAsync({ id, ...values });
              }}
              onDelete={async (id) => {
                await deleteUnit.mutateAsync(id);
              }}
              onCreateType={async (values) => {
                await createType.mutateAsync(values);
              }}
            />
          )}
        </div>

        <div className="lg:col-span-2">
          <div className="sticky top-4 rounded-lg border border-border-subtle bg-surface-raised p-4">
            <h3 className="text-caption font-semibold uppercase tracking-wide text-ink-caption">
              Selection
            </h3>
            {!selected ? (
              <p className="mt-3 text-body text-ink-secondary">
                Select a Planning Unit to view details and attached Work Packages.
              </p>
            ) : (
              <dl className="mt-3 space-y-2 text-body">
                <div>
                  <dt className="text-caption text-ink-caption">Name</dt>
                  <dd className="font-medium text-ink-primary">{selected.name}</dd>
                </div>
                <div>
                  <dt className="text-caption text-ink-caption">Code</dt>
                  <dd>{selected.code}</dd>
                </div>
                <div>
                  <dt className="text-caption text-ink-caption">Status</dt>
                  <dd className="capitalize">{selected.status.replace('_', ' ')}</dd>
                </div>
                <div>
                  <dt className="text-caption text-ink-caption">Work Packages on unit</dt>
                  <dd>{instanceCountByNode.get(selected.id) ?? 0}</dd>
                </div>
                <Link
                  to={`/pcs/projects/${projectId}/packages?planningUnitId=${selected.id}`}
                  className="mt-3 inline-block text-caption font-medium text-primary hover:underline"
                >
                  Manage Work Packages →
                </Link>
              </dl>
            )}
          </div>
        </div>
      </div>
    </PcsFeatureGate>
  );
}
