import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import api from '../../services/api';
import { createPortal } from 'react-dom';
import { confirmDelete } from '../../components/Common/confirmDelete';

interface ApprovalTemplate {
  id: string;
  name: string;
  conditionJson: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  stages: ApprovalTemplateStage[];
}

interface ApprovalTemplateStage {
  id?: string;
  levelOrder: number;
  approverType: 'user' | 'role' | 'dynamic_role';
  approverValue: string;
  conditionJson?: string;
}

const ApprovalTemplates = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [templates, setTemplates] = useState<ApprovalTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<ApprovalTemplate | null>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);

  useEffect(() => {
    if (!user?.isSuperAdmin) {
      navigate('/workspace');
      return;
    }

    fetchTemplates();
    fetchUsersAndDepartments();
  }, [user, navigate]);

  const fetchTemplates = async () => {
    try {
      setLoading(true);
      const response = await api.get('/admin/templates');
      setTemplates(response.data);
    } catch (error: any) {
      console.error('Failed to fetch templates:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchUsersAndDepartments = async () => {
    try {
      const [usersRes, deptsRes] = await Promise.all([
        api.get('/users'),
        api.get('/departments'),
      ]);
      setUsers(usersRes.data);
      setDepartments(deptsRes.data);
    } catch (error) {
      console.error('Failed to fetch users/departments:', error);
    }
  };

  const handleDelete = async (id: string) => {
    if (!(await confirmDelete({ title: 'Delete approval template' }))) return;

    try {
      await api.delete(`/admin/templates/${id}`);
      fetchTemplates();
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to delete template');
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-900">
        <div className="text-center">
          <div className="mb-4 inline-block h-12 w-12 animate-spin rounded-full border-4 border-cyan-500/60 border-t-transparent"></div>
          <p className="text-sm text-slate-400">Loading approval templates...</p>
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
              Approval Templates
            </h1>
            <p className="mt-2 text-sm text-slate-400">
              Create and manage predefined approval workflows for tasks
            </p>
          </div>
          <button
            onClick={() => {
              setEditingTemplate(null);
              setIsModalOpen(true);
            }}
            className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm font-medium text-cyan-400 transition-all hover:border-cyan-500/50 hover:bg-cyan-500/20"
          >
            + Create Template
          </button>
        </div>

        {/* Templates Grid */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {templates.map((template) => {
            let conditions: any = {};
            try {
              conditions = JSON.parse(template.conditionJson || '{}');
            } catch {}

            return (
              <div
                key={template.id}
                className="group relative overflow-hidden rounded-xl border border-slate-700 bg-slate-800/60 p-6 backdrop-blur-sm transition-all hover:border-cyan-500/40"
              >
                {!template.isActive && (
                  <div className="absolute top-4 right-4 rounded-full bg-slate-700 px-2 py-1 text-xs font-medium text-slate-400">
                    Inactive
                  </div>
                )}

                <div className="mb-4">
                  <h3 className="text-lg font-bold text-slate-100">{template.name}</h3>
                  
                  {conditions.department && (
                    <p className="mt-1 text-sm text-slate-400">
                      Department: <span className="text-slate-300">{conditions.department}</span>
                    </p>
                  )}
                  
                  {conditions.amount_min && (
                    <p className="mt-1 text-sm text-slate-400">
                      Min Amount: <span className="text-slate-300">₹{conditions.amount_min.toLocaleString('en-IN')}</span>
                    </p>
                  )}

                  {!conditions.department && !conditions.amount_min && (
                    <p className="mt-1 text-sm text-slate-400">No conditions (applies to all)</p>
                  )}
                </div>

                {/* Approval Stages */}
                {template.stages && template.stages.length > 0 && (
                  <div className="mb-4">
                    <p className="mb-2 text-xs font-medium text-slate-400">Approval Flow:</p>
                    <div className="space-y-2">
                      {template.stages
                        .sort((a, b) => a.levelOrder - b.levelOrder)
                        .map((stage, idx) => (
                          <div
                            key={stage.id || idx}
                            className="flex items-center gap-2 rounded bg-slate-700/50 px-3 py-2 text-xs"
                          >
                            <span className="font-medium text-slate-300">
                              Level {stage.levelOrder}:
                            </span>
                            <span className="text-slate-400">
                              {stage.approverType === 'user'
                                ? `User: ${stage.approverValue}`
                                : stage.approverType === 'role'
                                ? `Role: ${stage.approverValue}`
                                : stage.approverValue}
                            </span>
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                <div className="flex gap-2 pt-4 border-t border-slate-700">
                  <button
                    onClick={() => {
                      setEditingTemplate(template);
                      setIsModalOpen(true);
                    }}
                    className="flex-1 rounded-lg border border-slate-600 bg-slate-800/60 px-3 py-2 text-sm font-medium text-slate-300 transition-all hover:bg-slate-700"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDelete(template.id)}
                    className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm font-medium text-rose-400 transition-all hover:border-rose-500/50 hover:bg-rose-500/20"
                  >
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {templates.length === 0 && (
          <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-12 text-center">
            <p className="text-slate-400">No approval templates found</p>
            <button
              onClick={() => {
                setEditingTemplate(null);
                setIsModalOpen(true);
              }}
              className="mt-4 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm font-medium text-cyan-400 transition-all hover:border-cyan-500/50 hover:bg-cyan-500/20"
            >
              Create Your First Template
            </button>
          </div>
        )}
      </div>

      {/* Create/Edit Modal */}
      {isModalOpen && (
        <TemplateModal
          template={editingTemplate}
          users={users}
          departments={departments}
          onClose={() => {
            setIsModalOpen(false);
            setEditingTemplate(null);
          }}
          onSuccess={() => {
            setIsModalOpen(false);
            setEditingTemplate(null);
            fetchTemplates();
          }}
        />
      )}
    </div>
  );
};

const TemplateModal = ({
  template,
  users,
  departments,
  onClose,
  onSuccess,
}: {
  template: ApprovalTemplate | null;
  users: any[];
  departments: any[];
  onClose: () => void;
  onSuccess: () => void;
}) => {
  const [formData, setFormData] = useState({
    name: template?.name || '',
    department: '',
    amount_min: '',
    isActive: template?.isActive ?? true,
    stages: template?.stages || [
      { levelOrder: 1, approverType: 'user' as const, approverValue: '' },
    ],
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Parse conditions from template
  useEffect(() => {
    if (template?.conditionJson) {
      try {
        const conditions = JSON.parse(template.conditionJson);
        setFormData((prev) => ({
          ...prev,
          department: conditions.department || '',
          amount_min: conditions.amount_min?.toString() || '',
        }));
      } catch {}
    }
  }, [template]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!formData.name) {
      setError('Template name is required');
      return;
    }

    if (formData.stages.length === 0) {
      setError('At least one approval stage is required');
      return;
    }

    // Validate stages
    for (const stage of formData.stages) {
      if (!stage.approverValue) {
        setError(`Level ${stage.levelOrder}: Approver value is required`);
        return;
      }
    }

    try {
      setIsSubmitting(true);
      const conditionJson: any = {};
      if (formData.department) conditionJson.department = formData.department;
      if (formData.amount_min) conditionJson.amount_min = parseFloat(formData.amount_min);

      const payload = {
        name: formData.name,
        conditionJson,
        isActive: formData.isActive,
        stages: formData.stages.map((stage) => ({
          levelOrder: stage.levelOrder,
          approverType: stage.approverType,
          approverValue: stage.approverValue,
        })),
      };

      if (template) {
        await api.put(`/admin/templates/${template.id}`, payload);
      } else {
        await api.post('/admin/templates', payload);
      }

      onSuccess();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to save template');
    } finally {
      setIsSubmitting(false);
    }
  };

  const addStage = () => {
    setFormData({
      ...formData,
      stages: [
        ...formData.stages,
        {
          levelOrder: formData.stages.length + 1,
          approverType: 'user' as const,
          approverValue: '',
        },
      ],
    });
  };

  const removeStage = (index: number) => {
    const newStages = formData.stages
      .filter((_, i) => i !== index)
      .map((stage, idx) => ({ ...stage, levelOrder: idx + 1 }));
    setFormData({ ...formData, stages: newStages });
  };

  const updateStage = (index: number, field: string, value: any) => {
    const newStages = [...formData.stages];
    newStages[index] = { ...newStages[index], [field]: value };
    setFormData({ ...formData, stages: newStages });
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl rounded-xl border border-slate-700 bg-slate-800 p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-xl font-semibold text-slate-100">
            {template ? 'Edit Template' : 'Create Approval Template'}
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

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Template Name */}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">
              Template Name *
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
              placeholder="e.g., Vendor Bill Approval, Expense Approval"
              className="w-full rounded-lg border border-slate-600 bg-slate-800/60 px-4 py-2.5 text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
            />
          </div>

          {/* Conditions */}
          <div className="rounded-lg border border-slate-700 bg-slate-800/60 p-4">
            <h3 className="mb-4 text-sm font-medium text-slate-300">Conditions (Optional)</h3>
            <p className="mb-4 text-xs text-slate-400">
              Set conditions for when this template should be used. Leave empty to apply to all tasks.
            </p>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  Department
                </label>
                <select
                  value={formData.department}
                  onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                  className="w-full rounded-lg border border-slate-600 bg-slate-800/60 px-4 py-2.5 text-slate-100 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
                >
                  <option value="">All Departments</option>
                  {departments.map((dept) => (
                    <option key={dept.id} value={dept.name}>
                      {dept.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  Minimum Amount (₹)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.amount_min}
                  onChange={(e) => setFormData({ ...formData, amount_min: e.target.value })}
                  placeholder="e.g., 100000"
                  className="w-full rounded-lg border border-slate-600 bg-slate-800/60 px-4 py-2.5 text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
                />
              </div>
            </div>
          </div>

          {/* Approval Stages */}
          <div>
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-medium text-slate-300">Approval Stages *</h3>
                <p className="mt-1 text-xs text-slate-400">
                  Define the approval workflow. Stages are processed in order.
                </p>
              </div>
              <button
                type="button"
                onClick={addStage}
                className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-sm font-medium text-cyan-400 transition-all hover:border-cyan-500/50 hover:bg-cyan-500/20"
              >
                + Add Stage
              </button>
            </div>

            <div className="space-y-3">
              {formData.stages.map((stage, index) => (
                <div
                  key={index}
                  className="rounded-lg border border-slate-700 bg-slate-800/60 p-4"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-sm font-medium text-slate-300">
                      Level {stage.levelOrder}
                    </span>
                    {formData.stages.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeStage(index)}
                        className="text-xs text-rose-400 hover:text-rose-300"
                      >
                        Remove
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-400 mb-2">
                        Approver Type
                      </label>
                      <select
                        value={stage.approverType}
                        onChange={(e) =>
                          updateStage(index, 'approverType', e.target.value)
                        }
                        className="w-full rounded-lg border border-slate-600 bg-slate-800/60 px-3 py-2 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
                      >
                        <option value="user">Specific User</option>
                        <option value="role">Role</option>
                        <option value="dynamic_role">Dynamic Role (HOD, CFO, etc.)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-400 mb-2">
                        Approver Value *
                      </label>
                      {stage.approverType === 'user' ? (
                        <select
                          value={stage.approverValue}
                          onChange={(e) => updateStage(index, 'approverValue', e.target.value)}
                          required
                          className="w-full rounded-lg border border-slate-600 bg-slate-800/60 px-3 py-2 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
                        >
                          <option value="">Select User</option>
                          {users.map((user) => (
                            <option key={user.id} value={user.id}>
                              {user.name} ({user.email})
                            </option>
                          ))}
                        </select>
                      ) : stage.approverType === 'role' ? (
                        <input
                          type="text"
                          value={stage.approverValue}
                          onChange={(e) => updateStage(index, 'approverValue', e.target.value)}
                          required
                          placeholder="e.g., admin, hod, cfo"
                          className="w-full rounded-lg border border-slate-600 bg-slate-800/60 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
                        />
                      ) : (
                        <input
                          type="text"
                          value={stage.approverValue}
                          onChange={(e) => updateStage(index, 'approverValue', e.target.value)}
                          required
                          placeholder="e.g., HOD, CFO, Director"
                          className="w-full rounded-lg border border-slate-600 bg-slate-800/60 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
                        />
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Active Toggle */}
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="isActive"
              checked={formData.isActive}
              onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
              className="h-4 w-4 rounded border-slate-600 bg-slate-800 text-cyan-500 focus:ring-cyan-500"
            />
            <label htmlFor="isActive" className="text-sm text-slate-300">
              Template is active
            </label>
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
              disabled={isSubmitting}
              className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm font-medium text-cyan-400 transition-all hover:border-cyan-500/50 hover:bg-cyan-500/20 disabled:opacity-50"
            >
              {isSubmitting ? 'Saving...' : template ? 'Update Template' : 'Create Template'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};

export default ApprovalTemplates;

