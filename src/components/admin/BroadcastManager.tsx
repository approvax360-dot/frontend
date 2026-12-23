import { useState, useEffect, useCallback } from 'react';
import api from '../../services/api';
import { confirmDelete } from '../Common/confirmDelete';

interface Broadcast {
  id: string;
  message: string;
  type: 'info' | 'warning' | 'error' | 'success';
  targetAudience: 'all' | 'role' | 'department' | 'user';
  targetRoles: string[];
  targetDepartments: string[];
  targetUserIds: string[];
  startDate: string;
  endDate: string | null;
  isActive: boolean;
  createdAt: string;
  creator: {
    id: string;
    name: string;
    email: string;
  };
}

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
}

interface Department {
  id: string;
  name: string;
}

const BroadcastManager = () => {
  const [broadcasts, setBroadcasts] = useState<Broadcast[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBroadcast, setEditingBroadcast] = useState<Broadcast | null>(null);
  const [formData, setFormData] = useState({
    message: '',
    type: 'info' as 'info' | 'warning' | 'error' | 'success',
    targetAudience: 'all' as 'all' | 'role' | 'department' | 'user',
    targetRoles: [] as string[],
    targetDepartments: [] as string[],
    targetUserIds: [] as string[],
    startDate: new Date().toISOString().split('T')[0],
    endDate: '',
    isActive: true,
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const availableRoles = ['admin', 'creator', 'hod', 'cfo', 'assignee', 'reception', 'accounts', 'director'];

  const fetchBroadcasts = useCallback(async () => {
    try {
      setLoading(true);
      const response = await api.get('/broadcasts');
      setBroadcasts(response.data || []);
      setError('');
    } catch (err: any) {
      console.error('Failed to fetch broadcasts:', err);
      setError('Failed to load broadcasts.');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchUsersAndDepartments = useCallback(async () => {
    try {
      const [usersRes, deptsRes] = await Promise.all([
        api.get('/users'),
        api.get('/departments'),
      ]);
      setUsers(usersRes.data || []);
      setDepartments(deptsRes.data || []);
    } catch (err) {
      console.error('Failed to fetch users/departments:', err);
    }
  }, []);

  useEffect(() => {
    fetchBroadcasts();
    fetchUsersAndDepartments();
  }, [fetchBroadcasts, fetchUsersAndDepartments]);

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

    if (!formData.message.trim()) {
      errors.message = 'Message is required';
    }

    if (!formData.startDate) {
      errors.startDate = 'Start date is required';
    }

    if (formData.endDate && formData.endDate < formData.startDate) {
      errors.endDate = 'End date must be after start date';
    }

    if (formData.targetAudience === 'role' && formData.targetRoles.length === 0) {
      errors.targetRoles = 'At least one role must be selected';
    }

    if (formData.targetAudience === 'department' && formData.targetDepartments.length === 0) {
      errors.targetDepartments = 'At least one department must be selected';
    }

    if (formData.targetAudience === 'user' && formData.targetUserIds.length === 0) {
      errors.targetUserIds = 'At least one user must be selected';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const openModal = (broadcast: Broadcast | null = null) => {
    if (broadcast) {
      setEditingBroadcast(broadcast);
      setFormData({
        message: broadcast.message,
        type: broadcast.type,
        targetAudience: broadcast.targetAudience,
        targetRoles: broadcast.targetRoles || [],
        targetDepartments: broadcast.targetDepartments || [],
        targetUserIds: broadcast.targetUserIds || [],
        startDate: broadcast.startDate.split('T')[0],
        endDate: broadcast.endDate ? broadcast.endDate.split('T')[0] : '',
        isActive: broadcast.isActive,
      });
    } else {
      setEditingBroadcast(null);
      setFormData({
        message: '',
        type: 'info',
        targetAudience: 'all',
        targetRoles: [],
        targetDepartments: [],
        targetUserIds: [],
        startDate: new Date().toISOString().split('T')[0],
        endDate: '',
        isActive: true,
      });
    }
    setFormErrors({});
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingBroadcast(null);
    setFormErrors({});
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    const checked = (e.target as HTMLInputElement).checked;

    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));

    // Clear error for this field
    if (formErrors[name]) {
      setFormErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }
  };

  const handleMultiSelect = (field: 'targetRoles' | 'targetDepartments' | 'targetUserIds', value: string) => {
    setFormData((prev) => {
      const current = prev[field];
      const newValue = current.includes(value)
        ? current.filter((v) => v !== value)
        : [...current, value];
      return { ...prev, [field]: newValue };
    });

    // Clear error for this field
    if (formErrors[field]) {
      setFormErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[field];
        return newErrors;
      });
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    try {
      setSaving(true);
      const payload = {
        ...formData,
        endDate: formData.endDate || null,
      };

      if (editingBroadcast) {
        await api.put(`/broadcasts/${editingBroadcast.id}`, payload);
      } else {
        await api.post('/broadcasts', payload);
      }

      await fetchBroadcasts();
      closeModal();
    } catch (err: any) {
      console.error('Failed to save broadcast:', err);
      alert(err.response?.data?.error || 'Could not save broadcast.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!(await confirmDelete({ title: 'Delete broadcast message' }))) return;

    try {
      await api.delete(`/broadcasts/${id}`);
      await fetchBroadcasts();
    } catch (err: any) {
      console.error('Failed to delete broadcast:', err);
      alert(err.response?.data?.error || 'Could not delete broadcast.');
    }
  };

  const toggleActive = async (broadcast: Broadcast) => {
    try {
      await api.put(`/broadcasts/${broadcast.id}`, {
        ...broadcast,
        isActive: !broadcast.isActive,
      });
      await fetchBroadcasts();
    } catch (err: any) {
      console.error('Failed to toggle broadcast:', err);
      alert(err.response?.data?.error || 'Could not update broadcast.');
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'info':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-200';
      case 'warning':
        return 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-200';
      case 'error':
        return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-200';
      case 'success':
        return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-200';
      default:
        return 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200';
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  if (loading) {
    return (
      <div className="px-6 py-4">
        <div className="text-slate-400">Loading broadcasts...</div>
      </div>
    );
  }

  return (
    <>
      <div className="px-6 py-4 flex justify-between items-center">
        <div>
          <h3 className="text-lg font-semibold text-slate-100">Broadcast Messages</h3>
          <p className="text-sm text-slate-400">Create and manage system-wide announcements.</p>
        </div>
        <button
          onClick={() => openModal(null)}
          className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-cyan-700"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          New Broadcast
        </button>
      </div>

      {error && (
        <div className="mx-6 mb-4 rounded-lg bg-red-900/20 border border-red-800 px-4 py-3 text-sm text-red-200">
          {error}
        </div>
      )}

      <div className="px-6 pb-4">
        {broadcasts.length === 0 ? (
          <div className="rounded-lg border border-slate-700 bg-slate-800/50 p-8 text-center">
            <p className="text-slate-400">No broadcast messages yet.</p>
            <button
              onClick={() => openModal(null)}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-cyan-700"
            >
              Create First Broadcast
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {broadcasts.map((broadcast) => (
              <div
                key={broadcast.id}
                className="rounded-lg border border-slate-700 bg-slate-800/50 p-4"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-2">
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${getTypeColor(broadcast.type)}`}>
                        {broadcast.type}
                      </span>
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        broadcast.isActive
                          ? 'bg-green-900/30 text-green-200'
                          : 'bg-slate-700 text-slate-400'
                      }`}>
                        {broadcast.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    <p className="text-slate-100 mb-2">{broadcast.message}</p>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
                      <span>Target: {broadcast.targetAudience}</span>
                      <span>Start: {formatDate(broadcast.startDate)}</span>
                      {broadcast.endDate && <span>End: {formatDate(broadcast.endDate)}</span>}
                      <span>By: {broadcast.creator.name}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => toggleActive(broadcast)}
                      className={`rounded px-3 py-1.5 text-xs font-medium transition ${
                        broadcast.isActive
                          ? 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                          : 'bg-green-900/30 text-green-200 hover:bg-green-900/40'
                      }`}
                      title={broadcast.isActive ? 'Deactivate' : 'Activate'}
                    >
                      {broadcast.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                    <button
                      onClick={() => openModal(broadcast)}
                      className="rounded px-3 py-1.5 text-xs font-medium text-cyan-400 hover:bg-cyan-900/20 transition"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDelete(broadcast.id)}
                      className="rounded px-3 py-1.5 text-xs font-medium text-red-400 hover:bg-red-900/20 transition"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-lg border border-slate-700 bg-slate-800 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 border-b border-slate-700 bg-slate-800 px-6 py-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-100">
                {editingBroadcast ? 'Edit Broadcast' : 'New Broadcast'}
              </h3>
              <button
                onClick={closeModal}
                className="text-slate-400 hover:text-slate-200"
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-6">
              {/* Message */}
              <div>
                <label className="block text-sm font-medium text-slate-200 mb-2">
                  Message <span className="text-red-400">*</span>
                </label>
                <textarea
                  name="message"
                  value={formData.message}
                  onChange={handleInputChange}
                  rows={4}
                  className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
                  placeholder="Enter broadcast message..."
                />
                {formErrors.message && (
                  <p className="mt-1 text-xs text-red-400">{formErrors.message}</p>
                )}
              </div>

              {/* Type */}
              <div>
                <label className="block text-sm font-medium text-slate-200 mb-2">
                  Type <span className="text-red-400">*</span>
                </label>
                <select
                  name="type"
                  value={formData.type}
                  onChange={handleInputChange}
                  className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
                >
                  <option value="info">Info</option>
                  <option value="warning">Warning</option>
                  <option value="error">Error</option>
                  <option value="success">Success</option>
                </select>
              </div>

              {/* Target Audience */}
              <div>
                <label className="block text-sm font-medium text-slate-200 mb-2">
                  Target Audience <span className="text-red-400">*</span>
                </label>
                <select
                  name="targetAudience"
                  value={formData.targetAudience}
                  onChange={handleInputChange}
                  className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
                >
                  <option value="all">All Users</option>
                  <option value="role">Specific Roles</option>
                  <option value="department">Specific Departments</option>
                  <option value="user">Specific Users</option>
                </select>
              </div>

              {/* Target Roles */}
              {formData.targetAudience === 'role' && (
                <div>
                  <label className="block text-sm font-medium text-slate-200 mb-2">
                    Select Roles <span className="text-red-400">*</span>
                  </label>
                  <div className="space-y-2 max-h-40 overflow-y-auto rounded-lg border border-slate-600 bg-slate-900 p-3">
                    {availableRoles.map((role) => (
                      <label key={role} className="flex items-center gap-2 text-slate-200 cursor-pointer hover:bg-slate-800 p-2 rounded">
                        <input
                          type="checkbox"
                          checked={formData.targetRoles.includes(role)}
                          onChange={() => handleMultiSelect('targetRoles', role)}
                          className="rounded border-slate-600 bg-slate-800 text-cyan-600 focus:ring-cyan-500"
                        />
                        <span className="capitalize">{role}</span>
                      </label>
                    ))}
                  </div>
                  {formErrors.targetRoles && (
                    <p className="mt-1 text-xs text-red-400">{formErrors.targetRoles}</p>
                  )}
                </div>
              )}

              {/* Target Departments */}
              {formData.targetAudience === 'department' && (
                <div>
                  <label className="block text-sm font-medium text-slate-200 mb-2">
                    Select Departments <span className="text-red-400">*</span>
                  </label>
                  <div className="space-y-2 max-h-40 overflow-y-auto rounded-lg border border-slate-600 bg-slate-900 p-3">
                    {departments.map((dept) => (
                      <label key={dept.id} className="flex items-center gap-2 text-slate-200 cursor-pointer hover:bg-slate-800 p-2 rounded">
                        <input
                          type="checkbox"
                          checked={formData.targetDepartments.includes(dept.id)}
                          onChange={() => handleMultiSelect('targetDepartments', dept.id)}
                          className="rounded border-slate-600 bg-slate-800 text-cyan-600 focus:ring-cyan-500"
                        />
                        <span>{dept.name}</span>
                      </label>
                    ))}
                  </div>
                  {formErrors.targetDepartments && (
                    <p className="mt-1 text-xs text-red-400">{formErrors.targetDepartments}</p>
                  )}
                </div>
              )}

              {/* Target Users */}
              {formData.targetAudience === 'user' && (
                <div>
                  <label className="block text-sm font-medium text-slate-200 mb-2">
                    Select Users <span className="text-red-400">*</span>
                  </label>
                  <div className="space-y-2 max-h-40 overflow-y-auto rounded-lg border border-slate-600 bg-slate-900 p-3">
                    {users.map((user) => (
                      <label key={user.id} className="flex items-center gap-2 text-slate-200 cursor-pointer hover:bg-slate-800 p-2 rounded">
                        <input
                          type="checkbox"
                          checked={formData.targetUserIds.includes(user.id)}
                          onChange={() => handleMultiSelect('targetUserIds', user.id)}
                          className="rounded border-slate-600 bg-slate-800 text-cyan-600 focus:ring-cyan-500"
                        />
                        <span>{user.name} ({user.email})</span>
                      </label>
                    ))}
                  </div>
                  {formErrors.targetUserIds && (
                    <p className="mt-1 text-xs text-red-400">{formErrors.targetUserIds}</p>
                  )}
                </div>
              )}

              {/* Date Range */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-200 mb-2">
                    Start Date <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="date"
                    name="startDate"
                    value={formData.startDate}
                    onChange={handleInputChange}
                    className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
                  />
                  {formErrors.startDate && (
                    <p className="mt-1 text-xs text-red-400">{formErrors.startDate}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-200 mb-2">
                    End Date (Optional)
                  </label>
                  <input
                    type="date"
                    name="endDate"
                    value={formData.endDate}
                    onChange={handleInputChange}
                    min={formData.startDate}
                    className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
                  />
                  {formErrors.endDate && (
                    <p className="mt-1 text-xs text-red-400">{formErrors.endDate}</p>
                  )}
                </div>
              </div>

              {/* Active Toggle */}
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  name="isActive"
                  checked={formData.isActive}
                  onChange={handleInputChange}
                  className="rounded border-slate-600 bg-slate-800 text-cyan-600 focus:ring-cyan-500"
                />
                <label className="text-sm font-medium text-slate-200">
                  Active (broadcast will be visible to users)
                </label>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-700">
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-lg border border-slate-600 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-cyan-600 px-4 py-2 text-sm font-medium text-white hover:bg-cyan-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {saving ? 'Saving...' : editingBroadcast ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

export default BroadcastManager;




