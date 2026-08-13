import { useCallback, useEffect, useState } from 'react';
import api from '../services/api';
import {
  AccessCapability,
  AccessProfile,
  AuthorizationAuditEvent,
  DepartmentMembership,
} from '../types/accessRights';

export const useAccessRights = () => {
  const [profiles, setProfiles] = useState<AccessProfile[]>([]);
  const [audit, setAudit] = useState<AuthorizationAuditEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchProfiles = useCallback(async () => {
    try {
      setLoading(true);
      const response = await api.get('/access-rights/profiles');
      setProfiles(response.data || []);
      setError('');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load access profiles');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchAudit = useCallback(async () => {
    const response = await api.get('/access-rights/audit?limit=100');
    setAudit(response.data || []);
  }, []);

  useEffect(() => {
    void fetchProfiles();
  }, [fetchProfiles]);

  const saveProfile = useCallback(
    async (profile: { id?: string; name: string; description?: string; capabilities: AccessCapability[] }) => {
      if (profile.id) {
        await api.put(`/access-rights/profiles/${profile.id}`, profile);
      } else {
        await api.post('/access-rights/profiles', profile);
      }
      await fetchProfiles();
    },
    [fetchProfiles],
  );

  const deleteProfile = useCallback(
    async (profileId: string) => {
      await api.delete(`/access-rights/profiles/${profileId}`);
      await fetchProfiles();
    },
    [fetchProfiles],
  );

  const getDepartmentMemberships = useCallback(async (departmentId: string) => {
    const response = await api.get(`/access-rights/departments/${departmentId}/memberships`);
    return (response.data || []) as DepartmentMembership[];
  }, []);

  const assignMemberships = useCallback(
    async (payload: {
      departmentId: string;
      userIds: string[];
      accessProfileId: string;
      isPrimary?: boolean;
    }) => {
      await api.post('/access-rights/memberships', payload);
    },
    [],
  );

  const updateMembership = useCallback(
    async (
      membershipId: string,
      payload: {
        accessProfileId: string;
        isPrimary?: boolean;
        overrides?: AccessCapability[];
      },
    ) => {
      await api.put(`/access-rights/memberships/${membershipId}`, payload);
    },
    [],
  );

  const deleteMembership = useCallback(async (membershipId: string) => {
    await api.delete(`/access-rights/memberships/${membershipId}`);
  }, []);

  return {
    profiles,
    audit,
    loading,
    error,
    fetchProfiles,
    fetchAudit,
    saveProfile,
    deleteProfile,
    getDepartmentMemberships,
    assignMemberships,
    updateMembership,
    deleteMembership,
  };
};
