import { useCallback, useEffect, useState } from 'react';
import api from '../services/api';

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: string;
  additionalRoles?: string[];
  departmentId?: string;
  departmentMemberships?: Array<{
    id?: string;
    departmentId: string;
    accessProfileId: string;
    isPrimary: boolean;
    department?: { id: string; name: string };
    accessProfile?: { id: string; name: string };
  }>;
  active: boolean;
  createdAt: string;
}

export interface AdminUserPayload {
  name: string;
  email: string;
  password?: string;
  role: string;
  additionalRoles?: string[];
  departmentId?: string;
  departmentMemberships?: Array<{
    departmentId: string;
    accessProfileId: string;
    isPrimary: boolean;
  }>;
  active: boolean;
}

export const createEmptyUserPayload = (): AdminUserPayload => ({
  name: '',
  email: '',
  password: '',
  role: 'assignee',
  additionalRoles: [],
  departmentId: '',
  departmentMemberships: [],
  active: true,
});

export const useAdminUsers = () => {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true);
      const response = await api.get('/users?includeInactive=true');
      setUsers(response.data);
      setError('');
    } catch (err: any) {
      console.error('Error fetching users:', err);
      setError(err.response?.data?.error || 'Failed to load users');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const createUser = useCallback(
    async (payload: AdminUserPayload) => {
      await api.post('/users', payload);
      await fetchUsers();
    },
    [fetchUsers]
  );

  const updateUser = useCallback(
    async (userId: string, payload: AdminUserPayload) => {
      const updatePayload = { ...payload };
      if (!updatePayload.password?.trim()) {
        delete updatePayload.password;
      }
      await api.put(`/users/${userId}`, updatePayload);
      await fetchUsers();
    },
    [fetchUsers]
  );

  const deleteUser = useCallback(
    async (userId: string) => {
      await api.delete(`/users/${userId}`);
      await fetchUsers();
    },
    [fetchUsers]
  );

  return {
    users,
    loading,
    error,
    createUser,
    updateUser,
    deleteUser,
    refetch: fetchUsers,
  };
};


