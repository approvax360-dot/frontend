import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import api from '../../services/api';

interface RoleStat {
  role: string;
  count: number;
}

const RoleManager = () => {
  const [roles, setRoles] = useState<string[]>([]);
  const [roleStats, setRoleStats] = useState<RoleStat[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [editingRole, setEditingRole] = useState<string | null>(null);
  const [formData, setFormData] = useState({ name: '' });

  useEffect(() => {
    fetchRoles();
    fetchRoleStats();
  }, []);

  const fetchRoles = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await api.get('/roles');
      setRoles(response.data);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load roles');
    } finally {
      setLoading(false);
    }
  };

  const fetchRoleStats = async () => {
    try {
      const response = await api.get('/roles/stats');
      setRoleStats(response.data);
    } catch (err: any) {
      console.error('Failed to load role stats:', err);
    }
  };

  const handleCreate = () => {
    setModalMode('create');
    setEditingRole(null);
    setFormData({ name: '' });
    setShowModal(true);
    setError(null);
  };

  const handleEdit = (role: string) => {
    if (role === 'admin') {
      alert('Cannot edit the admin role');
      return;
    }
    setModalMode('edit');
    setEditingRole(role);
    setFormData({ name: role });
    setShowModal(true);
    setError(null);
  };

  const handleDelete = async (role: string) => {
    if (role === 'admin') {
      alert('Cannot delete the admin role');
      return;
    }

    const count = getRoleCount(role);
    if (count > 0) {
      if (
        !window.confirm(
          `This role is assigned to ${count} user(s). Deleting will require reassigning these users. Are you sure you want to continue?`
        )
      ) {
        return;
      }
    } else {
      if (!window.confirm(`Are you sure you want to delete the role "${role}"?`)) {
        return;
      }
    }

    try {
      setError(null);
      await api.delete(`/roles/${role}`);
      await fetchRoles();
      await fetchRoleStats();
    } catch (err: any) {
      const errorMessage = err.response?.data?.error || 'Failed to delete role';
      setError(errorMessage);
      alert(errorMessage);
      console.error('Error deleting role:', err);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setError(null);
      if (modalMode === 'create') {
        await api.post('/roles', { name: formData.name });
        alert('Role created successfully!');
      } else if (editingRole) {
        await api.put(`/roles/${editingRole}`, { newRole: formData.name });
        alert('Role updated successfully! All users with the old role have been updated.');
      }
      setShowModal(false);
      setEditingRole(null);
      setFormData({ name: '' });
      await fetchRoles();
      await fetchRoleStats();
    } catch (err: any) {
      const errorMessage = err.response?.data?.error || 'Failed to save role';
      setError(errorMessage);
      alert(errorMessage);
      console.error('Error saving role:', err);
    }
  };

  const getRoleCount = (role: string) => {
    const stat = roleStats.find((s) => s.role === role);
    return stat?.count || 0;
  };

  const getRoleColor = (role: string) => {
    const colors: Record<string, string> = {
      admin: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
      creator: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
      hod: 'bg-indigo-500/20 text-indigo-400 border-indigo-500/30',
      cfo: 'bg-green-500/20 text-green-400 border-green-500/30',
      assignee: 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30',
      reception: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
      accounts: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
      director: 'bg-rose-500/20 text-rose-400 border-rose-500/30',
    };
    return colors[role] || 'bg-slate-500/20 text-slate-400 border-slate-500/30';
  };

  return (
    <>
      <div className="px-6 py-4 flex justify-between items-center">
        <p className="text-sm text-slate-400">
          Manage system roles and their usage across the system
        </p>
        <button
          onClick={handleCreate}
          className="bg-cyan-500 hover:bg-cyan-600 text-white px-4 py-2 rounded-md font-medium transition text-sm"
        >
          + Add Role
        </button>
      </div>

      <div className="p-6">
        {loading ? (
          <div className="text-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-cyan-400 mx-auto"></div>
          </div>
        ) : error ? (
          <div className="text-rose-400 text-center py-4">{error}</div>
        ) : (
          <div className="space-y-3">
            {roles.map((role) => {
              const count = getRoleCount(role);
              return (
                <div
                  key={role}
                  className="flex items-center justify-between p-4 rounded-md bg-slate-700/30 border border-slate-600"
                >
                  <div className="flex items-center gap-3 flex-1">
                    <span
                      className={`px-3 py-1 rounded-full text-sm font-medium border ${getRoleColor(
                        role
                      )}`}
                    >
                      {role.toUpperCase()}
                    </span>
                    <span className="text-slate-300 text-sm">
                      {count} {count === 1 ? 'user' : 'users'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {role !== 'admin' && (
                      <>
                        <button
                          onClick={() => handleEdit(role)}
                          className="text-cyan-400 hover:text-cyan-300 px-2 py-1 text-sm"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDelete(role)}
                          className="text-rose-400 hover:text-rose-300 px-2 py-1 text-sm"
                          disabled={count > 0}
                          title={count > 0 ? 'Cannot delete role with assigned users' : 'Delete role'}
                        >
                          Delete
                        </button>
                      </>
                    )}
                    {role === 'admin' && (
                      <span className="text-xs text-slate-500">Protected</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {error && (
          <div className="mt-4 p-3 bg-rose-500/20 border border-rose-500/30 rounded-md">
            <p className="text-sm text-rose-400">{error}</p>
          </div>
        )}
      </div>

      {showModal && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 p-4">
          <div className="bg-slate-800 rounded-lg shadow-xl w-full max-w-md">
            <div className="px-6 py-4 border-b border-slate-700">
              <h3 className="text-lg font-semibold text-slate-100">
                {modalMode === 'create' ? 'Create Role' : 'Edit Role'}
              </h3>
            </div>
            <form onSubmit={handleSubmit} className="p-6">
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    Role Name *
                  </label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ name: e.target.value.toLowerCase().trim() })}
                    required
                    pattern="[a-z0-9_-]+"
                    placeholder="e.g., manager, team_lead, hr-manager"
                    className="w-full rounded-md border border-slate-600 bg-slate-700 px-3 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                  <p className="mt-1 text-xs text-slate-400">
                    Use lowercase letters, numbers, underscores, and hyphens only
                  </p>
                </div>
                {modalMode === 'edit' && (
                  <div className="p-3 bg-amber-500/20 border border-amber-500/30 rounded-md">
                    <p className="text-xs text-amber-400">
                      <strong>Warning:</strong> Editing this role will update all users currently assigned to "{editingRole}" to the new role name.
                    </p>
                  </div>
                )}
              </div>
              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false);
                    setEditingRole(null);
                    setFormData({ name: '' });
                    setError(null);
                  }}
                  className="flex-1 rounded-md border border-slate-600 px-4 py-2 text-slate-300 hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 rounded-md bg-cyan-500 px-4 py-2 text-white hover:bg-cyan-600"
                >
                  {modalMode === 'create' ? 'Create' : 'Update'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </>
  );
};

export default RoleManager;

