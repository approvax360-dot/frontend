import { useMemo, useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import api from '../services/api';
import AdminStatCard from '../components/admin/AdminStatCard';
import AdminSection from '../components/admin/AdminSection';
import AdminModuleCard from '../components/admin/AdminModuleCard';
import UserTable from '../components/admin/UserTable';
import UserFormModal from '../components/admin/UserFormModal';
import StatusManager from '../components/admin/StatusManager';
import FlagManager from '../components/admin/FlagManager';
import DepartmentManager from '../components/admin/DepartmentManager';
import RoleManager from '../components/admin/RoleManager';
import RecurringTasksManager from '../components/admin/RecurringTasksManager';
import BroadcastManager from '../components/admin/BroadcastManager';
import MobileAppLogsViewer from '../components/admin/MobileAppLogsViewer';
import AccessRightsManager from '../components/admin/access/AccessRightsManager';
import {
  AdminUser,
  AdminUserPayload,
  createEmptyUserPayload,
  useAdminUsers,
} from '../hooks/useAdminUsers';
import { confirmDelete } from '../components/Common/confirmDelete';

type OrgAdminSettingsState = {
  allowBackDatedEntries: boolean;
  /** Empty string = not set / disabled for idle cap */
  sessionIdleTimeoutMinutes: string;
  sessionAbsoluteMaxMinutes: string;
};

const defaultOrgAdminSettings = (): OrgAdminSettingsState => ({
  allowBackDatedEntries: false,
  sessionIdleTimeoutMinutes: '',
  sessionAbsoluteMaxMinutes: '',
});

const AdminPanel = () => {
  const { user: currentUser } = useAuth();
  const navigate = useNavigate();
  const { users, loading, error, createUser, updateUser, deleteUser } = useAdminUsers();
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
  const [formData, setFormData] = useState<AdminUserPayload>(createEmptyUserPayload());
  const [activeModule, setActiveModule] = useState<string | null>(null);
  const [orgSettings, setOrgSettings] = useState<OrgAdminSettingsState>(defaultOrgAdminSettings);
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [userSearchQuery, setUserSearchQuery] = useState('');

  const openModule = (moduleId: string) => {
    setActiveModule(moduleId);
  };

  const closeModule = () => {
    setActiveModule(null);
    setUserSearchQuery(''); // Reset search when closing module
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
      departmentMemberships: (user.departmentMemberships || []).map((membership) => ({
        departmentId: membership.departmentId,
        accessProfileId: membership.accessProfileId,
        isPrimary: membership.isPrimary,
      })),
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
    if (!(await confirmDelete({ title: 'Delete user', message: 'This user will lose access permanently.' }))) return;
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
            const settings = JSON.parse(response.data.organization.settings) as Record<string, unknown>;
            setOrgSettings({
              allowBackDatedEntries: settings.allowBackDatedEntries === true,
              sessionIdleTimeoutMinutes:
                typeof settings.sessionIdleTimeoutMinutes === 'number'
                  ? String(settings.sessionIdleTimeoutMinutes)
                  : '',
              sessionAbsoluteMaxMinutes:
                typeof settings.sessionAbsoluteMaxMinutes === 'number'
                  ? String(settings.sessionAbsoluteMaxMinutes)
                  : '',
            });
          } catch {
            setOrgSettings(defaultOrgAdminSettings());
          }
        } else {
          setOrgSettings(defaultOrgAdminSettings());
        }
      } catch (error) {
        console.error('Failed to fetch organization settings:', error);
      } finally {
        setSettingsLoading(false);
      }
    };
    fetchSettings();
  }, []);

  const buildOrgSettingsPayload = (base: OrgAdminSettingsState): Record<string, unknown> => {
    const payload: Record<string, unknown> = {
      allowBackDatedEntries: base.allowBackDatedEntries,
    };
    const idleTrim = base.sessionIdleTimeoutMinutes.trim();
    if (idleTrim === '') {
      payload.sessionIdleTimeoutMinutes = null;
    } else {
      const n = parseInt(idleTrim, 10);
      if (!Number.isFinite(n) || n < 1) {
        throw new Error('Idle timeout must be a positive number of minutes, or leave blank to disable.');
      }
      payload.sessionIdleTimeoutMinutes = n;
    }
    const absTrim = base.sessionAbsoluteMaxMinutes.trim();
    if (absTrim === '') {
      payload.sessionAbsoluteMaxMinutes = null;
    } else {
      const n = parseInt(absTrim, 10);
      if (!Number.isFinite(n) || n < 5) {
        throw new Error('Maximum session length must be at least 5 minutes, or leave blank for server default.');
      }
      payload.sessionAbsoluteMaxMinutes = n;
    }
    return payload;
  };

  const persistOrgSettings = async (next: OrgAdminSettingsState) => {
    const payload = buildOrgSettingsPayload(next);
    await api.put('/organizations/settings', { settings: payload });
    setOrgSettings(next);
  };

  const handleToggleBackDatedEntries = async (checked: boolean) => {
    try {
      setSettingsSaving(true);
      const next = { ...orgSettings, allowBackDatedEntries: checked };
      await persistOrgSettings(next);
      alert('Settings saved successfully!');
    } catch (error: any) {
      console.error('Failed to update settings:', error);
      alert(error.response?.data?.error || error.message || 'Failed to save settings');
    } finally {
      setSettingsSaving(false);
    }
  };

  const handleSaveSessionSettings = async () => {
    try {
      setSettingsSaving(true);
      await persistOrgSettings(orgSettings);
      alert('Session settings saved. New logins use the updated limits; existing tokens expire at their original time until users sign in again.');
    } catch (error: any) {
      console.error('Failed to update session settings:', error);
      alert(error.response?.data?.error || error.message || 'Failed to save settings');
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
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-50 dark:from-slate-900 dark:via-slate-900 dark:to-slate-800 flex items-center justify-center">
        <div className="bg-white dark:bg-slate-800 p-8 rounded-xl shadow-lg border border-slate-200 dark:border-slate-700">
          <h2 className="text-2xl font-bold text-red-600 dark:text-red-400">Access Denied</h2>
          <p className="mt-2 text-slate-600 dark:text-slate-400">You don't have permission to access this page.</p>
        </div>
      </div>
    );
  }

  // If a module is active, show the dedicated module view
  if (activeModule) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-50 dark:from-slate-900 dark:via-slate-900 dark:to-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {/* Module Header with Back Button */}
          <div className="mb-6">
            <button
              onClick={closeModule}
              className="flex items-center gap-2 text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 mb-4 transition-colors group"
            >
              <svg className="w-5 h-5 transition-transform group-hover:-translate-x-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              <span className="font-medium">Back to Admin Panel</span>
            </button>
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">
                  {activeModule === 'users' && 'User Management'}
                  {activeModule === 'roles' && 'Role Management'}
                  {activeModule === 'departments' && 'Department Management'}
                  {activeModule === 'status' && 'Status Manager'}
                  {activeModule === 'flags' && 'Flag Manager'}
                  {activeModule === 'taskSettings' && 'Task Settings'}
                  {activeModule === 'recurringTasks' && 'Recurring Tasks Management'}
                  {activeModule === 'broadcasts' && 'Broadcast Messages'}
                  {activeModule === 'mobileAppLogs' && 'Mobile App Logs'}
                  {activeModule === 'accessRights' && 'Access & Rights'}
                </h1>
                <p className="mt-2 text-slate-600 dark:text-slate-400">
                  {activeModule === 'users' && 'Manage users, activation, and credentials'}
                  {activeModule === 'roles' && 'Configure user roles and permissions'}
                  {activeModule === 'departments' && 'Organize users into departments'}
                  {activeModule === 'status' && 'Configure task statuses and workflows'}
                  {activeModule === 'flags' && 'Manage priority flags and task labels'}
                  {activeModule === 'taskSettings' && 'Configure task behavior and rules'}
                  {activeModule === 'recurringTasks' && 'Manage recurring task configurations'}
                  {activeModule === 'broadcasts' && 'Send system-wide announcements to users'}
                  {activeModule === 'mobileAppLogs' && 'User-wise mobile sync & action audit logs (IP, actions, blocked duplicates & conflicts)'}
                  {activeModule === 'accessRights' && 'Manage profiles, department access, overrides, and authorization history'}
                </p>
              </div>
              {activeModule === 'users' && (
                <div className="flex items-center gap-4">
                  {/* Search Bar */}
                  <div className="relative flex-1 max-w-md">
                    <input
                      type="text"
                      placeholder="Search users by name or email..."
                      value={userSearchQuery}
                      onChange={(e) => setUserSearchQuery(e.target.value)}
                      className="w-full px-4 py-2 pl-10 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400"
                    />
                    <svg
                      className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-slate-400"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                  </div>
                  <button
                    onClick={openCreateModal}
                    className="bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 text-white px-4 py-2 rounded-lg font-medium transition text-sm shadow-sm"
                  >
                    + Add New User
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Module Content */}
          <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm p-6">
            {activeModule === 'users' && (
              <>
                {loading ? (
                  <div className="p-8 text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 dark:border-indigo-400 mx-auto"></div>
                    <p className="mt-4 text-slate-600 dark:text-slate-400">Loading users...</p>
                  </div>
                ) : error ? (
                  <div className="p-8 text-center text-red-600 dark:text-red-400">{error}</div>
                ) : (
                  <div className="bg-slate-50 dark:bg-slate-900/50 rounded-lg p-4">
                    <UserTable
                      users={users}
                      onEdit={openEditModal}
                      onDelete={handleDeleteUser}
                      currentUserId={currentUser?.id}
                      searchQuery={userSearchQuery}
                    />
                  </div>
                )}
              </>
            )}

            {activeModule === 'roles' && (
              <div className="bg-slate-50 dark:bg-slate-900/50 rounded-lg p-4">
                <RoleManager />
              </div>
            )}

            {activeModule === 'departments' && (
              <div className="bg-slate-50 dark:bg-slate-900/50 rounded-lg p-4">
                <DepartmentManager />
              </div>
            )}

            {activeModule === 'accessRights' && (
              <AccessRightsManager onOpenUsers={() => openModule('users')} />
            )}

            {activeModule === 'status' && (
              <div className="bg-slate-50 dark:bg-slate-900/50 rounded-lg p-4">
                <StatusManager />
              </div>
            )}

            {activeModule === 'flags' && (
              <div className="bg-slate-50 dark:bg-slate-900/50 rounded-lg p-4">
                <FlagManager />
              </div>
            )}

            {activeModule === 'taskSettings' && (
              <div className="bg-slate-50 dark:bg-slate-900/50 rounded-lg p-4">
                {settingsLoading ? (
                  <div className="text-center py-4">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-indigo-600 dark:border-indigo-400 mx-auto"></div>
                    <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Loading settings...</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between p-4 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                      <div className="flex-1">
                        <label htmlFor="backDatedEntries" className="block text-sm font-medium text-slate-900 dark:text-slate-100 cursor-pointer">
                          Allow Back-Dated Task Creation
                        </label>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                          When enabled, users can create tasks with start dates or due dates in the past. When disabled, only future dates are allowed.
                        </p>
                      </div>
                      <div className="ml-4">
                        <label className="relative inline-flex items-center cursor-pointer">
                          <input
                            type="checkbox"
                            id="backDatedEntries"
                            checked={orgSettings.allowBackDatedEntries}
                            onChange={(e) => handleToggleBackDatedEntries(e.target.checked)}
                            disabled={settingsSaving}
                            className="sr-only peer"
                          />
                          <div className="w-11 h-6 bg-slate-300 dark:bg-slate-600 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600 dark:peer-checked:bg-indigo-500"></div>
                        </label>
                      </div>
                    </div>

                    <div className="p-4 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-4">
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Session & sign-out</h3>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                          Control how long signed-in sessions last. When someone changes their password, other devices are signed out automatically.
                        </p>
                      </div>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label htmlFor="sessionIdle" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                            Idle timeout (minutes)
                          </label>
                          <input
                            id="sessionIdle"
                            type="number"
                            min={1}
                            max={1440}
                            placeholder="e.g. 30 — blank = off"
                            value={orgSettings.sessionIdleTimeoutMinutes}
                            onChange={(e) =>
                              setOrgSettings((s) => ({ ...s, sessionIdleTimeoutMinutes: e.target.value }))
                            }
                            disabled={settingsSaving}
                            className="mt-1 w-full rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                          />
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            Sign out after no API activity for this long. Blank = only JWT expiry applies.
                          </p>
                        </div>
                        <div>
                          <label htmlFor="sessionAbs" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                            Max session length (minutes)
                          </label>
                          <input
                            id="sessionAbs"
                            type="number"
                            min={5}
                            max={43200}
                            placeholder="blank = server default"
                            value={orgSettings.sessionAbsoluteMaxMinutes}
                            onChange={(e) =>
                              setOrgSettings((s) => ({ ...s, sessionAbsoluteMaxMinutes: e.target.value }))
                            }
                            disabled={settingsSaving}
                            className="mt-1 w-full rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                          />
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            JWT lifetime from sign-in. Applies to new logins.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleSaveSessionSettings}
                        disabled={settingsSaving}
                        className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50 dark:bg-indigo-500 dark:hover:bg-indigo-600"
                      >
                        Save session settings
                      </button>
                    </div>
                    {settingsSaving && (
                      <div className="text-center py-2">
                        <span className="text-xs text-indigo-600 dark:text-indigo-400">Saving...</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {activeModule === 'recurringTasks' && (
              <div className="bg-slate-50 dark:bg-slate-900/50 rounded-lg p-4">
                <RecurringTasksManager />
              </div>
            )}

            {activeModule === 'broadcasts' && (
              <div className="bg-slate-50 dark:bg-slate-900/50 rounded-lg p-4">
                <BroadcastManager />
              </div>
            )}

            {activeModule === 'mobileAppLogs' && (
              <div className="bg-slate-50 dark:bg-slate-900/50 rounded-lg p-4">
                <MobileAppLogsViewer />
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
  }

  // Main Admin Panel View (Module Cards)
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-50 dark:from-slate-900 dark:via-slate-900 dark:to-slate-800 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-10">
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100 mb-2">Admin Control Panel</h1>
          <p className="text-slate-600 dark:text-slate-400">System configuration and governance center</p>
        </div>

        {/* Admin Overview - Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-10">
          {stats.map((stat) => (
            <AdminStatCard
              key={stat.title}
              title={stat.title}
              value={stat.value}
              colorClass={stat.color}
            />
          ))}
        </div>

        {/* Section A: User & Org Governance */}
        <AdminSection
          title="Organisation & Access"
          subtitle="Users, roles, departments, and access control"
        >
          <AdminModuleCard
            icon={
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5-6.5L12 3 4 7.5V12c0 4.5 3.2 8.7 8 9.8 4.8-1.1 8-5.3 8-9.8V7.5z" />
              </svg>
            }
            title="Access & Rights"
            description="Manage access profiles and department authority"
            onClick={() => openModule('accessRights')}
          />
          <AdminModuleCard
            icon={
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
            }
            title="Mail packages"
            description="Morning digest schedule, user pool, and send estimate"
            onClick={() => navigate('/admin/mail-packages')}
          />
          <AdminModuleCard
            icon={
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
            }
            title="User Management"
            description="Manage users, activation, and credentials"
            onClick={() => openModule('users')}
          />
          <AdminModuleCard
            icon={
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
              </svg>
            }
            title="Role Management"
            description="Configure user roles and permissions"
            onClick={() => openModule('roles')}
          />
          <AdminModuleCard
            icon={
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
              </svg>
            }
            title="Department Management"
            description="Organize users into departments"
            onClick={() => openModule('departments')}
          />
        </AdminSection>

        {/* Section B: Task System Configuration */}
        <AdminSection
          title="Task Engine Settings"
          subtitle="Define how tasks behave across the organisation"
        >
          <AdminModuleCard
            icon={
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
              </svg>
            }
            title="Status Manager"
            description="Configure task statuses and workflows"
            onClick={() => openModule('status')}
          />
          <AdminModuleCard
            icon={
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
              </svg>
            }
            title="Flag Manager"
            description="Manage priority flags and task labels"
            onClick={() => openModule('flags')}
          />
          <AdminModuleCard
            icon={
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            }
            title="Task Settings"
            description="Configure task behavior and rules"
            onClick={() => openModule('taskSettings')}
          />
          <AdminModuleCard
            icon={
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            }
            title="Recurring Tasks"
            description="Manage recurring task configurations"
            onClick={() => openModule('recurringTasks')}
          />
        </AdminSection>

        {/* Section C: Communication & Control */}
        <AdminSection
          title="Communication & Governance"
          subtitle="System-wide messaging and announcements"
        >
          <AdminModuleCard
            icon={
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z" />
              </svg>
            }
            title="Broadcast Messages"
            description="Send system-wide announcements to users"
            onClick={() => openModule('broadcasts')}
          />
          <AdminModuleCard
            icon={
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            }
            title="Approval Templates"
            description="Configure approval workflow templates"
            to="/admin/templates"
          />
          <AdminModuleCard
            icon={
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            }
            title="Holiday Calendar"
            description="Manage organization holidays and non-working days"
            to="/admin/holiday-calendar"
          />
          <AdminModuleCard
            icon={
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11zM12 12a2 2 0 100-4 2 2 0 000 4z" />
              </svg>
            }
            title="Attendance"
            description="Configure the attendance site and view employee attendance"
            to="/attendance"
          />
          <AdminModuleCard
            icon={
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
              </svg>
            }
            title="Momentum OS"
            description="Configure execution intelligence scoring weights"
            to="/admin/momentum/settings"
          />
          <AdminModuleCard
            icon={
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            }
            title="Cheque Workflows"
            description="Configure cheque approval workflows"
            to="/admin/cheque-workflows"
          />
          <AdminModuleCard
            icon={
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            }
            title="Approval Management"
            description="Manage task approvals and replace users for employees who left"
            to="/admin/approval-management"
          />
          <AdminModuleCard
            icon={
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
              </svg>
            }
            title="Mobile App Logs"
            description="User-wise mobile sync & action audit logs (IP, actions, blocked conflicts & duplicates)"
            onClick={() => openModule('mobileAppLogs')}
          />
        </AdminSection>

        {/* Section D: Advanced / Future Ready */}
        <AdminSection
          title="Advanced Controls"
          subtitle="Extended governance and compliance features"
        >
          <AdminModuleCard
            icon={
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
              </svg>
            }
            title="Rewards & Discipline"
            description="Employee recognition and performance management"
            comingSoon={true}
          />
          <AdminModuleCard
            icon={
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            }
            title="SLA Rules"
            description="Configure service level agreements and thresholds"
            comingSoon={true}
          />
          <AdminModuleCard
            icon={
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            }
            title="Audit Logs"
            description="View system activity and compliance records"
            comingSoon={true}
          />
          <AdminModuleCard
            icon={
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            }
            title="Document Control"
            description="Manage document workflows and approvals"
            comingSoon={true}
          />
        </AdminSection>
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
