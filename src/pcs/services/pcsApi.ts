import api from '../../services/api';
import type {
  InstanceTransitions,
  PlanningUnitTreeNode,
  PlanningUnitType,
  PcsLifecycleStatus,
  WorkItem,
  WorkPackageInstance,
  WorkPackageLibrary,
} from '../types';

const base = '/pcs';

// --- Planning Unit types (org) ---
export async function fetchPlanningUnitTypes(): Promise<PlanningUnitType[]> {
  const { data } = await api.get(`${base}/planning-unit-types`);
  return data;
}

export async function createPlanningUnitType(body: {
  code: string;
  name: string;
  description?: string;
}): Promise<PlanningUnitType> {
  const { data } = await api.post(`${base}/planning-unit-types`, body);
  return data;
}

// --- Planning Units (project tree) ---
export async function fetchPlanningUnitTree(projectId: string): Promise<PlanningUnitTreeNode[]> {
  const { data } = await api.get(`${base}/projects/${projectId}/planning-units`);
  return data;
}

export async function createPlanningUnit(
  projectId: string,
  body: {
    planningUnitTypeId: string;
    code: string;
    name: string;
    parentNodeId?: string | null;
    status?: string;
  }
): Promise<PlanningUnitTreeNode> {
  const { data } = await api.post(`${base}/projects/${projectId}/planning-units`, body);
  return data;
}

export async function updatePlanningUnit(
  projectId: string,
  id: string,
  body: Partial<{
    name: string;
    code: string;
    parentNodeId: string | null;
    status: string;
    planningUnitTypeId: string;
  }>
): Promise<PlanningUnitTreeNode> {
  const { data } = await api.put(`${base}/projects/${projectId}/planning-units/${id}`, body);
  return data;
}

export async function deletePlanningUnit(projectId: string, id: string): Promise<void> {
  await api.delete(`${base}/projects/${projectId}/planning-units/${id}`);
}

// --- Work Package library ---
export async function fetchWorkPackageLibrary(): Promise<WorkPackageLibrary[]> {
  const { data } = await api.get(`${base}/work-packages`);
  return data;
}

export async function createWorkPackage(body: {
  code: string;
  name: string;
  description?: string | null;
  libraryStatus?: string;
  defaultDurationDays?: number | null;
}): Promise<WorkPackageLibrary> {
  const { data } = await api.post(`${base}/work-packages`, body);
  return data;
}

export async function updateWorkPackage(
  id: string,
  body: Partial<{
    code: string;
    name: string;
    description: string | null;
    libraryStatus: string;
    defaultDurationDays: number | null;
  }>
): Promise<WorkPackageLibrary> {
  const { data } = await api.put(`${base}/work-packages/${id}`, body);
  return data;
}

export async function deleteWorkPackage(id: string): Promise<void> {
  await api.delete(`${base}/work-packages/${id}`);
}

// --- Work Package instances ---
export async function fetchWorkPackageInstances(
  projectId: string,
  controlNodeId?: string
): Promise<WorkPackageInstance[]> {
  const { data } = await api.get(`${base}/projects/${projectId}/work-package-instances`, {
    params: controlNodeId ? { controlNodeId } : undefined,
  });
  return data;
}

export async function createWorkPackageInstance(
  projectId: string,
  body: {
    workPackageId: string;
    instanceCode: string;
    name: string;
    controlNodeId?: string | null;
    plannedStart?: string | null;
    plannedFinish?: string | null;
  }
): Promise<WorkPackageInstance> {
  const { data } = await api.post(`${base}/projects/${projectId}/work-package-instances`, body);
  return data;
}

export async function updateWorkPackageInstance(
  projectId: string,
  instanceId: string,
  body: Partial<{
    name: string;
    instanceCode: string;
    controlNodeId: string | null;
    plannedStart: string | null;
    plannedFinish: string | null;
  }>
): Promise<WorkPackageInstance> {
  const { data } = await api.put(
    `${base}/projects/${projectId}/work-package-instances/${instanceId}`,
    body
  );
  return data;
}

export async function fetchInstanceTransitions(
  projectId: string,
  instanceId: string
): Promise<InstanceTransitions> {
  const { data } = await api.get(
    `${base}/projects/${projectId}/work-package-instances/${instanceId}/transitions`
  );
  return data;
}

export async function transitionWorkPackageInstance(
  projectId: string,
  instanceId: string,
  body: {
    toStatus: PcsLifecycleStatus;
    hasStartSignal?: boolean;
    hasReviewerSignOff?: boolean;
    isAdminRollback?: boolean;
    rollbackReason?: string;
    completionThreshold?: number;
  }
): Promise<WorkPackageInstance> {
  const { data } = await api.post(
    `${base}/projects/${projectId}/work-package-instances/${instanceId}/transition`,
    body
  );
  return data;
}

// --- Work Items ---
export async function fetchWorkItems(
  projectId: string,
  instanceId: string
): Promise<WorkItem[]> {
  const { data } = await api.get(
    `${base}/projects/${projectId}/work-package-instances/${instanceId}/work-items`
  );
  return data;
}

export async function createWorkItem(
  projectId: string,
  instanceId: string,
  body: { code: string; name: string; itemType?: string }
): Promise<WorkItem> {
  const { data } = await api.post(
    `${base}/projects/${projectId}/work-package-instances/${instanceId}/work-items`,
    body
  );
  return data;
}
