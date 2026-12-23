import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { confirmDelete } from '../../components/Common/confirmDelete';

interface WorkflowStage {
  id?: number;
  name: string;
  role: string; // Required: Cheque role for status mapping (creator, director, accounts, approver, reception)
  userId?: string; // Optional: specific user assignment (separate from cheque role)
  canIssue: boolean;
  canAccept: boolean;
  validations?: string[];
  requiresOtp?: boolean;
  notifyVendor?: boolean;
  order: number;
  canSkipTo?: number[];
}

interface WorkflowTemplate {
  id?: string;
  name: string;
  description?: string;
  stages: WorkflowStage[];
  strictFlow?: boolean;
  statusMapping?: Record<string, string>;
  userAssignments?: Array<{
    stageOrder: number;
    stageRole: string;
    userId: string;
    user?: { id: string; name: string; email: string };
  }>;
  isActive?: boolean;
  isDefault?: boolean;
}

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
}

const ChequeWorkflowTemplates: React.FC = () => {
  const [templates, setTemplates] = useState<WorkflowTemplate[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<WorkflowTemplate | null>(null);
  const [formData, setFormData] = useState<WorkflowTemplate>({
    name: '',
    description: '',
    stages: [],
    strictFlow: true, // Default to strict flow
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [templatesRes, usersRes] = await Promise.all([
        api.get('/workflow-templates'),
        api.get('/users'),
      ]);
      setTemplates(templatesRes.data || []);
      setUsers(usersRes.data || []);
    } catch (error: any) {
      console.error('Failed to fetch data:', error);
      alert(error.response?.data?.error || 'Failed to load workflow templates');
    } finally {
      setLoading(false);
    }
  };

  const openCreateModal = () => {
    setEditingTemplate(null);
    setFormData({
      name: '',
      description: '',
      stages: [],
      strictFlow: true, // Default to strict flow
    });
    setIsModalOpen(true);
  };

  const openEditModal = (template: WorkflowTemplate) => {
    setEditingTemplate(template);
    setFormData({
      ...template,
      strictFlow: template.strictFlow !== false, // Default to true
      stages: template.stages.map((s, idx) => ({
        ...s,
        order: s.order || idx + 1,
        // Convert old action format to new canIssue/canAccept format
        canIssue: (s as any).canIssue !== undefined ? (s as any).canIssue : (s as any).action === 'issue' || (s as any).action === undefined,
        canAccept: (s as any).canAccept !== undefined ? (s as any).canAccept : (s as any).action === 'accept' || (s as any).action === undefined,
        // Ensure role is always set (for status mapping)
        role: s.role || 'director',
      })),
    });
    setIsModalOpen(true);
  };

  const addStage = () => {
    setFormData({
      ...formData,
      stages: [
        ...formData.stages,
        {
          name: `Level ${formData.stages.length + 1}`,
          role: 'director', // Default cheque role
          canIssue: true,
          canAccept: true,
          order: formData.stages.length + 1,
        },
      ],
    });
  };

  const removeStage = (index: number) => {
    const newStages = formData.stages.filter((_, i) => i !== index).map((s, idx) => ({
      ...s,
      order: idx + 1,
    }));
    setFormData({ ...formData, stages: newStages });
  };

  const updateStage = (index: number, field: keyof WorkflowStage, value: any) => {
    const newStages = [...formData.stages];
    newStages[index] = { ...newStages[index], [field]: value };
    setFormData({ ...formData, stages: newStages });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name || formData.stages.length === 0) {
      alert('Template name and at least one stage are required');
      return;
    }

    try {
      // Prepare user assignments (only if userId is specified)
      const userAssignments = formData.stages
        .filter((stage) => stage.userId)
        .map((stage) => ({
          stageOrder: stage.order,
          stageRole: stage.role, // Cheque role for status mapping
          userId: stage.userId!,
        }));

      const payload = {
        name: formData.name,
        description: formData.description,
        stages: formData.stages.map((s) => ({
          name: s.name,
          role: s.role, // Cheque role (required for status mapping)
          userId: s.userId || undefined, // Optional: specific user
          canIssue: s.canIssue,
          canAccept: s.canAccept,
          validations: s.validations || [],
          requiresOtp: s.requiresOtp || false,
          notifyVendor: s.notifyVendor || false,
          order: s.order,
          canSkipTo: formData.strictFlow ? undefined : s.canSkipTo,
        })),
        strictFlow: formData.strictFlow !== false,
        userAssignments,
        isDefault: editingTemplate?.isDefault || false,
      };

      if (editingTemplate?.id) {
        await api.put(`/workflow-templates/${editingTemplate.id}`, payload);
      } else {
        await api.post('/workflow-templates', payload);
      }

      setIsModalOpen(false);
      fetchData();
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to save workflow template');
    }
  };

  const handleDelete = async (id: string) => {
    if (!(await confirmDelete({ title: 'Delete workflow template' }))) return;

    try {
      await api.delete(`/workflow-templates/${id}`);
      fetchData();
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to delete template');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-900">
        <div className="text-cyan-400">Loading workflow templates...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-violet-600 mb-2">
            Cheque Workflow Templates
          </h1>
          <p className="text-slate-400">
            Configure flexible, organization-specific cheque workflows with dynamic levels
          </p>
        </div>

        <div className="mb-6">
          <button
            onClick={openCreateModal}
            className="px-4 py-2 bg-cyan-500 hover:bg-cyan-600 text-white rounded-lg font-medium transition"
          >
            + Create New Template
          </button>
        </div>

        {templates.length === 0 ? (
          <div className="bg-slate-800/60 rounded-lg p-12 text-center border border-slate-700">
            <p className="text-slate-400 mb-4">No workflow templates found</p>
            <button
              onClick={openCreateModal}
              className="px-4 py-2 bg-cyan-500 hover:bg-cyan-600 text-white rounded-lg"
            >
              Create Your First Template
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {templates.map((template) => (
              <div
                key={template.id}
                className="bg-slate-800/60 rounded-lg p-6 border border-slate-700 hover:border-cyan-500/50 transition"
              >
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="text-xl font-semibold text-slate-100 mb-1">
                      {template.name}
                    </h3>
                    {template.description && (
                      <p className="text-sm text-slate-400">{template.description}</p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    {template.isDefault && (
                      <span className="px-2 py-1 text-xs bg-emerald-500/20 text-emerald-400 rounded">
                        Default
                      </span>
                    )}
                    {template.strictFlow !== false && (
                      <span className="px-2 py-1 text-xs bg-blue-500/20 text-blue-400 rounded" title="Strict flow enabled - no skipping levels">
                        Strict Flow
                      </span>
                    )}
                  </div>
                </div>

                <div className="space-y-2 mb-4">
                  {template.stages.map((stage, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-2 text-sm bg-slate-700/50 rounded px-3 py-2"
                    >
                      <span className="font-semibold text-cyan-400">L{stage.order}</span>
                      <span className="flex-1 text-slate-300">{stage.name}</span>
                      <span className="text-xs text-violet-400" title="Cheque role for status mapping">
                        {stage.role}
                      </span>
                      {stage.userId && (
                        <span className="text-xs text-slate-400" title="Assigned user">
                          → {users.find((u) => u.id === stage.userId)?.name || 'Unknown'}
                        </span>
                      )}
                    </div>
                  ))}
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => openEditModal(template)}
                    className="flex-1 px-3 py-2 bg-slate-700 hover:bg-slate-600 rounded text-sm"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDelete(template.id!)}
                    className="px-3 py-2 bg-rose-500/20 hover:bg-rose-500/30 text-rose-400 rounded text-sm"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create/Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800 rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto border border-slate-700">
            <div className="p-6">
              <h2 className="text-2xl font-bold text-slate-100 mb-6">
                {editingTemplate ? 'Edit Workflow Template' : 'Create Workflow Template'}
              </h2>

              <form onSubmit={handleSubmit} className="space-y-6">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    Template Name *
                  </label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded text-slate-100"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    Description
                  </label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded text-slate-100"
                    rows={2}
                  />
                </div>

                <div className="flex items-center gap-3 p-4 bg-slate-700/50 rounded border border-slate-600">
                  <input
                    type="checkbox"
                    id="strictFlow"
                    checked={formData.strictFlow !== false}
                    onChange={(e) => setFormData({ ...formData, strictFlow: e.target.checked })}
                    className="w-4 h-4 text-cyan-600 bg-slate-700 border-slate-600 rounded focus:ring-cyan-500"
                  />
                  <label htmlFor="strictFlow" className="text-sm text-slate-300 cursor-pointer">
                    <span className="font-medium">Strict Flow</span>
                    <span className="ml-2 text-xs text-slate-400">
                      (If enabled, users must follow workflow sequence. No skipping levels allowed.)
                    </span>
                  </label>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-4">
                    <label className="block text-sm font-medium text-slate-300">
                      Workflow Levels
                    </label>
                    <button
                      type="button"
                      onClick={addStage}
                      className="px-3 py-1 bg-cyan-500 hover:bg-cyan-600 text-white rounded text-sm"
                    >
                      + Add Level
                    </button>
                  </div>

                  <div className="space-y-4">
                    {formData.stages.map((stage, index) => (
                      <div
                        key={index}
                        className="bg-slate-700/50 rounded-lg p-4 border border-slate-600"
                      >
                        <div className="flex justify-between items-start mb-3">
                          <span className="font-semibold text-cyan-400">
                            Level {stage.order}
                          </span>
                          {formData.stages.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeStage(index)}
                              className="text-rose-400 hover:text-rose-300 text-sm"
                            >
                              Remove
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-xs text-slate-400 mb-1">
                              Stage Name *
                            </label>
                            <input
                              type="text"
                              value={stage.name}
                              onChange={(e) => updateStage(index, 'name', e.target.value)}
                              className="w-full px-2 py-1 bg-slate-800 border border-slate-600 rounded text-slate-100 text-sm"
                              required
                            />
                          </div>

                          <div className="flex items-center gap-4">
                            <label className="flex items-center gap-2 text-xs text-slate-300">
                              <input
                                type="checkbox"
                                checked={stage.canAccept}
                                onChange={(e) => updateStage(index, 'canAccept', e.target.checked)}
                                className="w-4 h-4"
                              />
                              Can Accept
                            </label>
                            <label className="flex items-center gap-2 text-xs text-slate-300">
                              <input
                                type="checkbox"
                                checked={stage.canIssue}
                                onChange={(e) => updateStage(index, 'canIssue', e.target.checked)}
                                className="w-4 h-4"
                              />
                              Can Issue
                            </label>
                          </div>

                          {/* Cheque Role - Always required for status mapping */}
                          <div className="md:col-span-2">
                            <label className="block text-xs text-slate-400 mb-1">
                              Cheque Role (for Status Mapping) *
                              <span className="ml-1 text-xs text-slate-500">
                                (Determines cheque status when it reaches this stage)
                              </span>
                            </label>
                            <select
                              value={stage.role || ''}
                              onChange={(e) => updateStage(index, 'role', e.target.value)}
                              className="w-full px-2 py-1 bg-slate-800 border border-slate-600 rounded text-slate-100 text-sm"
                              required
                            >
                              <option value="">Select Cheque Role</option>
                              <option value="creator">Creator - Creates/prints cheques (Status: PRINTED)</option>
                              <option value="director">Director - Signs cheques (Status: SIGNED)</option>
                              <option value="accounts">Accounts - Validates cheques (Status: PENDING_ACCOUNTS)</option>
                              <option value="approver">Approver - Approves/checks balance (Status: PENDING_APPROVER)</option>
                              <option value="reception">Reception - Handles vendor handovers (Status: WITH_RECEPTION)</option>
                            </select>
                            <p className="mt-1 text-xs text-slate-500">
                              This cheque role is separate from user roles. It only determines the status mapping for this workflow stage.
                            </p>
                          </div>

                          {/* User Assignment - Separate from cheque role */}
                          <div>
                            <label className="block text-xs text-slate-400 mb-1">
                              Assign User To This Stage
                            </label>
                            <select
                              value={stage.userId || ''}
                              onChange={(e) => updateStage(index, 'userId', e.target.value)}
                              className="w-full px-2 py-1 bg-slate-800 border border-slate-600 rounded text-slate-100 text-sm"
                            >
                              <option value="">No specific user (use role matching)</option>
                              {users.map((user) => (
                                <option key={user.id} value={user.id}>
                                  {user.name} ({user.email}) - System Role: {user.role}
                                </option>
                              ))}
                            </select>
                            <p className="mt-1 text-xs text-slate-500">
                              Optional: Assign a specific user. If not set, system will match users by their system role.
                            </p>
                          </div>

                          <div className="flex items-center gap-4">
                            <label className="flex items-center gap-2 text-xs text-slate-300">
                              <input
                                type="checkbox"
                                checked={stage.requiresOtp || false}
                                onChange={(e) => updateStage(index, 'requiresOtp', e.target.checked)}
                                className="w-4 h-4"
                              />
                              Requires OTP
                            </label>
                            <label className="flex items-center gap-2 text-xs text-slate-300">
                              <input
                                type="checkbox"
                                checked={stage.notifyVendor || false}
                                onChange={(e) => updateStage(index, 'notifyVendor', e.target.checked)}
                                className="w-4 h-4"
                              />
                              Notify Vendor
                            </label>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-slate-700">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 border border-slate-600 rounded text-slate-300 hover:bg-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-cyan-500 hover:bg-cyan-600 text-white rounded"
                  >
                    {editingTemplate ? 'Update Template' : 'Create Template'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ChequeWorkflowTemplates;

