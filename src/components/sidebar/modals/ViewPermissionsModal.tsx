import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { format } from 'date-fns';
import api from '../../../services/api';
import { useAuth } from '../../../contexts/AuthContext';
import { confirmDelete } from '../../Common/confirmDelete';

interface Permission {
  id: string;
  userId: string;
  role: 'viewer' | 'editor' | 'admin';
  grantedBy: string;
  grantedAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    role?: string;
  };
  grantedByUser?: {
    id: string;
    name: string;
    email: string;
  };
}

interface ViewPermissionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  type: 'project' | 'folder';
  itemId: string;
  itemName?: string;
  creatorId?: string;
}

// Get user initials
const getInitials = (name: string): string => {
  const parts = name.trim().split(' ');
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return name.substring(0, 2).toUpperCase();
};

// Generate avatar color
const getAvatarColor = (name: string): string => {
  const colors = [
    'bg-indigo-500',
    'bg-purple-500',
    'bg-pink-500',
    'bg-rose-500',
    'bg-orange-500',
    'bg-amber-500',
    'bg-lime-500',
    'bg-emerald-500',
    'bg-cyan-500',
    'bg-blue-500',
  ];
  const index = name.charCodeAt(0) % colors.length;
  return colors[index];
};

// Get role badge styling
const getRoleBadgeStyle = (role: string) => {
  switch (role) {
    case 'viewer':
      return 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300';
    case 'editor':
      return 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300';
    case 'admin':
      return 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300';
    default:
      return 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300';
  }
};

const ViewPermissionsModal: React.FC<ViewPermissionsModalProps> = ({
  isOpen,
  onClose,
  type,
  itemId,
  itemName,
  creatorId,
}) => {
  const { user: currentUser } = useAuth();
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  // Fetch permissions on mount
  useEffect(() => {
    if (isOpen) {
      fetchPermissions();
    } else {
      // Reset state when modal closes
      setPermissions([]);
      setError(null);
      setRevokingId(null);
    }
  }, [isOpen, itemId, type]);

  const fetchPermissions = async () => {
    try {
      setLoading(true);
      setError(null);
      const endpoint = type === 'project' 
        ? `/projects/${itemId}/permissions`
        : `/task-folders/${itemId}/permissions`;
      
      const response = await api.get(endpoint);
      setPermissions(response.data || []);
    } catch (err: any) {
      console.error('Failed to fetch permissions:', err);
      setError(err.response?.data?.error || 'Failed to load permissions');
    } finally {
      setLoading(false);
    }
  };

  const handleRevoke = async (permissionId: string, userId: string) => {
    // Don't allow revoking creator's access
    if (creatorId && userId === creatorId) {
      alert('Cannot revoke access from the creator');
      return;
    }

    if (!(await confirmDelete({ title: 'Revoke access', message: 'This user will lose access.', mode: 'hold', actionLabel: 'Revoke' }))) {
      return;
    }

    setRevokingId(permissionId);
    try {
      const endpoint = type === 'project'
        ? `/projects/${itemId}/permissions/${permissionId}`
        : `/task-folders/${itemId}/permissions/${permissionId}`;
      
      await api.delete(endpoint);
      
      // Refresh permissions list
      await fetchPermissions();
    } catch (err: any) {
      console.error('Failed to revoke access:', err);
      alert(err.response?.data?.error || 'Failed to revoke access');
    } finally {
      setRevokingId(null);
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
              View Permissions
            </h2>
            {itemName && (
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Access list for <span className="font-medium">{itemName}</span>
              </p>
            )}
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
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {error && (
            <div className="mb-4 rounded-md bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-900/20 dark:text-rose-400">
              {error}
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-400 border-t-transparent" />
            </div>
          ) : permissions.length === 0 ? (
            <div className="py-8 text-center">
              <svg
                className="mx-auto h-12 w-12 text-slate-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"
                />
              </svg>
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                No permissions granted yet
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {permissions.map((permission) => {
                const isCreator = creatorId && permission.userId === creatorId;
                const avatarColor = getAvatarColor(permission.user.name);
                const initials = getInitials(permission.user.name);

                return (
                  <div
                    key={permission.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 p-4 dark:border-slate-700"
                  >
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <div className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full ${avatarColor} text-sm font-semibold text-white`}>
                        {initials}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                            {permission.user.name}
                          </p>
                          {isCreator && (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
                              Creator
                            </span>
                          )}
                          <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${getRoleBadgeStyle(permission.role)}`}>
                            {permission.role}
                          </span>
                        </div>
                        <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                          {permission.user.email}
                        </p>
                        <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                          {isCreator
                            ? 'Project/Folder creator'
                            : permission.grantedByUser
                            ? `Granted by ${permission.grantedByUser.name} on ${format(new Date(permission.grantedAt), 'MMM d, yyyy')}`
                            : `Granted on ${format(new Date(permission.grantedAt), 'MMM d, yyyy')}`}
                        </p>
                      </div>
                    </div>
                    {!isCreator && (
                      <button
                        type="button"
                        onClick={() => handleRevoke(permission.id, permission.userId)}
                        disabled={revokingId === permission.id}
                        className="ml-4 rounded-md border border-rose-300 px-3 py-1.5 text-sm font-medium text-rose-700 transition-colors hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-rose-700 dark:text-rose-400 dark:hover:bg-rose-900/20"
                      >
                        {revokingId === permission.id ? 'Revoking...' : 'Revoke'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-slate-200 px-6 py-4 dark:border-slate-700">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600"
          >
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default ViewPermissionsModal;

