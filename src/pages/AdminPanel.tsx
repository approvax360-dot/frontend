import { useMemo, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import api from '../services/api';
import StatCard from '../components/admin/StatCard';
import UserTable from '../components/admin/UserTable';
import UserFormModal from '../components/admin/UserFormModal';
import StatusManager from '../components/admin/StatusManager';
import FlagManager from '../components/admin/FlagManager';
import DepartmentManager from '../components/admin/DepartmentManager';
import RoleManager from '../components/admin/RoleManager';
import RecurringTasksManager from '../components/admin/RecurringTasksManager';
import BroadcastManager from '../components/admin/BroadcastManager';
import {
  AdminUser,
  AdminUserPayload,
  createEmptyUserPayload,
  useAdminUsers,
} from '../hooks/useAdminUsers';

const AdminPanel = () => {
  const { user: currentUser } = useAuth();
  const { users, loading, error, createUser, updateUser, deleteUser } = useAdminUsers();
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
  const [formData, setFormData] = useState<AdminUserPayload>(createEmptyUserPayload());
  const [expandedSections, setExpandedSections] = useState<Set<string>>(
    new Set(['users', 'departments', 'roles', 'status', 'flags', 'recurringTasks', 'broadcasts'])
  );
  const [allowBackDatedEntries, setAllowBackDatedEntries] = useState(false);
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [settingsSaving, setSettingsSaving] = useState(false);

  const toggleSection = (sectionId: string) => {
    setExpandedSections(prev => {
      const newSet = new Set(prev);
      if (newSet.has(sectionId)) {
        newSet.delete(sectionId);
      } else {
        newSet.add(sectionId);
      }
      return newSet;
    });
  };

  const resetForm = () => {
    setFormData(createEmptyUserPayload());
    setSelectedUser(null);
  };

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value, type } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? (e.target as HTMLInputElement).checked : value,
    }));
  };

  const openCreateModal = () => {
    resetForm();
    setModalMode('create');
    setModalOpen(true);
  };

  const openEditModal = (user: AdminUser) => {
    setSelectedUser(user);
    setFormData({
      name: user.name,
      email: user.email,
      password: '',
      role: user.role,
      additionalRoles: user.additionalRoles || [],
      departmentId: user.departmentId || '',
      active: user.active,
    });
    setModalMode('edit');
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    resetForm();
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    try {
      if (modalMode === 'create') {
        await createUser(formData);
        alert('User created successfully!');
      } else if (selectedUser) {
        await updateUser(selectedUser.id, formData);
        alert('User updated successfully!');
      }
      closeModal();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to save user');
    }
  };

  const handleDeleteUser = async (userId: string) => {
    if (!window.confirm('Are you sure you want to delete this user?')) return;
    try {
      await deleteUser(userId);
      alert('User deleted successfully!');
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to delete user');
    }
  };

  // Fetch organization settings on mount
  useEffect(() => {
    const fetchSettings = async () => {
      try {
        setSettingsLoading(true);
        const response = await api.get('/organizations/current');
        if (response.data?.organization?.settings) {
          try {
            const settings = JSON.parse(response.data.organization.settings);
            setAllowBackDatedEntries(settings.allowBackDatedEntries === true);
          } catch {
            // Invalid JSON, use default
          }
        }
      } catch (error) {
        console.error('Failed to fetch organization settings:', error);
      } finally {
        setSettingsLoading(false);
      }
    };
    fetchSettings();
  }, []);

  const handleToggleBackDatedEntries = async (checked: boolean) => {
    try {
      setSettingsSaving(true);
      const currentSettings = { allowBackDatedEntries: checked };
      await api.put('/organizations/settings', { settings: currentSettings });
      setAllowBackDatedEntries(checked);
      alert('Settings saved successfully!');
    } catch (error: any) {
      console.error('Failed to update settings:', error);
      alert(error.response?.data?.error || 'Failed to save settings');
    } finally {
      setSettingsSaving(false);
    }
  };

  const stats = useMemo(
    () => [
      { title: 'Total Users', value: users.length },
      { title: 'Active Users', value: users.filter((u) => u.active).length, color: 'text-emerald-400' },
      { title: 'Inactive Users', value: users.filter((u) => !u.active).length, color: 'text-rose-400' },
    ],
    [users]
  );

  if (currentUser?.role !== 'admin') {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="bg-white p-8 rounded-lg shadow-md">
          <h2 className="text-2xl font-bold text-red-600">Access Denied</h2>
          <p className="mt-2">You don't have permission to access this page.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-100">Admin Panel</h1>
          <p className="mt-2 text-slate-400">Manage users and system settings</p>
          
          {/* Approval Templates & Holiday Calendar Buttons */}
          <div className="mt-4 flex gap-3 flex-wrap">
            <Link
              to="/admin/templates"
              className="inline-flex items-center gap-2 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm font-medium text-cyan-400 transition-all hover:border-cyan-500/50 hover:bg-cyan-500/20"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Approval Templates
            </Link>
            <Link
              to="/admin/holiday-calendar"
              className="inline-flex items-center gap-2 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm font-medium text-cyan-400 transition-all hover:border-cyan-500/50 hover:bg-cyan-500/20"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              Holiday Calendar
            </Link>
            <Link
              to="/admin/cheque-workflows"
              className="inline-flex items-center gap-2 rounded-lg border border-violet-500/30 bg-violet-500/10 px-4 py-2 text-sm font-medium text-violet-400 transition-all hover:border-violet-500/50 hover:bg-violet-500/20"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Cheque Workflows
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          {stats.map((card) => (
            <StatCard key={card.title} title={card.title} value={card.value} colorClass={card.color} />
          ))}
        </div>

        {/* User Management - Collapsible */}
        <div className="bg-slate-800/60 rounded-lg shadow-lg border border-slate-700 backdrop-blur-sm mb-6">
          <div className="px-6 py-4 border-b border-slate-700 flex justify-between items-center">
            <button
              onClick={() => toggleSection('users')}
              className="flex-1 flex justify-between items-center hover:bg-slate-700/30 transition -mx-6 -my-4 px-6 py-4"
            >
              <h2 className="text-xl font-semibold text-slate-100">User Management</h2>
              <svg
                className={`h-5 w-5 text-slate-400 transition-transform ${
                  expandedSections.has('users') ? 'rotate-90' : ''
                }`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
            {expandedSections.has('users') && (
              <button
                onClick={openCreateModal}
                className="bg-cyan-500 hover:bg-cyan-600 text-white px-4 py-2 rounded-md font-medium transition text-sm ml-4"
              >
                + Add New User
              </button>
            )}
          </div>
          {expandedSections.has('users') && (
            <div className="p-6">
              {loading ? (
                <div className="p-8 text-center">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-cyan-400 mx-auto"></div>
                  <p className="mt-4 text-slate-400">Loading users...</p>
                </div>
              ) : error ? (
                <div className="p-8 text-center text-rose-400">{error}</div>
              ) : (
                <UserTable
                  users={users}
                  onEdit={openEditModal}
                  onDelete={handleDeleteUser}
                  currentUserId={currentUser?.id}
                />
              )}
            </div>
          )}
        </div>

        {/* Status Manager & Flag Manager - Collapsible */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 mb-6">
          <div className="bg-slate-800/60 rounded-lg shadow-lg border border-slate-700 backdrop-blur-sm">
            <button
              onClick={() => toggleSection('status')}
              className="w-full px-6 py-4 border-b border-slate-700 flex justify-between items-center hover:bg-slate-700/30 transition"
            >
              <h2 className="text-xl font-semibold text-slate-100">Status Manager</h2>
              <svg
                className={`h-5 w-5 text-slate-400 transition-transform ${
                  expandedSections.has('status') ? 'rotate-90' : ''
                }`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
            {expandedSections.has('status') && (
              <div>
                <StatusManager />
              </div>
            )}
          </div>

          <div className="bg-slate-800/60 rounded-lg shadow-lg border border-slate-700 backdrop-blur-sm">
            <button
              onClick={() => toggleSection('flags')}
              className="w-full px-6 py-4 border-b border-slate-700 flex justify-between items-center hover:bg-slate-700/30 transition"
            >
              <h2 className="text-xl font-semibold text-slate-100">Flag Manager</h2>
              <svg
                className={`h-5 w-5 text-slate-400 transition-transform ${
                  expandedSections.has('flags') ? 'rotate-90' : ''
                }`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
            {expandedSections.has('flags') && (
              <div>
                <FlagManager />
              </div>
            )}
          </div>
        </div>

        {/* Department Manager & Role Manager - Collapsible */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 mb-6">
          <div className="bg-slate-800/60 rounded-lg shadow-lg border border-slate-700 backdrop-blur-sm">
            <button
              onClick={() => toggleSection('departments')}
              className="w-full px-6 py-4 border-b border-slate-700 flex justify-between items-center hover:bg-slate-700/30 transition"
            >
              <h2 className="text-xl font-semibold text-slate-100">Department Management</h2>
              <svg
                className={`h-5 w-5 text-slate-400 transition-transform ${
                  expandedSections.has('departments') ? 'rotate-90' : ''
                }`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
            {expandedSections.has('departments') && (
              <div>
                <DepartmentManager />
              </div>
            )}
          </div>

          <div className="bg-slate-800/60 rounded-lg shadow-lg border border-slate-700 backdrop-blur-sm">
            <button
              onClick={() => toggleSection('roles')}
              className="w-full px-6 py-4 border-b border-slate-700 flex justify-between items-center hover:bg-slate-700/30 transition"
            >
              <h2 className="text-xl font-semibold text-slate-100">Role Management</h2>
              <svg
                className={`h-5 w-5 text-slate-400 transition-transform ${
                  expandedSections.has('roles') ? 'rotate-90' : ''
                }`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
            {expandedSections.has('roles') && (
              <div>
                <RoleManager />
              </div>
            )}
          </div>
        </div>

        {/* Recurring Tasks Management - Collapsible */}
        <div className="bg-slate-800/60 rounded-lg shadow-lg border border-slate-700 backdrop-blur-sm mb-6">
          <button
            onClick={() => toggleSection('recurringTasks')}
            className="w-full px-6 py-4 border-b border-slate-700 flex justify-between items-center hover:bg-slate-700/30 transition"
          >
            <h2 className="text-xl font-semibold text-slate-100">Recurring Tasks Management</h2>
            <svg
              className={`h-5 w-5 text-slate-400 transition-transform ${
                expandedSections.has('recurringTasks') ? 'rotate-90' : ''
              }`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
          {expandedSections.has('recurringTasks') && (
            <div className="p-6">
              <RecurringTasksManager />
            </div>
          )}
        </div>

        {/* Task Settings - Collapsible */}
        <div className="bg-slate-800/60 rounded-lg shadow-lg border border-slate-700 backdrop-blur-sm">
          <button
            onClick={() => toggleSection('taskSettings')}
            className="w-full px-6 py-4 border-b border-slate-700 flex justify-between items-center hover:bg-slate-700/30 transition"
          >
            <h2 className="text-xl font-semibold text-slate-100">Task Settings</h2>
            <svg
              className={`h-5 w-5 text-slate-400 transition-transform ${
                expandedSections.has('taskSettings') ? 'rotate-90' : ''
              }`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
          {expandedSections.has('taskSettings') && (
            <div className="p-6">
              {settingsLoading ? (
                <div className="text-center py-4">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-cyan-400 mx-auto"></div>
                  <p className="mt-2 text-sm text-slate-400">Loading settings...</p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-4 rounded-lg bg-slate-700/30 border border-slate-600">
                    <div className="flex-1">
                      <label htmlFor="backDatedEntries" className="block text-sm font-medium text-slate-200 cursor-pointer">
                        Allow Back-Dated Task Creation
                      </label>
                      <p className="mt-1 text-xs text-slate-400">
                        When enabled, users can create tasks with start dates or due dates in the past. When disabled, only future dates are allowed.
                      </p>
                    </div>
                    <div className="ml-4">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          id="backDatedEntries"
                          checked={allowBackDatedEntries}
                          onChange={(e) => handleToggleBackDatedEntries(e.target.checked)}
                          disabled={settingsSaving}
                          className="sr-only peer"
                        />
                        <div className="w-11 h-6 bg-slate-600 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-cyan-800 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-cyan-500"></div>
                      </label>
                    </div>
                  </div>
                  {settingsSaving && (
                    <div className="text-center py-2">
                      <span className="text-xs text-cyan-400">Saving...</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Broadcast Manager - Collapsible */}
        <div className="bg-slate-800/60 rounded-lg shadow-lg border border-slate-700 backdrop-blur-sm mb-6">
          <button
            onClick={() => toggleSection('broadcasts')}
            className="w-full px-6 py-4 border-b border-slate-700 flex justify-between items-center hover:bg-slate-700/30 transition"
          >
            <h2 className="text-xl font-semibold text-slate-100">Broadcast Messages</h2>
            <svg
              className={`h-5 w-5 text-slate-400 transition-transform ${
                expandedSections.has('broadcasts') ? 'rotate-90' : ''
              }`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
          {expandedSections.has('broadcasts') && (
            <div>
              <BroadcastManager />
            </div>
          )}
        </div>
      </div>

      <UserFormModal
        isOpen={modalOpen}
        onClose={closeModal}
        onSubmit={handleSubmit}
        formData={formData}
        onInputChange={handleInputChange}
        isEditMode={modalMode === 'edit'}
      />
    </div>
  );
};

export default AdminPanel;


