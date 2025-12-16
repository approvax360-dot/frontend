import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import api from '../../services/api';
import type { Organization, OrganizationUsage, Subscription } from '../../types/organization';

interface PlanInfo {
  id: string;
  name: string;
  price: number;
  maxUsers: number;
  maxProjects: number;
  maxStorageGB: number;
  features: string[];
}

const PLANS: PlanInfo[] = [
  {
    id: 'free',
    name: 'Free',
    price: 0,
    maxUsers: 5,
    maxProjects: 10,
    maxStorageGB: 1,
    features: ['basic_tasks', 'basic_documents'],
  },
  {
    id: 'starter',
    name: 'Starter',
    price: 29,
    maxUsers: 25,
    maxProjects: 50,
    maxStorageGB: 10,
    features: ['all_basic', 'approval_workflows', 'reports'],
  },
  {
    id: 'professional',
    name: 'Professional',
    price: 99,
    maxUsers: 100,
    maxProjects: 200,
    maxStorageGB: 50,
    features: ['all_starter', 'advanced_analytics', 'api_access'],
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    price: 299,
    maxUsers: -1,
    maxProjects: -1,
    maxStorageGB: 200,
    features: ['all_professional', 'sso', 'dedicated_support'],
  },
];

const SubscriptionManagement = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [usage, setUsage] = useState<OrganizationUsage | null>(null);
  const [loading, setLoading] = useState(true);
  const [upgrading, setUpgrading] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<string>('');

  useEffect(() => {
    if (!user?.isSuperAdmin) {
      navigate('/workspace');
      return;
    }

    if (id) {
      fetchSubscriptionData();
    }
  }, [user, navigate, id]);

  const fetchSubscriptionData = async () => {
    try {
      setLoading(true);
      const response = await api.get(`/super-admin/organizations/${id}`);
      setOrganization(response.data.organization);
      setSubscription(response.data.organization.subscriptions?.[0] || null);
      setUsage(response.data.usage);
      setSelectedPlan(response.data.organization.plan);
    } catch (error: any) {
      console.error('Failed to fetch subscription data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handlePlanChange = async (newPlan: string) => {
    if (!id) return;

    try {
      setUpgrading(true);
      await api.put(`/super-admin/organizations/${id}`, {
        plan: newPlan,
      });
      await fetchSubscriptionData();
      alert('Subscription updated successfully!');
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to update subscription');
    } finally {
      setUpgrading(false);
    }
  };

  const handleCustomLimits = async (limits: {
    maxUsers?: number;
    maxProjects?: number;
    maxStorageGB?: number;
  }) => {
    if (!id) return;

    try {
      setUpgrading(true);
      await api.put(`/super-admin/organizations/${id}`, limits);
      await fetchSubscriptionData();
      alert('Limits updated successfully!');
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to update limits');
    } finally {
      setUpgrading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-900">
        <div className="text-center">
          <div className="mb-4 inline-block h-12 w-12 animate-spin rounded-full border-4 border-cyan-500/60 border-t-transparent"></div>
          <p className="text-sm text-slate-400">Loading subscription...</p>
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

  const currentPlan = PLANS.find((p) => p.id === organization.plan) || PLANS[0];

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-6">
          <button
            onClick={() => navigate(`/super-admin/organizations/${id}`)}
            className="mb-4 text-sm text-cyan-400 hover:text-cyan-300"
          >
            ← Back to Organization
          </button>
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-slate-100">
                Subscription Management
              </h1>
              <p className="mt-2 text-sm text-slate-400">{organization.name}</p>
            </div>
            <span
              className={`rounded-full px-4 py-2 text-sm font-medium ${
                organization.status === 'active'
                  ? 'bg-emerald-500/20 text-emerald-400'
                  : 'bg-amber-500/20 text-amber-400'
              }`}
            >
              {organization.status}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Current Subscription */}
          <div className="lg:col-span-2 space-y-6">
            {/* Current Plan Card */}
            <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-6 backdrop-blur-sm">
              <h2 className="mb-4 text-lg font-semibold text-slate-100">Current Subscription</h2>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-slate-400">Current Plan</p>
                    <p className="mt-1 text-2xl font-bold capitalize text-slate-100">
                      {currentPlan.name}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-slate-400">Monthly Price</p>
                    <p className="mt-1 text-2xl font-bold text-cyan-400">
                      ₹{currentPlan.price.toLocaleString('en-IN')}
                    </p>
                  </div>
                </div>

                {subscription && (
                  <div className="rounded-lg border border-slate-700 bg-slate-800/60 p-4">
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <p className="text-slate-400">Status</p>
                        <p className="mt-1 font-medium text-slate-200 capitalize">
                          {subscription.status}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-400">Billing Period</p>
                        <p className="mt-1 font-medium text-slate-200">
                          {new Date(subscription.currentPeriodStart).toLocaleDateString()} -{' '}
                          {new Date(subscription.currentPeriodEnd).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Usage Meters */}
                {usage && (
                  <div className="space-y-4">
                    <div>
                      <div className="mb-2 flex items-center justify-between text-sm">
                        <span className="text-slate-400">Users Usage</span>
                        <span className="text-slate-300">
                          {usage.users.current} / {usage.users.limit || 'Unlimited'}
                          {usage.users.limit && (
                            <span className="ml-2 text-xs text-slate-500">
                              ({Math.round(usage.users.percentage)}%)
                            </span>
                          )}
                        </span>
                      </div>
                      {usage.users.limit ? (
                        <div className="h-3 overflow-hidden rounded-full bg-slate-700">
                          <div
                            className={`h-full transition-all ${
                              usage.users.percentage >= 90
                                ? 'bg-rose-500'
                                : usage.users.percentage >= 80
                                ? 'bg-amber-500'
                                : 'bg-cyan-500'
                            }`}
                            style={{ width: `${Math.min(usage.users.percentage, 100)}%` }}
                          />
                        </div>
                      ) : (
                        <div className="h-3 rounded-full bg-slate-700">
                          <div className="h-full w-full bg-cyan-500" />
                        </div>
                      )}
                      {usage.users.percentage >= 80 && usage.users.limit && (
                        <p className="mt-1 text-xs text-amber-400">
                          ⚠️ Approaching user limit
                        </p>
                      )}
                    </div>

                    <div>
                      <div className="mb-2 flex items-center justify-between text-sm">
                        <span className="text-slate-400">Projects Usage</span>
                        <span className="text-slate-300">
                          {usage.projects.current} / {usage.projects.limit || 'Unlimited'}
                          {usage.projects.limit && (
                            <span className="ml-2 text-xs text-slate-500">
                              ({Math.round(usage.projects.percentage)}%)
                            </span>
                          )}
                        </span>
                      </div>
                      {usage.projects.limit ? (
                        <div className="h-3 overflow-hidden rounded-full bg-slate-700">
                          <div
                            className={`h-full transition-all ${
                              usage.projects.percentage >= 90
                                ? 'bg-rose-500'
                                : usage.projects.percentage >= 80
                                ? 'bg-amber-500'
                                : 'bg-indigo-500'
                            }`}
                            style={{ width: `${Math.min(usage.projects.percentage, 100)}%` }}
                          />
                        </div>
                      ) : (
                        <div className="h-3 rounded-full bg-slate-700">
                          <div className="h-full w-full bg-indigo-500" />
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Plan Upgrade/Downgrade */}
            <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-6 backdrop-blur-sm">
              <h2 className="mb-4 text-lg font-semibold text-slate-100">Change Plan</h2>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {PLANS.map((plan) => {
                  const isCurrent = plan.id === organization.plan;
                  const isSelected = selectedPlan === plan.id;

                  return (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => setSelectedPlan(plan.id)}
                      disabled={isCurrent || upgrading}
                      className={`rounded-lg border p-4 text-left transition-all ${
                        isCurrent
                          ? 'border-slate-600 bg-slate-800/40 opacity-60 cursor-not-allowed'
                          : isSelected
                          ? 'border-cyan-500 bg-cyan-500/10 ring-2 ring-cyan-500/20'
                          : 'border-slate-600 bg-slate-800/60 hover:border-slate-500'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="font-semibold text-slate-100">
                            {plan.name}
                            {isCurrent && (
                              <span className="ml-2 text-xs text-slate-400">(Current)</span>
                            )}
                          </h3>
                          <p className="mt-1 text-sm text-slate-400">
                            ₹{plan.price.toLocaleString('en-IN')}/month
                          </p>
                        </div>
                        {isSelected && !isCurrent && (
                          <div className="h-5 w-5 rounded-full bg-cyan-500 flex items-center justify-center">
                            <svg
                              className="h-3 w-3 text-white"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={3}
                                d="M5 13l4 4L19 7"
                              />
                            </svg>
                          </div>
                        )}
                      </div>
                      <div className="mt-3 space-y-1 text-xs text-slate-400">
                        <p>
                          {plan.maxUsers === -1 ? 'Unlimited' : plan.maxUsers} users
                        </p>
                        <p>
                          {plan.maxProjects === -1 ? 'Unlimited' : plan.maxProjects} projects
                        </p>
                        <p>{plan.maxStorageGB} GB storage</p>
                      </div>
                    </button>
                  );
                })}
              </div>
              {selectedPlan && selectedPlan !== organization.plan && (
                <div className="mt-4 flex items-center justify-end gap-3">
                  <button
                    onClick={() => setSelectedPlan('')}
                    className="rounded-lg border border-slate-600 bg-slate-800/60 px-4 py-2 text-sm font-medium text-slate-300 transition-all hover:bg-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => handlePlanChange(selectedPlan)}
                    disabled={upgrading}
                    className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm font-medium text-cyan-400 transition-all hover:border-cyan-500/50 hover:bg-cyan-500/20 disabled:opacity-50"
                  >
                    {upgrading ? 'Updating...' : 'Update Plan'}
                  </button>
                </div>
              )}
            </div>

            {/* Custom Limits Override */}
            <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-6 backdrop-blur-sm">
              <h2 className="mb-4 text-lg font-semibold text-slate-100">Custom Limits Override</h2>
              <p className="mb-4 text-sm text-slate-400">
                Override plan limits for this organization (Super Admin only)
              </p>
              <CustomLimitsForm
                organization={organization}
                onSave={handleCustomLimits}
                saving={upgrading}
              />
            </div>
          </div>

          {/* Sidebar - Plan Comparison */}
          <div className="space-y-6">
            <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-6 backdrop-blur-sm">
              <h2 className="mb-4 text-lg font-semibold text-slate-100">Plan Features</h2>
              <div className="space-y-3">
                {currentPlan.features.map((feature, index) => (
                  <div key={index} className="flex items-center gap-2 text-sm text-slate-300">
                    <svg
                      className="h-4 w-4 flex-shrink-0 text-emerald-400"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                    <span className="capitalize">{feature.replace(/_/g, ' ')}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-6 backdrop-blur-sm">
              <h2 className="mb-4 text-lg font-semibold text-slate-100">Billing Information</h2>
              <div className="space-y-3 text-sm">
                <div>
                  <p className="text-slate-400">Billing Email</p>
                  <p className="mt-1 text-slate-200">
                    {organization.billingEmail || 'Not set'}
                  </p>
                </div>
                {subscription && (
                  <>
                    <div>
                      <p className="text-slate-400">Subscription ID</p>
                      <p className="mt-1 text-slate-200 font-mono text-xs">
                        {subscription.id}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-400">Created</p>
                      <p className="mt-1 text-slate-200">
                        {new Date(subscription.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const CustomLimitsForm = ({
  organization,
  onSave,
  saving,
}: {
  organization: Organization;
  onSave: (limits: { maxUsers?: number; maxProjects?: number; maxStorageGB?: number }) => void;
  saving: boolean;
}) => {
  const [maxUsers, setMaxUsers] = useState<string>(
    organization.maxUsers === -1 ? '' : organization.maxUsers.toString()
  );
  const [maxProjects, setMaxProjects] = useState<string>(
    organization.maxProjects === -1 ? '' : organization.maxProjects.toString()
  );
  const [maxStorageGB, setMaxStorageGB] = useState<string>(
    organization.maxStorageGB.toString()
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      maxUsers: maxUsers ? (maxUsers === '-1' ? -1 : parseInt(maxUsers)) : undefined,
      maxProjects: maxProjects ? (maxProjects === '-1' ? -1 : parseInt(maxProjects)) : undefined,
      maxStorageGB: maxStorageGB ? parseInt(maxStorageGB) : undefined,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-2">
          Max Users (-1 for unlimited)
        </label>
        <input
          type="number"
          value={maxUsers}
          onChange={(e) => setMaxUsers(e.target.value)}
          placeholder="Enter limit or -1 for unlimited"
          className="w-full rounded-lg border border-slate-600 bg-slate-800/60 px-4 py-2 text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-2">
          Max Projects (-1 for unlimited)
        </label>
        <input
          type="number"
          value={maxProjects}
          onChange={(e) => setMaxProjects(e.target.value)}
          placeholder="Enter limit or -1 for unlimited"
          className="w-full rounded-lg border border-slate-600 bg-slate-800/60 px-4 py-2 text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-2">
          Max Storage (GB)
        </label>
        <input
          type="number"
          value={maxStorageGB}
          onChange={(e) => setMaxStorageGB(e.target.value)}
          placeholder="Enter storage limit in GB"
          className="w-full rounded-lg border border-slate-600 bg-slate-800/60 px-4 py-2 text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
        />
      </div>
      <button
        type="submit"
        disabled={saving}
        className="w-full rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm font-medium text-cyan-400 transition-all hover:border-cyan-500/50 hover:bg-cyan-500/20 disabled:opacity-50"
      >
        {saving ? 'Saving...' : 'Save Custom Limits'}
      </button>
    </form>
  );
};

export default SubscriptionManagement;

