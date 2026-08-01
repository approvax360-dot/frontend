import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import api from '../../services/api';
import type { Organization, OrganizationFeature, OrganizationUsage } from '../../types/organization';

type Tab = 'overview' | 'features' | 'subscription' | 'settings';

const OrganizationDetail = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [features, setFeatures] = useState<OrganizationFeature[]>([]);
  const [usage, setUsage] = useState<OrganizationUsage | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  
  // Admin user management state
  const [adminUser, setAdminUser] = useState<{ id: string; name: string; email: string } | null>(null);
  const [adminFormData, setAdminFormData] = useState({
    name: '',
    email: '',
    password: '',
  });
  const [adminFormMode, setAdminFormMode] = useState<'create' | 'update'>('create');
  const [adminFormLoading, setAdminFormLoading] = useState(false);
  const [adminFormError, setAdminFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.isSuperAdmin) {
      navigate('/workspace');
      return;
    }

    if (id) {
      fetchOrganizationData();
    }
  }, [user, navigate, id]);

  const fetchOrganizationData = async () => {
    try {
      setLoading(true);
      const [orgResponse, featuresResponse] = await Promise.all([
        api.get(`/super-admin/organizations/${id}`),
        api.get(`/super-admin/organizations/${id}`).then((res) => ({
          data: { features: res.data.organization.organizationFeatures || [] },
        })),
      ]);

      setOrganization(orgResponse.data.organization);
      setFeatures(orgResponse.data.organization.organizationFeatures || []);
      setUsage(orgResponse.data.usage);
      
      // Find admin user if exists
      const admin = orgResponse.data.organization.users?.find((u: any) => u.role === 'admin');
      if (admin) {
        setAdminUser({ id: admin.id, name: admin.name, email: admin.email });
        setAdminFormMode('update');
        setAdminFormData({
          name: admin.name,
          email: admin.email,
          password: '',
        });
      } else {
        setAdminUser(null);
        setAdminFormMode('create');
        setAdminFormData({ name: '', email: '', password: '' });
      }
    } catch (error: any) {
      console.error('Failed to fetch organization:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleFeatureToggle = async (featureKey: string, enabled: boolean) => {
    try {
      setSaving(true);
      const exists = features.some((f) => f.featureKey === featureKey);
      const updatedFeatures = exists
        ? features.map((f) => (f.featureKey === featureKey ? { ...f, enabled } : f))
        : [
            ...features,
            {
              id: '',
              organizationId: id!,
              featureKey,
              enabled,
              createdAt: '',
              updatedAt: '',
            },
          ];
      setFeatures(updatedFeatures);

      // Upsert single feature — backend supports partial updates
      await api.put(`/super-admin/organizations/${id}/features`, {
        features: [{ featureKey, enabled }],
      });
    } catch (error: any) {
      console.error('Failed to update feature:', error);
      fetchOrganizationData();
    } finally {
      setSaving(false);
    }
  };

  const getFeatureEnabled = (featureKey: string, defaultEnabled = false) =>
    features.find((f) => f.featureKey === featureKey)?.enabled ?? defaultEnabled;

  const handleStatusChange = async (status: 'active' | 'suspended') => {
    try {
      const endpoint =
        status === 'active'
          ? `/super-admin/organizations/${id}/activate`
          : `/super-admin/organizations/${id}/suspend`;
      await api.post(endpoint);
      fetchOrganizationData();
    } catch (error: any) {
      console.error('Failed to update status:', error);
    }
  };

  const handleAdminUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminFormError(null);
    setAdminFormLoading(true);

    try {
      if (adminFormMode === 'create') {
        const response = await api.post(`/super-admin/organizations/${id}/admin-user`, {
          name: adminFormData.name,
          email: adminFormData.email,
          password: adminFormData.password,
        });
        setAdminUser(response.data.user);
        setAdminFormMode('update');
        alert('Admin user created successfully!');
      } else {
        const response = await api.put(`/super-admin/organizations/${id}/admin-user`, {
          name: adminFormData.name,
          email: adminFormData.email,
          password: adminFormData.password || undefined, // Only send password if provided
        });
        setAdminUser(response.data.user);
        setAdminFormData({ ...adminFormData, password: '' }); // Clear password field
        alert('Admin user updated successfully!');
      }
      fetchOrganizationData(); // Refresh to get updated data
    } catch (error: any) {
      setAdminFormError(error.response?.data?.error || 'Failed to save admin user');
      console.error('Admin user error:', error);
    } finally {
      setAdminFormLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-900">
        <div className="text-center">
          <div className="mb-4 inline-block h-12 w-12 animate-spin rounded-full border-4 border-cyan-500/60 border-t-transparent"></div>
          <p className="text-sm text-slate-400">Loading organization...</p>
        </div>
      </div>
    );
  }

  if (!organization) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-900">
        <div className="text-center">
          <p className="text-slate-400">Organization not found</p>
          <button
            onClick={() => navigate('/super-admin/organizations')}
            className="mt-4 text-cyan-400 hover:text-cyan-300"
          >
            ← Back to Organizations
          </button>
        </div>
      </div>
    );
  }

  const tabs: { id: Tab; label: string; icon: string }[] = [
    { id: 'overview', label: 'Overview', icon: '📊' },
    { id: 'features', label: 'Features', icon: '🎛️' },
    { id: 'subscription', label: 'Subscription', icon: '💳' },
    { id: 'settings', label: 'Settings', icon: '⚙️' },
  ];

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-6">
          <button
            onClick={() => navigate('/super-admin/organizations')}
            className="mb-4 text-sm text-cyan-400 hover:text-cyan-300"
          >
            ← Back to Organizations
          </button>
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-slate-100">{organization.name}</h1>
              <p className="mt-2 text-sm text-slate-400">{organization.slug}</p>
            </div>
            <div className="flex items-center gap-3">
              <span
                className={`rounded-full px-4 py-2 text-sm font-medium ${
                  organization.status === 'active'
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : 'bg-amber-500/20 text-amber-400'
                }`}
              >
                {organization.status}
              </span>
              {organization.status === 'active' ? (
                <button
                  onClick={() => handleStatusChange('suspended')}
                  className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-sm font-medium text-amber-400 transition-all hover:border-amber-500/50 hover:bg-amber-500/20"
                >
                  Suspend
                </button>
              ) : (
                <button
                  onClick={() => handleStatusChange('active')}
                  className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm font-medium text-emerald-400 transition-all hover:border-emerald-500/50 hover:bg-emerald-500/20"
                >
                  Activate
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="mb-6 border-b border-slate-700">
          <nav className="-mb-px flex space-x-8">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 border-b-2 px-1 py-4 text-sm font-medium transition-colors ${
                  activeTab === tab.id
                    ? 'border-cyan-500 text-cyan-400'
                    : 'border-transparent text-slate-400 hover:border-slate-600 hover:text-slate-300'
                }`}
              >
                <span>{tab.icon}</span>
                {tab.label}
              </button>
            ))}
          </nav>
        </div>

        {/* Tab Content */}
        <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-6 backdrop-blur-sm">
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                <div className="rounded-lg border border-slate-700 bg-slate-800/60 p-4">
                  <p className="text-sm text-slate-400">Total Users</p>
                  <p className="mt-2 text-2xl font-bold text-slate-100">
                    {organization._count?.users || 0}
                  </p>
                  {usage && usage.users.limit && (
                    <p className="mt-1 text-xs text-slate-500">
                      Limit: {usage.users.limit}
                    </p>
                  )}
                </div>
                <div className="rounded-lg border border-slate-700 bg-slate-800/60 p-4">
                  <p className="text-sm text-slate-400">Total Projects</p>
                  <p className="mt-2 text-2xl font-bold text-slate-100">
                    {organization._count?.projects || 0}
                  </p>
                  {usage && usage.projects.limit && (
                    <p className="mt-1 text-xs text-slate-500">
                      Limit: {usage.projects.limit}
                    </p>
                  )}
                </div>
                <div className="rounded-lg border border-slate-700 bg-slate-800/60 p-4">
                  <p className="text-sm text-slate-400">Current Plan</p>
                  <p className="mt-2 text-2xl font-bold text-slate-100 capitalize">
                    {organization.plan}
                  </p>
                </div>
              </div>

              {usage && (
                <div className="space-y-4">
                  <div>
                    <div className="mb-2 flex justify-between text-sm">
                      <span className="text-slate-400">Users Usage</span>
                      <span className="text-slate-300">
                        {usage.users.current} / {usage.users.limit || 'Unlimited'}
                      </span>
                    </div>
                    {usage.users.limit && (
                      <div className="h-2 overflow-hidden rounded-full bg-slate-700">
                        <div
                          className="h-full bg-cyan-500 transition-all"
                          style={{ width: `${Math.min(usage.users.percentage, 100)}%` }}
                        />
                      </div>
                    )}
                  </div>
                  <div>
                    <div className="mb-2 flex justify-between text-sm">
                      <span className="text-slate-400">Projects Usage</span>
                      <span className="text-slate-300">
                        {usage.projects.current} / {usage.projects.limit || 'Unlimited'}
                      </span>
                    </div>
                    {usage.projects.limit && (
                      <div className="h-2 overflow-hidden rounded-full bg-slate-700">
                        <div
                          className="h-full bg-indigo-500 transition-all"
                          style={{ width: `${Math.min(usage.projects.percentage, 100)}%` }}
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'features' && (
            <div className="space-y-4">
              <div className="mb-4">
                <h2 className="text-lg font-semibold text-slate-100">Feature Controls</h2>
                <p className="mt-1 text-sm text-slate-400">
                  Enable or disable features for this organization
                </p>
              </div>
              {saving && (
                <div className="mb-4 rounded-lg bg-cyan-500/10 border border-cyan-500/20 p-3 text-sm text-cyan-400">
                  Saving changes...
                </div>
              )}
              <div className="space-y-3">
                {[
                  { key: 'tasks', label: 'Tasks', description: 'Task management and workflow features' },
                  { key: 'documents', label: 'Documents', description: 'Document creation and management' },
                  { key: 'my_tasks', label: 'My Tasks', description: 'Personal task view' },
                  { key: 'approval_bucket', label: 'Approval Bucket', description: 'Approval management system' },
                  { key: 'waiting_on', label: 'Waiting On', description: 'Track tasks waiting on others' },
                  { key: 'resubmission', label: 'Resubmission', description: 'Resubmission workflow' },
                  {
                    key: 'project_control',
                    label: 'Project Control (PCS)',
                    description:
                      'Planning Units, Work Packages, Workfronts, and project control APIs (/api/pcs)',
                  },
                ].map((feature) => {
                  const enabled = getFeatureEnabled(feature.key, feature.key !== 'project_control');

                  return (
                    <div
                      key={feature.key}
                      className="flex items-center justify-between rounded-lg border border-slate-700 bg-slate-800/60 p-4"
                    >
                      <div className="flex-1">
                        <h3 className="font-medium text-slate-100">{feature.label}</h3>
                        <p className="mt-1 text-sm text-slate-400">{feature.description}</p>
                      </div>
                      <label className="relative inline-flex cursor-pointer items-center">
                        <input
                          type="checkbox"
                          checked={enabled}
                          onChange={(e) => handleFeatureToggle(feature.key, e.target.checked)}
                          className="peer sr-only"
                        />
                        <div className="peer h-6 w-11 rounded-full bg-slate-700 transition-colors peer-checked:bg-cyan-500 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-cyan-500/50"></div>
                        <div className="absolute left-1 top-1 h-4 w-4 rounded-full bg-white transition-transform peer-checked:translate-x-5"></div>
                      </label>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'subscription' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-slate-100">Subscription Details</h2>
                  <p className="mt-1 text-sm text-slate-400">Manage subscription and billing</p>
                </div>
                <button
                  onClick={() => navigate(`/super-admin/organizations/${organization.id}/subscription`)}
                  className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm font-medium text-cyan-400 transition-all hover:border-cyan-500/50 hover:bg-cyan-500/20"
                >
                  Manage Subscription →
                </button>
              </div>
              <div className="rounded-lg border border-slate-700 bg-slate-800/60 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-slate-400">Current Plan</p>
                    <p className="mt-1 text-2xl font-bold capitalize text-slate-100">
                      {organization.plan}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-slate-400">Limits</p>
                    <p className="mt-1 text-sm text-slate-300">
                      {organization.maxUsers === -1 ? 'Unlimited' : organization.maxUsers} users
                    </p>
                    <p className="text-sm text-slate-300">
                      {organization.maxProjects === -1 ? 'Unlimited' : organization.maxProjects} projects
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'settings' && (
            <div className="space-y-6">
              {/* Admin User Management */}
              <div className="rounded-lg border border-slate-700 bg-slate-800/60 p-6">
                <div className="mb-4">
                  <h2 className="text-lg font-semibold text-slate-100">Admin User Management</h2>
                  <p className="mt-1 text-sm text-slate-400">
                    {adminUser 
                      ? 'Update admin user credentials for this organization'
                      : 'Create an admin user for this organization'}
                  </p>
                </div>

                {adminUser && (
                  <div className="mb-4 rounded-lg bg-cyan-500/10 border border-cyan-500/20 p-3">
                    <p className="text-sm text-cyan-400">
                      <strong>Current Admin:</strong> {adminUser.name} ({adminUser.email})
                    </p>
                  </div>
                )}

                {adminFormError && (
                  <div className="mb-4 rounded-lg bg-red-500/10 border border-red-500/20 p-3">
                    <p className="text-sm text-red-400">{adminFormError}</p>
                  </div>
                )}

                <form onSubmit={handleAdminUserSubmit} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">
                      Admin Name
                    </label>
                    <input
                      type="text"
                      required
                      value={adminFormData.name}
                      onChange={(e) => setAdminFormData({ ...adminFormData, name: e.target.value })}
                      className="w-full rounded-lg border border-slate-600 bg-slate-800/60 px-4 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                      placeholder="Enter admin name"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">
                      Admin Email
                    </label>
                    <input
                      type="email"
                      required
                      value={adminFormData.email}
                      onChange={(e) => setAdminFormData({ ...adminFormData, email: e.target.value })}
                      className="w-full rounded-lg border border-slate-600 bg-slate-800/60 px-4 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                      placeholder="Enter admin email"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">
                      Password {adminFormMode === 'update' && '(leave empty to keep current)'}
                    </label>
                    <input
                      type="password"
                      required={adminFormMode === 'create'}
                      value={adminFormData.password}
                      onChange={(e) => setAdminFormData({ ...adminFormData, password: e.target.value })}
                      className="w-full rounded-lg border border-slate-600 bg-slate-800/60 px-4 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                      placeholder={adminFormMode === 'create' ? 'Enter password (min 6 characters)' : 'Enter new password (min 6 characters) or leave empty'}
                      minLength={adminFormMode === 'create' ? 6 : 0}
                    />
                    {adminFormMode === 'update' && (
                      <p className="mt-1 text-xs text-slate-500">
                        Leave password empty if you don't want to change it
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={adminFormLoading}
                    className="w-full rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm font-medium text-cyan-400 transition-all hover:border-cyan-500/50 hover:bg-cyan-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {adminFormLoading 
                      ? 'Saving...' 
                      : adminFormMode === 'create' 
                        ? 'Create Admin User' 
                        : 'Update Admin User'}
                  </button>
                </form>
              </div>

              {/* Organization Settings */}
              <div>
                <h2 className="text-lg font-semibold text-slate-100 mb-4">Organization Settings</h2>
                <p className="mb-4 text-sm text-slate-400">Configure organization preferences</p>
                <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    Default Approval Type for New Tasks
                  </label>
                  <select
                    value={organization.defaultApprovalType || '360'}
                    onChange={async (e) => {
                      try {
                        await api.put(`/super-admin/organizations/${organization.id}`, {
                          defaultApprovalType: e.target.value,
                        });
                        // Refresh organization data
                        const response = await api.get(`/super-admin/organizations/${organization.id}`);
                        setOrganization(response.data.organization);
                        alert('Default approval type updated successfully!');
                      } catch (error: any) {
                        alert(error.response?.data?.error || 'Failed to update default approval type');
                      }
                    }}
                    className="w-full rounded-lg border border-slate-600 bg-slate-800/60 px-4 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                  >
                    <option value="360">360 Approval</option>
                    <option value="specific">Specific Approvers</option>
                    <option value="predefined">Predefined Template</option>
                    <option value="none">None (No Approval Required)</option>
                  </select>
                  <p className="mt-1 text-xs text-slate-500">
                    This will be the default approval type when creating new tasks for this organization
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300">Organization Name</label>
                  <input
                    type="text"
                    defaultValue={organization.name}
                    className="mt-1 w-full rounded-lg border border-slate-600 bg-slate-800/60 px-4 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300">Billing Email</label>
                  <input
                    type="email"
                    defaultValue={organization.billingEmail || ''}
                    className="mt-1 w-full rounded-lg border border-slate-600 bg-slate-800/60 px-4 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                  />
                </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default OrganizationDetail;

