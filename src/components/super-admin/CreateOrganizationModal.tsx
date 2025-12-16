import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import api from '../../services/api';
import type { Organization } from '../../types/organization';

interface CreateOrganizationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (organization: Organization) => void;
}

interface PlanInfo {
  id: string;
  slug: string;
  name: string;
  price: number;
  maxUsers: number;
  maxProjects: number;
  maxStorageGB: number;
  isActive?: boolean;
}

const CreateOrganizationModal = ({
  isOpen,
  onClose,
  onSuccess,
}: CreateOrganizationModalProps) => {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [plan, setPlan] = useState<string>('free');
  const [billingEmail, setBillingEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Admin user fields
  const [createAdmin, setCreateAdmin] = useState(false);
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  
  // Plans from database
  const [plans, setPlans] = useState<PlanInfo[]>([]);
  const [plansLoading, setPlansLoading] = useState(true);

  // Fetch plans from database
  useEffect(() => {
    const fetchPlans = async () => {
      try {
        setPlansLoading(true);
        const response = await api.get('/super-admin/subscription-plans?active=true');
        const plansData = response.data.plans || [];
        
        // Map database plans to PlanInfo format
        const mappedPlans: PlanInfo[] = plansData.map((planItem: any) => ({
          id: planItem.slug,
          slug: planItem.slug,
          name: planItem.name,
          price: planItem.price || 0,
          maxUsers: planItem.maxUsers ?? -1,
          maxProjects: planItem.maxProjects ?? -1,
          maxStorageGB: planItem.maxStorageGB ?? 1,
          isActive: planItem.isActive,
        }));
        
        setPlans(mappedPlans);
        
        // Set default plan to first active plan or 'free' (only if current plan doesn't exist in fetched plans)
        if (mappedPlans.length > 0) {
          const currentPlanExists = mappedPlans.some(p => p.slug === plan);
          if (!currentPlanExists) {
            const defaultPlan = mappedPlans.find(p => p.slug === 'free') || mappedPlans[0];
            if (defaultPlan) {
              setPlan(defaultPlan.slug);
            }
          }
        }
      } catch (err: any) {
        console.error('Failed to fetch plans:', err);
        // Fallback to empty array - user will see no plans
        setPlans([]);
      } finally {
        setPlansLoading(false);
      }
    };
    
    if (isOpen) {
      fetchPlans();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // Auto-generate slug from name
  useEffect(() => {
    if (name && !slug) {
      const generatedSlug = name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
      setSlug(generatedSlug);
    }
  }, [name, slug]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim() || !slug.trim()) {
      setError('Organization name and slug are required');
      return;
    }

    // Validate slug format
    if (!/^[a-z0-9-]+$/.test(slug)) {
      setError('Slug can only contain lowercase letters, numbers, and hyphens');
      return;
    }

    // Validate admin fields if createAdmin is checked
    if (createAdmin) {
      if (!adminName.trim() || !adminEmail.trim() || !adminPassword.trim()) {
        setError('Admin name, email, and password are required when creating admin user');
        return;
      }
      if (adminPassword.length < 6) {
        setError('Admin password must be at least 6 characters long');
        return;
      }
    }

    try {
      setIsSubmitting(true);
      const response = await api.post('/super-admin/organizations', {
        name: name.trim(),
        slug: slug.trim(),
        plan,
        billingEmail: billingEmail.trim() || undefined,
        // Include admin details if checkbox is checked
        ...(createAdmin && {
          adminName: adminName.trim(),
          adminEmail: adminEmail.trim(),
          adminPassword: adminPassword,
        }),
      });

      // Reset form
      setName('');
      setSlug('');
      // Reset to first available plan or 'free' if available
      const defaultPlan = plans.find(p => p.slug === 'free') || plans[0];
      setPlan(defaultPlan?.slug || 'free');
      setBillingEmail('');
      setCreateAdmin(false);
      setAdminName('');
      setAdminEmail('');
      setAdminPassword('');
      setError(null);
      
      onSuccess(response.data);
      onClose();
    } catch (err: any) {
      console.error('Create organization error:', err);
      console.error('Error response:', err.response?.data);
      
      let errorMessage = 'Failed to create organization';
      const errorData = err.response?.data;
      
      if (errorData?.error) {
        errorMessage = errorData.error;
        // Add field-specific guidance
        if (errorData.field) {
          if (errorData.field === 'slug') {
            // Suggest a new slug
            const suggestedSlug = slug + '-' + Date.now().toString().slice(-4);
            errorMessage = `Organization slug "${slug}" already exists. Please choose a different slug. Try: ${suggestedSlug}`;
            // Auto-update slug field with suggestion
            setSlug(suggestedSlug);
          } else if (errorData.field === 'email') {
            errorMessage = `Email "${adminEmail}" already exists. Please use a different email address for the admin user.`;
          } else if (errorData.field === 'domain') {
            errorMessage = `Domain already exists. This is an internal error - please try again or contact support.`;
          }
        } else if (errorMessage.includes('slug')) {
          // If error mentions slug but no field specified, suggest new slug
          const suggestedSlug = slug + '-' + Date.now().toString().slice(-4);
          errorMessage += ` Try using: ${suggestedSlug}`;
          setSlug(suggestedSlug);
        }
      } else if (errorData?.details?.message) {
        errorMessage = errorData.details.message;
      }
      
      setError(errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedPlan = plans.find((p) => p.slug === plan) || plans[0] || null;

  if (!isOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-xl border border-slate-700 bg-slate-800 p-6 shadow-2xl animate-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold text-slate-100">
              Create New Organization
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Set up a new organization with subscription plan and settings
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-700 hover:text-slate-200"
          >
            <svg
              className="h-5 w-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-4 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-400">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Organization Name */}
          <div>
            <label
              htmlFor="org-name"
              className="block text-sm font-medium text-slate-300"
            >
              Organization Name *
            </label>
            <input
              id="org-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Acme Corporation"
              required
              className="mt-2 w-full rounded-lg border border-slate-600 bg-slate-800/60 px-4 py-2.5 text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
            />
            <p className="mt-1 text-xs text-slate-500">
              The display name for this organization
            </p>
          </div>

          {/* Slug */}
          <div>
            <label
              htmlFor="org-slug"
              className="block text-sm font-medium text-slate-300"
            >
              Organization Slug *
            </label>
            <div className="mt-2 flex items-center gap-2">
              <span className="text-sm text-slate-500">eagleeye360.com/</span>
              <input
                id="org-slug"
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                placeholder="acme-corp"
                required
                pattern="[a-z0-9\-]+"
                className="flex-1 rounded-lg border border-slate-600 bg-slate-800/60 px-4 py-2.5 text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
              />
            </div>
            <p className="mt-1 text-xs text-slate-500">
              URL-friendly identifier (lowercase, numbers, hyphens only)
            </p>
          </div>

          {/* Plan Selection */}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-3">
              Subscription Plan *
            </label>
            {plansLoading ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-cyan-500"></div>
                <span className="ml-3 text-sm text-slate-400">Loading plans...</span>
              </div>
            ) : plans.length === 0 ? (
              <div className="rounded-lg border border-slate-700 bg-slate-800/60 p-4 text-center">
                <p className="text-sm text-slate-400">
                  No active subscription plans found. Please create plans first.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {plans.map((planOption) => (
                  <button
                    key={planOption.slug}
                    type="button"
                    onClick={() => setPlan(planOption.slug)}
                    className={`rounded-lg border p-4 text-left transition-all ${
                      plan === planOption.slug
                        ? 'border-cyan-500 bg-cyan-500/10 ring-2 ring-cyan-500/20'
                        : 'border-slate-600 bg-slate-800/60 hover:border-slate-500'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-semibold text-slate-100">
                          {planOption.name}
                        </h3>
                        <p className="mt-1 text-sm text-slate-400">
                          ₹{planOption.price.toLocaleString('en-IN')}/month
                        </p>
                      </div>
                      {plan === planOption.slug && (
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
                        {planOption.maxUsers === -1
                          ? 'Unlimited'
                          : planOption.maxUsers}{' '}
                        users
                      </p>
                      <p>
                        {planOption.maxProjects === -1
                          ? 'Unlimited'
                          : planOption.maxProjects}{' '}
                        projects
                      </p>
                      <p>{planOption.maxStorageGB} GB storage</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Billing Email */}
          <div>
            <label
              htmlFor="billing-email"
              className="block text-sm font-medium text-slate-300"
            >
              Billing Email (Optional)
            </label>
            <input
              id="billing-email"
              type="email"
              value={billingEmail}
              onChange={(e) => setBillingEmail(e.target.value)}
              placeholder="billing@example.com"
              className="mt-2 w-full rounded-lg border border-slate-600 bg-slate-800/60 px-4 py-2.5 text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
            />
            <p className="mt-1 text-xs text-slate-500">
              Email address for billing notifications
            </p>
          </div>

          {/* Optional: Create Admin User */}
          <div className="rounded-lg border border-slate-700 bg-slate-800/60 p-4">
            <div className="flex items-center justify-between mb-3">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={createAdmin}
                  onChange={(e) => {
                    setCreateAdmin(e.target.checked);
                    if (!e.target.checked) {
                      setAdminName('');
                      setAdminEmail('');
                      setAdminPassword('');
                    }
                  }}
                  className="rounded border-slate-600 bg-slate-700 text-cyan-500 focus:ring-cyan-500 focus:ring-2"
                />
                <span className="text-sm font-medium text-slate-300">
                  Create Admin User for this Organization
                </span>
              </label>
            </div>

            {createAdmin && (
              <div className="mt-4 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">
                    Admin Name *
                  </label>
                  <input
                    type="text"
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    placeholder="John Doe"
                    required={createAdmin}
                    className="w-full rounded-lg border border-slate-600 bg-slate-800/60 px-4 py-2.5 text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">
                    Admin Email *
                  </label>
                  <input
                    type="email"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="admin@example.com"
                    required={createAdmin}
                    className="w-full rounded-lg border border-slate-600 bg-slate-800/60 px-4 py-2.5 text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">
                    Admin Password *
                  </label>
                  <input
                    type="password"
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    required={createAdmin}
                    minLength={6}
                    className="w-full rounded-lg border border-slate-600 bg-slate-800/60 px-4 py-2.5 text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    The admin user will be able to log in and manage this organization
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Selected Plan Summary */}
          <div className="rounded-lg border border-slate-700 bg-slate-800/60 p-4">
            <h3 className="text-sm font-medium text-slate-300 mb-2">
              Plan Summary
            </h3>
            {selectedPlan ? (
              <div className="space-y-2 text-sm text-slate-400">
                <div className="flex justify-between">
                  <span>Plan:</span>
                  <span className="text-slate-200 font-medium">
                    {selectedPlan.name}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Monthly Price:</span>
                  <span className="text-slate-200 font-medium">
                    ₹{selectedPlan.price.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>User Limit:</span>
                  <span className="text-slate-200 font-medium">
                    {selectedPlan.maxUsers === -1
                      ? 'Unlimited'
                      : selectedPlan.maxUsers}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Project Limit:</span>
                  <span className="text-slate-200 font-medium">
                    {selectedPlan.maxProjects === -1
                      ? 'Unlimited'
                      : selectedPlan.maxProjects}
                  </span>
                </div>
              </div>
            ) : (
              <div className="text-sm text-slate-400">
                {plansLoading ? 'Loading plan details...' : 'No plan selected'}
              </div>
            )}
          </div>

          {/* Actions */}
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
              disabled={isSubmitting || !name.trim() || !slug.trim() || plansLoading || plans.length === 0}
              className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm font-medium text-cyan-400 transition-all hover:border-cyan-500/50 hover:bg-cyan-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <span className="flex items-center gap-2">
                  <svg
                    className="h-4 w-4 animate-spin"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                  </svg>
                  Creating...
                </span>
              ) : (
                'Create Organization'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};

export default CreateOrganizationModal;

