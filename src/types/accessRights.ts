export type AccessScope = 'none' | 'own' | 'all';

export interface AccessCapability {
  id?: string;
  resourceType: 'task' | 'subtask' | string;
  action: 'view' | 'create' | 'edit' | 'delete' | string;
  scope: AccessScope;
}

export interface AccessProfile {
  id: string;
  name: string;
  description?: string | null;
  legacyRole?: string | null;
  isSystem: boolean;
  active: boolean;
  capabilities: AccessCapability[];
  _count?: { memberships: number };
}

export interface DepartmentMembership {
  id: string;
  departmentId: string;
  userId: string;
  accessProfileId: string;
  isPrimary: boolean;
  department?: { id: string; name: string };
  user?: { id: string; name: string; email: string; active?: boolean };
  accessProfile?: { id: string; name: string };
  overrides?: AccessCapability[];
}

export interface AuthorizationAuditEvent {
  id: string;
  eventType: string;
  resourceType?: string | null;
  resourceId?: string | null;
  action?: string | null;
  decision?: string | null;
  reason?: string | null;
  metadata?: string | null;
  createdAt: string;
  actor?: { id: string; name: string; email: string } | null;
}
