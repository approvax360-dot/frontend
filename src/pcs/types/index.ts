/** PCS UI types — glossary labels in UI, Pcs* names in API payloads only where required */

export type PcsPlanningUnitStatus = 'planned' | 'active' | 'complete' | 'on_hold';

export type PcsLifecycleStatus =
  | 'draft'
  | 'planned'
  | 'ready'
  | 'in_progress'
  | 'blocked'
  | 'completed'
  | 'verified';

export interface PlanningUnitType {
  id: string;
  organizationId: string;
  code: string;
  name: string;
  description?: string | null;
  sortOrder: number;
  metadata?: string | null;
  isActive: boolean;
}

export interface PlanningUnitTreeNode {
  id: string;
  organizationId: string;
  projectId: string;
  parentNodeId: string | null;
  planningUnitTypeId: string;
  code: string;
  name: string;
  sortOrder: number;
  status: PcsPlanningUnitStatus | string;
  metadata?: string | null;
  externalRef?: string | null;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  children: PlanningUnitTreeNode[];
  planningUnitType?: PlanningUnitType;
}

export interface WorkPackageLibrary {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  libraryStatus: string;
  defaultDurationDays?: number | null;
  category?: { id: string; code: string; name: string } | null;
}

export interface InstanceTransitions {
  currentStatus: PcsLifecycleStatus | string;
  allowed: PcsLifecycleStatus[];
}

export const LIFECYCLE_LABELS: Record<PcsLifecycleStatus, string> = {
  draft: 'Draft',
  planned: 'Planned',
  ready: 'Ready',
  in_progress: 'In progress',
  blocked: 'Blocked',
  completed: 'Completed',
  verified: 'Verified',
};

export const LIBRARY_STATUS_LABELS: Record<string, string> = {
  draft: 'Draft',
  active: 'Active',
  archived: 'Archived',
};

export interface WorkPackageInstance {
  id: string;
  projectId: string;
  workPackageId: string;
  controlNodeId?: string | null;
  instanceCode: string;
  name: string;
  plannedStart?: string | null;
  plannedFinish?: string | null;
  lifecycleStatus: PcsLifecycleStatus | string;
  readinessState: string;
  workPackage?: WorkPackageLibrary;
  _count?: { workItems: number };
}

export interface WorkItem {
  id: string;
  workPackageInstanceId: string;
  code: string;
  name: string;
  itemType: string;
  percentComplete?: number | null;
  lifecycleStatus: string;
}

export const PCS_FEATURE_KEY = 'project_control';
