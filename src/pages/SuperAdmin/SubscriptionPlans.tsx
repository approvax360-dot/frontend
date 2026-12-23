import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import api from '../../services/api';
import { createPortal } from 'react-dom';
import { confirmDelete } from '../../components/Common/confirmDelete';

interface SubscriptionPlan {
  id: string;
  name: string;
  slug: string;
  price: number;
  currency: string;
  maxUsers: number;
  maxProjects: number;
  maxStorageGB: number;
  features: string[];
  description?: string;
  isActive: boolean;
  isDefault: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

const SubscriptionPlans = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<SubscriptionPlan | null>(null);

  useEffect(() => {
    if (!user?.isSuperAdmin) {
      navigate('/workspace');
      return;
    }

    fetchPlans();
  }, [user, navigate]);

  const fetchPlans = async () => {
    try {
      setLoading(true);
      const response = await api.get('/super-admin/subscription-plans');
      setPlans(response.data.plans);
    } catch (error: any) {
      console.error('Failed to fetch plans:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (amount: number, currency: string = 'INR') => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const handleDelete = async (id: string) => {
    if (!(await confirmDelete({ title: 'Delete subscription plan' }))) return;

    try {
      await api.delete(`/super-admin/subscription-plans/${id}`);
      fetchPlans();
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to delete plan');
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-900">
        <div className="text-center">
          <div className="mb-4 inline-block h-12 w-12 animate-spin rounded-full border-4 border-cyan-500/60 border-t-transparent"></div>
          <p className="text-sm text-slate-400">Loading subscription plans...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-100">
              Subscription Plans
            </h1>
            <p className="mt-2 text-sm text-slate-400">
              Create and manage subscription plans for organizations
            </p>
          </div>
          <button
            onClick={() => {
              setEditingPlan(null);
              setIsModalOpen(true);
            }}
            className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm font-medium text-cyan-400 transition-all hover:border-cyan-500/50 hover:bg-cyan-500/20"
          >
            + Create Plan
          </button>
        </div>

        {/* Plans Grid */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className="group relative overflow-hidden rounded-xl border border-slate-700 bg-slate-800/60 p-6 backdrop-blur-sm transition-all hover:border-cyan-500/40"
            >
              {plan.isDefault && (
                <div className="absolute top-4 right-4 rounded-full bg-cyan-500/20 px-2 py-1 text-xs font-medium text-cyan-400">
                  Default
                </div>
              )}
              {!plan.isActive && (
                <div className="absolute top-4 left-4 rounded-full bg-slate-700 px-2 py-1 text-xs font-medium text-slate-400">
                  Inactive
                </div>
              )}

              <div className="mb-4">
                <h3 className="text-xl font-bold text-slate-100">{plan.name}</h3>
                <p className="mt-1 text-3xl font-bold text-cyan-400">
                  {formatCurrency(plan.price, plan.currency)}
                  <span className="ml-2 text-sm font-normal text-slate-400">/month</span>
                </p>
                {plan.description && (
                  <p className="mt-2 text-sm text-slate-400">{plan.description}</p>
                )}
              </div>

              <div className="mb-4 space-y-2 text-sm text-slate-300">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Users:</span>
                  <span className="font-medium">
                    {plan.maxUsers === -1 ? 'Unlimited' : plan.maxUsers}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Projects:</span>
                  <span className="font-medium">
                    {plan.maxProjects === -1 ? 'Unlimited' : plan.maxProjects}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Storage:</span>
                  <span className="font-medium">{plan.maxStorageGB} GB</span>
                </div>
              </div>

              {plan.features.length > 0 && (
                <div className="mb-4">
                  <p className="mb-2 text-xs font-medium text-slate-400">Features:</p>
                  <div className="flex flex-wrap gap-1">
                    {plan.features.slice(0, 3).map((feature, idx) => (
                      <span
                        key={idx}
                        className="rounded bg-slate-700/50 px-2 py-1 text-xs text-slate-300"
                      >
                        {feature.replace(/_/g, ' ')}
                      </span>
                    ))}
                    {plan.features.length > 3 && (
                      <span className="rounded bg-slate-700/50 px-2 py-1 text-xs text-slate-300">
                        +{plan.features.length - 3} more
                      </span>
                    )}
                  </div>
                </div>
              )}

              <div className="flex gap-2 pt-4 border-t border-slate-700">
                <button
                  onClick={() => {
                    setEditingPlan(plan);
                    setIsModalOpen(true);
                  }}
                  className="flex-1 rounded-lg border border-slate-600 bg-slate-800/60 px-3 py-2 text-sm font-medium text-slate-300 transition-all hover:bg-slate-700"
                >
                  Edit
                </button>
                <button
                  onClick={() => handleDelete(plan.id)}
                  className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm font-medium text-rose-400 transition-all hover:border-rose-500/50 hover:bg-rose-500/20"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>

        {plans.length === 0 && (
          <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-12 text-center">
            <p className="text-slate-400">No subscription plans found</p>
            <button
              onClick={() => {
                setEditingPlan(null);
                setIsModalOpen(true);
              }}
              className="mt-4 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm font-medium text-cyan-400 transition-all hover:border-cyan-500/50 hover:bg-cyan-500/20"
            >
              Create Your First Plan
            </button>
          </div>
        )}
      </div>

      {/* Create/Edit Modal */}
      {isModalOpen && (
        <PlanModal
          plan={editingPlan}
          onClose={() => {
            setIsModalOpen(false);
            setEditingPlan(null);
          }}
          onSuccess={() => {
            setIsModalOpen(false);
            setEditingPlan(null);
            fetchPlans();
          }}
        />
      )}
    </div>
  );
};

const PlanModal = ({
  plan,
  onClose,
  onSuccess,
}: {
  plan: SubscriptionPlan | null;
  onClose: () => void;
  onSuccess: () => void;
}) => {
  const [formData, setFormData] = useState({
    name: plan?.name || '',
    slug: plan?.slug || '',
    price: plan?.price || 0,
    currency: plan?.currency || 'INR',
    maxUsers: plan?.maxUsers ?? 5,
    maxProjects: plan?.maxProjects ?? 10,
    maxStorageGB: plan?.maxStorageGB ?? 1,
    features: plan?.features?.join(', ') || '',
    description: plan?.description || '',
    defaultApprovalType: plan?.defaultApprovalType || '360',
    isActive: plan?.isActive ?? true,
    isDefault: plan?.isDefault ?? false,
    sortOrder: plan?.sortOrder ?? 0,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (formData.name && !formData.slug) {
      const generatedSlug = formData.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
      setFormData((prev) => ({ ...prev, slug: generatedSlug }));
    }
  }, [formData.name, formData.slug]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!formData.name || !formData.slug) {
      setError('Name and slug are required');
      return;
    }

    try {
      setIsSubmitting(true);
      const payload = {
        ...formData,
        features: formData.features
          .split(',')
          .map((f) => f.trim())
          .filter((f) => f.length > 0),
        maxUsers: formData.maxUsers === -1 ? -1 : formData.maxUsers,
        maxProjects: formData.maxProjects === -1 ? -1 : formData.maxProjects,
      };

      if (plan) {
        await api.put(`/super-admin/subscription-plans/${plan.id}`, payload);
      } else {
        await api.post('/super-admin/subscription-plans', payload);
      }

      onSuccess();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to save plan');
    } finally {
      setIsSubmitting(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-xl border border-slate-700 bg-slate-800 p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-xl font-semibold text-slate-100">
            {plan ? 'Edit Plan' : 'Create New Plan'}
          </h2>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-700 hover:text-slate-200"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-400">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Plan Name *
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
                className="w-full rounded-lg border border-slate-600 bg-slate-800/60 px-4 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Slug *
              </label>
              <input
                type="text"
                value={formData.slug}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''),
                  })
                }
                required
                className="w-full rounded-lg border border-slate-600 bg-slate-800/60 px-4 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Price (INR) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={formData.price}
                onChange={(e) => setFormData({ ...formData, price: parseFloat(e.target.value) || 0 })}
                required
                className="w-full rounded-lg border border-slate-600 bg-slate-800/60 px-4 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Currency
              </label>
              <select
                value={formData.currency}
                onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                className="w-full rounded-lg border border-slate-600 bg-slate-800/60 px-4 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Max Users (-1 for unlimited)
              </label>
              <input
                type="number"
                value={formData.maxUsers}
                onChange={(e) => setFormData({ ...formData, maxUsers: parseInt(e.target.value) || 0 })}
                className="w-full rounded-lg border border-slate-600 bg-slate-800/60 px-4 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Max Projects (-1 for unlimited)
              </label>
              <input
                type="number"
                value={formData.maxProjects}
                onChange={(e) => setFormData({ ...formData, maxProjects: parseInt(e.target.value) || 0 })}
                className="w-full rounded-lg border border-slate-600 bg-slate-800/60 px-4 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Max Storage (GB)
              </label>
              <input
                type="number"
                value={formData.maxStorageGB}
                onChange={(e) => setFormData({ ...formData, maxStorageGB: parseInt(e.target.value) || 0 })}
                className="w-full rounded-lg border border-slate-600 bg-slate-800/60 px-4 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-3">
              Features *
            </label>
            <p className="mb-4 text-xs text-slate-400">
              Select which features are included in this plan. Only selected features will be enabled by default for organizations on this plan.
            </p>
            
            <div className="space-y-3 rounded-lg border border-slate-700 bg-slate-800/60 p-4 max-h-64 overflow-y-auto">
              {[
                { 
                  key: 'tasks', 
                  label: 'Tasks', 
                  description: 'Task management and workflow features' 
                },
                { 
                  key: 'documents', 
                  label: 'Documents', 
                  description: 'Document creation and management' 
                },
                { 
                  key: 'my_tasks', 
                  label: 'My Tasks', 
                  description: 'Personal task view and management' 
                },
                { 
                  key: 'approval_bucket', 
                  label: 'Approval Bucket', 
                  description: 'Approval management system and workflows' 
                },
                { 
                  key: 'waiting_on', 
                  label: 'Waiting On', 
                  description: 'Track tasks waiting on others' 
                },
                { 
                  key: 'resubmission', 
                  label: 'Resubmission', 
                  description: 'Resubmission workflow and management' 
                },
                { 
                  key: 'reports', 
                  label: 'Reports', 
                  description: 'Analytics and reporting features' 
                },
                { 
                  key: 'advanced_analytics', 
                  label: 'Advanced Analytics', 
                  description: 'Advanced analytics and insights' 
                },
                { 
                  key: 'api_access', 
                  label: 'API Access', 
                  description: 'REST API access for integrations' 
                },
                { 
                  key: 'sso', 
                  label: 'Single Sign-On (SSO)', 
                  description: 'SSO authentication support' 
                },
                { 
                  key: 'dedicated_support', 
                  label: 'Dedicated Support', 
                  description: 'Priority support channel' 
                },
                {
                  key: 'project_control',
                  label: 'Project Control (PCS)',
                  description: 'Planning Units, Work Packages, and project control framework',
                },
              ].map((feature) => {
                const isSelected = formData.features
                  .split(',')
                  .map((f) => f.trim())
                  .includes(feature.key);
                
                return (
                  <label
                    key={feature.key}
                    className="flex items-start gap-3 cursor-pointer rounded-lg border border-slate-700 bg-slate-800/60 p-3 transition-all hover:border-slate-600 hover:bg-slate-800"
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={(e) => {
                        const currentFeatures = formData.features
                          .split(',')
                          .map((f) => f.trim())
                          .filter((f) => f.length > 0);
                        
                        if (e.target.checked) {
                          // Add feature
                          setFormData({
                            ...formData,
                            features: [...currentFeatures, feature.key].join(', '),
                          });
                        } else {
                          // Remove feature
                          setFormData({
                            ...formData,
                            features: currentFeatures
                              .filter((f) => f !== feature.key)
                              .join(', '),
                          });
                        }
                      }}
                      className="mt-1 h-4 w-4 rounded border-slate-600 bg-slate-800 text-cyan-500 focus:ring-cyan-500 focus:ring-offset-slate-800"
                    />
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-slate-200">
                          {feature.label}
                        </span>
                        {isSelected && (
                          <span className="rounded-full bg-cyan-500/20 px-2 py-0.5 text-xs text-cyan-400">
                            Enabled
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-slate-400">{feature.description}</p>
                    </div>
                  </label>
                );
              })}
            </div>
            
            {formData.features && (
              <div className="mt-3 rounded-lg bg-slate-800/60 p-3">
                <p className="text-xs font-medium text-slate-400 mb-2">Selected Features:</p>
                <div className="flex flex-wrap gap-2">
                  {formData.features
                    .split(',')
                    .map((f) => f.trim())
                    .filter((f) => f.length > 0)
                    .map((feature) => (
                      <span
                        key={feature}
                        className="rounded-full bg-cyan-500/20 px-2 py-1 text-xs text-cyan-400"
                      >
                        {feature.replace(/_/g, ' ')}
                      </span>
                    ))}
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">
              Default Approval Type
            </label>
            <select
              value={formData.defaultApprovalType || '360'}
              onChange={(e) => setFormData({ ...formData, defaultApprovalType: e.target.value })}
              className="w-full rounded-lg border border-slate-600 bg-slate-800/60 px-4 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
            >
              <option value="360">360 Approval</option>
              <option value="specific">Specific Approvers</option>
              <option value="predefined">Predefined Template</option>
              <option value="none">None (No Approval Required)</option>
            </select>
            <p className="mt-1 text-xs text-slate-500">
              Default approval type for organizations on this plan
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">
              Description
            </label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              rows={3}
              className="w-full rounded-lg border border-slate-600 bg-slate-800/60 px-4 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
            />
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="isActive"
                checked={formData.isActive}
                onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                className="h-4 w-4 rounded border-slate-600 bg-slate-800 text-cyan-500 focus:ring-cyan-500"
              />
              <label htmlFor="isActive" className="text-sm text-slate-300">
                Active
              </label>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="isDefault"
                checked={formData.isDefault}
                onChange={(e) => setFormData({ ...formData, isDefault: e.target.checked })}
                className="h-4 w-4 rounded border-slate-600 bg-slate-800 text-cyan-500 focus:ring-cyan-500"
              />
              <label htmlFor="isDefault" className="text-sm text-slate-300">
                Default Plan
              </label>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Sort Order
              </label>
              <input
                type="number"
                value={formData.sortOrder}
                onChange={(e) => setFormData({ ...formData, sortOrder: parseInt(e.target.value) || 0 })}
                className="w-full rounded-lg border border-slate-600 bg-slate-800/60 px-4 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-700">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-lg border border-slate-600 bg-slate-800/60 px-4 py-2 text-sm font-medium text-slate-300 transition-all hover:bg-slate-700 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm font-medium text-cyan-400 transition-all hover:border-cyan-500/50 hover:bg-cyan-500/20 disabled:opacity-50"
            >
              {isSubmitting ? 'Saving...' : plan ? 'Update Plan' : 'Create Plan'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};

export default SubscriptionPlans;

