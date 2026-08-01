import { useMutation, useQuery, useQueryClient } from 'react-query';
import {
  createPlanningUnit,
  createPlanningUnitType,
  createWorkItem,
  createWorkPackage,
  createWorkPackageInstance,
  deletePlanningUnit,
  deleteWorkPackage,
  fetchInstanceTransitions,
  fetchPlanningUnitTree,
  fetchPlanningUnitTypes,
  fetchWorkItems,
  fetchWorkPackageInstances,
  fetchWorkPackageLibrary,
  transitionWorkPackageInstance,
  updatePlanningUnit,
  updateWorkPackage,
  updateWorkPackageInstance,
} from '../services/pcsApi';
import type { PcsLifecycleStatus } from '../types';

export const pcsKeys = {
  types: ['pcs', 'planning-unit-types'] as const,
  tree: (projectId: string) => ['pcs', 'planning-units', projectId] as const,
  packages: (projectId: string, controlNodeId?: string) =>
    ['pcs', 'work-package-instances', projectId, controlNodeId ?? 'all'] as const,
  library: ['pcs', 'work-package-library'] as const,
  workItems: (projectId: string, instanceId: string) =>
    ['pcs', 'work-items', projectId, instanceId] as const,
  transitions: (projectId: string, instanceId: string) =>
    ['pcs', 'instance-transitions', projectId, instanceId] as const,
};

function invalidateInstances(qc: ReturnType<typeof useQueryClient>, projectId: string) {
  qc.invalidateQueries(['pcs', 'work-package-instances', projectId]);
}

export function usePlanningUnitTypes() {
  return useQuery(pcsKeys.types, fetchPlanningUnitTypes);
}

export function usePlanningUnitTree(projectId: string | undefined) {
  return useQuery(
    pcsKeys.tree(projectId ?? ''),
    () => fetchPlanningUnitTree(projectId!),
    { enabled: Boolean(projectId) }
  );
}

export function useWorkPackageLibrary() {
  return useQuery(pcsKeys.library, fetchWorkPackageLibrary);
}

export function useWorkPackageInstances(projectId: string | undefined, controlNodeId?: string) {
  return useQuery(
    pcsKeys.packages(projectId ?? '', controlNodeId),
    () => fetchWorkPackageInstances(projectId!, controlNodeId),
    { enabled: Boolean(projectId) }
  );
}

export function useWorkItems(projectId: string | undefined, instanceId: string | undefined) {
  return useQuery(
    pcsKeys.workItems(projectId ?? '', instanceId ?? ''),
    () => fetchWorkItems(projectId!, instanceId!),
    { enabled: Boolean(projectId && instanceId) }
  );
}

export function useInstanceTransitions(
  projectId: string | undefined,
  instanceId: string | undefined
) {
  return useQuery(
    pcsKeys.transitions(projectId ?? '', instanceId ?? ''),
    () => fetchInstanceTransitions(projectId!, instanceId!),
    { enabled: Boolean(projectId && instanceId) }
  );
}

export function useCreatePlanningUnitType() {
  const qc = useQueryClient();
  return useMutation(createPlanningUnitType, {
    onSuccess: () => qc.invalidateQueries(pcsKeys.types),
  });
}

export function useCreatePlanningUnit(projectId: string) {
  const qc = useQueryClient();
  return useMutation(
    (body: Parameters<typeof createPlanningUnit>[1]) => createPlanningUnit(projectId, body),
    { onSuccess: () => qc.invalidateQueries(pcsKeys.tree(projectId)) }
  );
}

export function useUpdatePlanningUnit(projectId: string) {
  const qc = useQueryClient();
  return useMutation(
    ({ id, ...body }: { id: string } & Parameters<typeof updatePlanningUnit>[2]) =>
      updatePlanningUnit(projectId, id, body),
    { onSuccess: () => qc.invalidateQueries(pcsKeys.tree(projectId)) }
  );
}

export function useDeletePlanningUnit(projectId: string) {
  const qc = useQueryClient();
  return useMutation((id: string) => deletePlanningUnit(projectId, id), {
    onSuccess: () => qc.invalidateQueries(pcsKeys.tree(projectId)),
  });
}

export function useCreateWorkPackage() {
  const qc = useQueryClient();
  return useMutation(createWorkPackage, {
    onSuccess: () => qc.invalidateQueries(pcsKeys.library),
  });
}

export function useUpdateWorkPackage() {
  const qc = useQueryClient();
  return useMutation(
    ({ id, ...body }: { id: string } & Parameters<typeof updateWorkPackage>[1]) =>
      updateWorkPackage(id, body),
    { onSuccess: () => qc.invalidateQueries(pcsKeys.library) }
  );
}

export function useDeleteWorkPackage() {
  const qc = useQueryClient();
  return useMutation(deleteWorkPackage, {
    onSuccess: () => qc.invalidateQueries(pcsKeys.library),
  });
}

export function useCreateWorkPackageInstance(projectId: string) {
  const qc = useQueryClient();
  return useMutation(
    (body: Parameters<typeof createWorkPackageInstance>[1]) =>
      createWorkPackageInstance(projectId, body),
    {
      onSuccess: () => invalidateInstances(qc, projectId),
    }
  );
}

export function useUpdateWorkPackageInstance(projectId: string, instanceId: string) {
  const qc = useQueryClient();
  return useMutation(
    (body: Parameters<typeof updateWorkPackageInstance>[2]) =>
      updateWorkPackageInstance(projectId, instanceId, body),
    {
      onSuccess: () => {
        invalidateInstances(qc, projectId);
        qc.invalidateQueries(pcsKeys.transitions(projectId, instanceId));
      },
    }
  );
}

export function useTransitionWorkPackageInstance(projectId: string, instanceId: string) {
  const qc = useQueryClient();
  return useMutation(
    (body: Parameters<typeof transitionWorkPackageInstance>[2]) =>
      transitionWorkPackageInstance(projectId, instanceId, body),
    {
      onSuccess: () => {
        invalidateInstances(qc, projectId);
        qc.invalidateQueries(pcsKeys.transitions(projectId, instanceId));
        qc.invalidateQueries(pcsKeys.workItems(projectId, instanceId));
      },
    }
  );
}

export function useCreateWorkItem(projectId: string, instanceId: string) {
  const qc = useQueryClient();
  return useMutation(
    (body: Parameters<typeof createWorkItem>[2]) => createWorkItem(projectId, instanceId, body),
    {
      onSuccess: () => {
        qc.invalidateQueries(pcsKeys.workItems(projectId, instanceId));
        invalidateInstances(qc, projectId);
        qc.invalidateQueries(pcsKeys.transitions(projectId, instanceId));
      },
    }
  );
}

/** Human-readable transition action labels */
export function transitionActionLabel(to: PcsLifecycleStatus): string {
  const labels: Record<PcsLifecycleStatus, string> = {
    draft: 'Rollback to draft',
    planned: 'Commit to planned',
    ready: 'Mark ready',
    in_progress: 'Start work',
    blocked: 'Mark blocked',
    completed: 'Mark completed',
    verified: 'Verify & sign off',
  };
  return labels[to] ?? to.replace('_', ' ');
}
