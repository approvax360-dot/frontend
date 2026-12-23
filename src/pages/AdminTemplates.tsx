import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import api from '../services/api';
import { ApprovalTemplate } from '../types';
import { confirmDelete } from '../components/Common/confirmDelete';

const AdminTemplates = () => {
  const [templates, setTemplates] = useState<ApprovalTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<ApprovalTemplate | null>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchTemplates();
    fetchUsersAndDepartments();
  }, []);

  const fetchTemplates = async () => {
    try {
      setLoading(true);
      const response = await api.get('/admin/templates');
      setTemplates(response.data);
    } catch (error: any) {
      console.error('Failed to fetch templates:', error);
      setError('Failed to load templates');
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
    if (!(await confirmDelete({ title: 'Delete template', message: 'This action cannot be undone.' }))) return;

    try {
      await api.delete(`/admin/templates/${id}`);
      fetchTemplates();
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to delete template');
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 dark:bg-slate-900">
        <div className="text-center">
          <div className="mb-4 inline-block h-12 w-12 animate-spin rounded-full border-4 border-cyan-500/60 border-t-transparent"></div>
          <p className="text-sm text-slate-600 dark:text-slate-400">Loading approval templates...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-900 text-slate-900 dark:text-slate-100">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Approval Templates
            </h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Create and manage predefined approval workflows for tasks
            </p>
          </div>
          <button
            onClick={() => {
              setEditingTemplate(null);
              setIsModalOpen(true);
            }}
            className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm font-medium text-cyan-600 dark:text-cyan-400 transition-all hover:border-cyan-500/50 hover:bg-cyan-500/20 shadow-sm"
          >
            <span className="flex items-center gap-2">
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Create Template
            </span>
          </button>
        </div>

        {error && (
          <div className="mb-6 rounded-lg border border-rose-500/30 bg-rose-50 dark:bg-rose-900/20 p-4 text-sm text-rose-600 dark:text-rose-400">
            {error}
          </div>
        )}

        {/* Templates Grid */}
        {templates.length > 0 ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {templates.map((template) => {
              let conditions: any = {};
              try {
                conditions = JSON.parse(template.conditionJson || '{}');
              } catch {}

              return (
                <div
                  key={template.id}
                  className="group relative overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 p-6 shadow-sm transition-all hover:shadow-md hover:border-cyan-500/40 dark:hover:border-cyan-500/40"
                >
                  {!template.isActive && (
                    <div className="absolute top-4 right-4 rounded-full bg-slate-200 dark:bg-slate-700 px-2 py-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                      Inactive
                    </div>
                  )}

                  <div className="mb-4">
                    <div className="flex items-start justify-between mb-2">
                      <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 pr-8">
                        {template.name}
                      </h3>
                      {template.isActive && (
                        <span className="flex-shrink-0 rounded-full bg-emerald-100 dark:bg-emerald-900/30 px-2 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                          Active
                        </span>
                      )}
                    </div>
                    
                    {conditions.department && (
                      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                        <span className="font-medium">Department:</span>{' '}
                        <span className="text-slate-900 dark:text-slate-200">{conditions.department}</span>
                      </p>
                    )}
                    
                    {conditions.amount_min && (
                      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                        <span className="font-medium">Min Amount:</span>{' '}
                        <span className="text-slate-900 dark:text-slate-200">
                          ₹{conditions.amount_min.toLocaleString('en-IN')}
                        </span>
                      </p>
                    )}

                    {!conditions.department && !conditions.amount_min && (
                      <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 italic">
                        No conditions (applies to all tasks)
                      </p>
                    )}
                  </div>

                  {/* Approval Stages */}
                  {template.stages && template.stages.length > 0 && (
                    <div className="mb-4">
                      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        Approval Flow
                      </p>
                      <div className="space-y-2">
                        {template.stages
                          .sort((a, b) => a.levelOrder - b.levelOrder)
                          .map((stage, idx) => {
                            const approverLabel = stage.approverType === 'user'
                              ? `User: ${users.find(u => u.id === stage.approverValue)?.name || stage.approverValue}`
                              : stage.approverType === 'role'
                              ? `Role: ${stage.approverValue}`
                              : stage.approverValue;

                            return (
                              <div
                                key={stage.id || idx}
                                className="flex items-center gap-2 rounded-lg bg-slate-50 dark:bg-slate-700/50 px-3 py-2 text-xs border border-slate-200 dark:border-slate-600"
                              >
                                <span className="flex-shrink-0 font-semibold text-cyan-600 dark:text-cyan-400">
                                  L{stage.levelOrder}
                                </span>
                                <span className="flex-1 text-slate-700 dark:text-slate-300 truncate">
                                  {approverLabel}
                                </span>
                              </div>
                            );
                          })}
                      </div>
                    </div>
                  )}

                  <div className="flex gap-2 pt-4 border-t border-slate-200 dark:border-slate-700">
                    <button
                      onClick={() => {
                        setEditingTemplate(template);
                        setIsModalOpen(true);
                      }}
                      className="flex-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800/60 px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 transition-all hover:bg-slate-50 dark:hover:bg-slate-700"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDelete(template.id)}
                      className="rounded-lg border border-rose-500/30 bg-rose-50 dark:bg-rose-900/20 px-3 py-2 text-sm font-medium text-rose-600 dark:text-rose-400 transition-all hover:border-rose-500/50 hover:bg-rose-100 dark:hover:bg-rose-900/30"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 p-12 text-center shadow-sm">
            <div className="mx-auto w-16 h-16 rounded-full bg-slate-100 dark:bg-slate-700 flex items-center justify-center mb-4">
              <svg className="w-8 h-8 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <p className="text-slate-600 dark:text-slate-400 mb-2">No approval templates found</p>
            <p className="text-sm text-slate-500 dark:text-slate-500 mb-4">
              Create your first template to define approval workflows for tasks
            </p>
            <button
              onClick={() => {
                setEditingTemplate(null);
                setIsModalOpen(true);
              }}
              className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm font-medium text-cyan-600 dark:text-cyan-400 transition-all hover:border-cyan-500/50 hover:bg-cyan-500/20"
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

    if (!formData.name.trim()) {
      setError('Template name is required');
      return;
    }

    if (formData.stages.length === 0) {
      setError('At least one approval stage is required');
      return;
    }

    // Validate stages
    for (const stage of formData.stages) {
      if (!stage.approverValue.trim()) {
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
        name: formData.name.trim(),
        conditionJson,
        isActive: formData.isActive,
        stages: formData.stages.map((stage) => ({
          levelOrder: stage.levelOrder,
          approverType: stage.approverType,
          approverValue: stage.approverValue.trim(),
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
    // Reset approverValue when type changes
    if (field === 'approverType') {
      newStages[index].approverValue = '';
    }
    setFormData({ ...formData, stages: newStages });
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="mb-6 flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
              {template ? 'Edit Template' : 'Create Approval Template'}
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Define approval workflow conditions and stages
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-rose-500/30 bg-rose-50 dark:bg-rose-900/20 p-3 text-sm text-rose-600 dark:text-rose-400">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Template Name */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Template Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
              placeholder="e.g., Vendor Bill Approval, Expense Approval"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800/60 px-4 py-2.5 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 transition-all"
            />
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              A descriptive name for this approval template
            </p>
          </div>

          {/* Conditions Section */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 p-5">
            <div className="mb-4">
              <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Conditions <span className="text-xs font-normal text-slate-500 dark:text-slate-400">(Optional)</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Set conditions for when this template should be used. Leave empty to apply to all tasks.
              </p>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Department
                </label>
                <select
                  value={formData.department}
                  onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800/60 px-4 py-2.5 text-slate-900 dark:text-slate-100 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 transition-all"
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
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Minimum Amount (₹)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.amount_min}
                  onChange={(e) => setFormData({ ...formData, amount_min: e.target.value })}
                  placeholder="e.g., 100000"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800/60 px-4 py-2.5 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 transition-all"
                />
              </div>
            </div>
          </div>

          {/* Approval Stages */}
          <div>
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Approval Stages <span className="text-rose-500">*</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Define the approval workflow. Stages are processed in sequential order.
                </p>
              </div>
              <button
                type="button"
                onClick={addStage}
                className="flex items-center gap-1.5 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-sm font-medium text-cyan-600 dark:text-cyan-400 transition-all hover:border-cyan-500/50 hover:bg-cyan-500/20"
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Add Stage
              </button>
            </div>

            <div className="space-y-3">
              {formData.stages.map((stage, index) => (
                <div
                  key={index}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 p-4 shadow-sm"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-cyan-100 dark:bg-cyan-900/30 text-xs font-semibold text-cyan-700 dark:text-cyan-400">
                        {stage.levelOrder}
                      </span>
                      <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                        Level {stage.levelOrder}
                      </span>
                    </div>
                    {formData.stages.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeStage(index)}
                        className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 transition-colors"
                      >
                        Remove
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
                        Approver Type
                      </label>
                      <select
                        value={stage.approverType}
                        onChange={(e) =>
                          updateStage(index, 'approverType', e.target.value)
                        }
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800/60 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 transition-all"
                      >
                        <option value="user">Specific User</option>
                        <option value="role">Role</option>
                        <option value="dynamic_role">Dynamic Role (HOD, CFO, etc.)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
                        Approver Value <span className="text-rose-500">*</span>
                      </label>
                      {stage.approverType === 'user' ? (
                        <select
                          value={stage.approverValue}
                          onChange={(e) => updateStage(index, 'approverValue', e.target.value)}
                          required
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800/60 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 transition-all"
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
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800/60 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 transition-all"
                        />
                      ) : (
                        <input
                          type="text"
                          value={stage.approverValue}
                          onChange={(e) => updateStage(index, 'approverValue', e.target.value)}
                          required
                          placeholder="e.g., HOD, CFO, Director"
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800/60 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 transition-all"
                        />
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Active Toggle */}
          <div className="flex items-center gap-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 p-4">
            <input
              type="checkbox"
              id="isActive"
              checked={formData.isActive}
              onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-cyan-500 focus:ring-cyan-500 focus:ring-offset-0"
            />
            <label htmlFor="isActive" className="text-sm font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
              Template is active
            </label>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              (Only active templates can be used when creating tasks)
            </span>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800/60 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 transition-all hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm font-medium text-cyan-600 dark:text-cyan-400 transition-all hover:border-cyan-500/50 hover:bg-cyan-500/20 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
            >
              {isSubmitting ? (
                <span className="flex items-center gap-2">
                  <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Saving...
                </span>
              ) : template ? (
                'Update Template'
              ) : (
                'Create Template'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};

export default AdminTemplates;
