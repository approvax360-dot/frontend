export interface Organization {
  id: string;
  name: string;
  slug: string;
  domain?: string;
  logo?: string;
  plan: string;
  status: 'active' | 'suspended' | 'cancelled' | 'trial';
  trialEndsAt?: string;
  maxUsers: number;
  maxProjects: number;
  maxStorageGB: number;
  features?: string;
  settings?: string;
  billingEmail?: string;
  defaultApprovalType?: string;
  createdAt: string;
  updatedAt: string;
  _count?: {
    users: number;
    projects: number;
    departments?: number;
  };
}

export interface Subscription {
  id: string;
  organizationId: string;
  plan: string;
  status: 'active' | 'cancelled' | 'past_due' | 'trialing';
  currentPeriodStart: string;
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
  cancelledAt?: string;
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface OrganizationFeature {
  id: string;
  organizationId: string;
  featureKey: string;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface OrganizationUsage {
  users: {
    current: number;
    limit: number | null;
    percentage: number;
  };
  projects: {
    current: number;
    limit: number | null;
    percentage: number;
  };
  plan: string;
  status: string;
}

export type FeatureKey = 
  | 'tasks'
  | 'documents'
  | 'my_tasks'
  | 'approval_bucket'
  | 'waiting_on'
  | 'resubmission';

export interface SubscriptionPlan {
  id: string;
  name: string;
  price: number;
  maxUsers: number;
  maxProjects: number;
  maxStorageGB: number;
  features: string[];
}

