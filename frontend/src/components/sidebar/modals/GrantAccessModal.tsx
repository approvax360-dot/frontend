import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import api from '../../../services/api';
import { useAuth } from '../../../contexts/AuthContext';
import PermissionLevelSelector, { PermissionRole } from './components/PermissionLevelSelector';
import DepartmentGroup from './components/DepartmentGroup';
import UserCard from './components/UserCard';

interface User {
  id: string;
  name: string;
  email: string;
  role?: string;
  departmentId?: string | null;
}

interface Department {
  id: string;
  name: string;
}

interface GrantAccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  type: 'project' | 'folder';
  itemId: string;
  itemName: string;
}

const GrantAccessModal: React.FC<GrantAccessModalProps> = ({
  isOpen,
  onClose,
  type,
  itemId,
  itemName,
}) => {
  const { user: currentUser } = useAuth();
  const [selectedRole, setSelectedRole] = useState<PermissionRole>('viewer');
  const [selectedUserIds, setSelectedUserIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [users, setUsers] = useState<User[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch users and departments on mount
  useEffect(() => {
    if (isOpen) {
      const fetchData = async () => {
        try {
          setLoading(true);
          setError(null);
          const [usersRes, deptsRes] = await Promise.all([
            api.get('/users'),
            api.get('/departments'),
          ]);
          setUsers(usersRes.data || []);
          setDepartments(deptsRes.data || []);
        } catch (err: any) {
          console.error('Failed to fetch users/departments:', err);
          setError(err.response?.data?.error || 'Failed to load users');
        } finally {
          setLoading(false);
        }
      };
      fetchData();
    } else {
      // Reset state when modal closes
      setSelectedRole('viewer');
      setSelectedUserIds(new Set());
      setSearchQuery('');
      setError(null);
    }
  }, [isOpen]);

  // Filter users: exclude current user and apply search
  const filteredUsers = useMemo(() => {
    let filtered = users.filter((user) => user.id !== currentUser?.id);

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (user) =>
          user.name.toLowerCase().includes(query) ||
          user.email.toLowerCase().includes(query)
      );
    }

    return filtered;
  }, [users, searchQuery, currentUser?.id]);

  // Group users by department
  const usersByDepartment = useMemo(() => {
    const grouped: Record<string, User[]> = {};
    const noDepartment: User[] = [];

    filteredUsers.forEach((user) => {
      if (user.departmentId) {
        if (!grouped[user.departmentId]) {
          grouped[user.departmentId] = [];
        }
        grouped[user.departmentId].push(user);
      } else {
        noDepartment.push(user);
      }
    });

    return { grouped, noDepartment };
  }, [filteredUsers]);

  // Get department name by ID
  const getDepartmentName = (departmentId: string): string => {
    const dept = departments.find((d) => d.id === departmentId);
    return dept?.name || 'Unknown';
  };

  // Handle user selection toggle
  const handleUserToggle = (userId: string) => {
    setSelectedUserIds((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) {
        next.delete(userId);
      } else {
        next.add(userId);
      }
      return next;
    });
  };

  // Handle select all for a department
  const handleSelectAll = (userIds: string[]) => {
    setSelectedUserIds((prev) => {
      const next = new Set(prev);
      userIds.forEach((id) => next.add(id));
      return next;
    });
  };

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (selectedUserIds.size === 0) {
      setError('Please select at least one user');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const endpoint = type === 'project' 
        ? `/projects/${itemId}/permissions`
        : `/task-folders/${itemId}/permissions`;

      await api.post(endpoint, {
        userIds: Array.from(selectedUserIds),
        role: selectedRole,
      });

      // Success - close modal
      onClose();
    } catch (err: any) {
      console.error('Failed to grant access:', err);
      setError(err.response?.data?.error || 'Failed to grant access');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-2xl max-h-[90vh] rounded-lg bg-white shadow-xl dark:bg-slate-800 flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-700">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Grant Access
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Share access to <span className="font-medium">{itemName}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-4">
          <div className="space-y-6">
            {/* Permission Level Selector */}
            <PermissionLevelSelector value={selectedRole} onChange={setSelectedRole} />

            {/* Error Display */}
            {error && (
              <div className="rounded-md bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-900/20 dark:text-rose-400">
                {error}
              </div>
            )}

            {/* Search */}
            <div>
              <label htmlFor="user-search" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Search Users
              </label>
              <input
                id="user-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name or email..."
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
              />
            </div>

            {/* Loading State */}
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-400 border-t-transparent" />
              </div>
            ) : (
              <>
                {/* Users by Department */}
                {departments
                  .filter((dept) => usersByDepartment.grouped[dept.id]?.length > 0)
                  .map((department) => (
                    <DepartmentGroup
                      key={department.id}
                      department={department}
                      users={filteredUsers}
                      selectedUserIds={selectedUserIds}
                      onUserToggle={handleUserToggle}
                      onSelectAll={handleSelectAll}
                    />
                  ))}

                {/* Users without Department */}
                {usersByDepartment.noDepartment.length > 0 && (
                  <div className="rounded-lg border border-slate-200 dark:border-slate-700">
                    <div className="p-3 border-b border-slate-200 dark:border-slate-700">
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        No Department
                      </span>
                      <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">
                        ({usersByDepartment.noDepartment.length} {usersByDepartment.noDepartment.length === 1 ? 'user' : 'users'})
                      </span>
                    </div>
                    <div className="p-3 space-y-2">
                      {usersByDepartment.noDepartment.map((user) => (
                        <UserCard
                          key={user.id}
                          user={user}
                          isSelected={selectedUserIds.has(user.id)}
                          onToggle={() => handleUserToggle(user.id)}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {/* Empty State */}
                {filteredUsers.length === 0 && (
                  <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                    {searchQuery ? 'No users found matching your search' : 'No users available'}
                  </div>
                )}
              </>
            )}
          </div>
        </form>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 px-6 py-4 dark:border-slate-700">
          <div className="text-sm text-slate-600 dark:text-slate-400">
            {selectedUserIds.size > 0 && (
              <span>
                {selectedUserIds.size} {selectedUserIds.size === 1 ? 'user' : 'users'} selected
              </span>
            )}
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              onClick={handleSubmit}
              disabled={selectedUserIds.size === 0 || submitting || loading}
              className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-indigo-500 dark:hover:bg-indigo-600"
            >
              {submitting ? 'Granting Access...' : 'Grant Access'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default GrantAccessModal;

