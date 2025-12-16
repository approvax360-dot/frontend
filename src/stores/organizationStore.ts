import { create } from 'zustand';
import api from '../services/api';
import type { Organization, OrganizationFeature, OrganizationUsage } from '../types/organization';

interface OrganizationState {
  currentOrganization: Organization | null;
  features: OrganizationFeature[];
  usage: OrganizationUsage | null;
  loading: boolean;
  error: string | null;
  fetchOrganization: () => Promise<void>;
  fetchFeatures: () => Promise<void>;
  fetchUsage: () => Promise<void>;
  isFeatureEnabled: (featureKey: string) => boolean;
  refresh: () => Promise<void>;
}

export const useOrganizationStore = create<OrganizationState>((set, get) => ({
  currentOrganization: null,
  features: [],
  usage: null,
  loading: false,
  error: null,

  fetchOrganization: async () => {
    set({ loading: true, error: null });
    try {
      const response = await api.get('/organizations/current');
      set({
        currentOrganization: response.data.organization,
        usage: response.data.usage,
        loading: false,
      });
    } catch (error: any) {
      set({
        error: error.response?.data?.error || 'Failed to fetch organization',
        loading: false,
      });
    }
  },

  fetchFeatures: async () => {
    try {
      const response = await api.get('/organizations/features');
      set({ features: response.data.features });
    } catch (error: any) {
      set({ error: error.response?.data?.error || 'Failed to fetch features' });
    }
  },

  fetchUsage: async () => {
    try {
      const response = await api.get('/organizations/current');
      set({ usage: response.data.usage });
    } catch (error: any) {
      set({ error: error.response?.data?.error || 'Failed to fetch usage' });
    }
  },

  isFeatureEnabled: (featureKey: string) => {
    const { features } = get();
    const feature = features.find((f) => f.featureKey === featureKey);
    return feature?.enabled ?? true; // Default to enabled if not found
  },

  refresh: async () => {
    const { fetchOrganization, fetchFeatures } = get();
    await Promise.all([fetchOrganization(), fetchFeatures()]);
  },
}));

