import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import ReactQuill from 'react-quill';
import 'react-quill/dist/quill.snow.css';
import api from '../../services/api';
import ModernCalendar from '../../components/shared/ModernCalendar';

interface User {
  id: string;
  name: string;
  email: string;
  role?: string;
}

interface Department {
  id: string;
  name: string;
}

const INFORMATION_TYPES = [
  { value: 'announcement', label: '📢 Announcement', color: 'blue' },
  { value: 'policy_update', label: '⚠️ Policy Update', color: 'amber' },
  { value: 'operational_instruction', label: '🛠 Operational Instruction', color: 'indigo' },
  { value: 'urgent_notice', label: '🚨 Urgent Notice', color: 'red' },
  { value: 'reference_fyi', label: '📄 Reference / FYI', color: 'slate' },
] as const;

const TARGET_AUDIENCE_OPTIONS = [
  { value: 'specific_persons', label: '👤 Specific Person(s)', icon: '👤' },
  { value: 'group_role', label: '👥 Group / Role', icon: '👥' },
  { value: 'department', label: '🏢 Department', icon: '🏢' },
  { value: 'entire_organisation', label: '🌐 Entire Organisation', icon: '🌐' },
] as const;

const CreateInfoDesk = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id?: string }>();
  const isEditMode = !!id;

  const [loading, setLoading] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [roles, setRoles] = useState<string[]>([]);

  const [formData, setFormData] = useState({
    // Section A - Header
    title: '',
    informationType: 'announcement' as typeof INFORMATION_TYPES[number]['value'],

    // Section B - Target Audience
    targetAudience: 'entire_organisation' as typeof TARGET_AUDIENCE_OPTIONS[number]['value'],
    selectedUserIds: [] as string[],
    selectedRoleIds: [] as string[],
    selectedDepartmentIds: [] as string[],

    // Section C - Content
    content: '',

    // Section D - Action Controls
    acknowledgmentRequired: 'optional' as 'mandatory' | 'optional' | 'none',
    acknowledgeBy: null as Date | null,
    autoReminderEnabled: false,
    autoReminderInterval: 24 as number | null,

    // Section E - Contact Me
    contactUserId: '',
    contactDepartmentId: '',
    contactNote: '',

    // Section F - Visibility & Control
    editableAfterPublish: false,
    pinned: false,
    expiryDate: null as Date | null,
  });

  const [attachments, setAttachments] = useState<File[]>([]);
  const [recipientCount, setRecipientCount] = useState(0);

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    if (isEditMode && id) {
      loadItemForEdit(id);
    }
  }, [id, isEditMode]);

  useEffect(() => {
    calculateRecipientCount();
  }, [
    formData.targetAudience,
    formData.selectedUserIds,
    formData.selectedRoleIds,
    formData.selectedDepartmentIds,
  ]);

  const fetchData = async () => {
    try {
      const [usersRes, departmentsRes] = await Promise.all([
        api.get('/users'),
        api.get('/departments'),
      ]);

      setUsers(usersRes.data || []);
      setDepartments(departmentsRes.data || []);

      // Extract unique roles
      const uniqueRoles = Array.from(
        new Set(usersRes.data?.map((u: User) => u.role).filter(Boolean) || [])
      ) as string[];
      setRoles(uniqueRoles);
    } catch (error) {
      console.error('Failed to fetch data:', error);
    }
  };

  const loadItemForEdit = async (itemId: string) => {
    try {
      const response = await api.infodesk.getItem(itemId);
      const item = response.data;

      setFormData({
        title: item.title || '',
        informationType: item.informationType || 'announcement',
        targetAudience: item.targetAudience || 'entire_organisation',
        selectedUserIds: item.targetUserIds || [],
        selectedRoleIds: item.targetRoleIds || [],
        selectedDepartmentIds: item.targetDepartmentIds || [],
        content: item.content || '',
        acknowledgmentRequired: item.acknowledgmentRequired || 'optional',
        acknowledgeBy: item.acknowledgeBy ? new Date(item.acknowledgeBy) : null,
        autoReminderEnabled: item.autoReminderEnabled || false,
        autoReminderInterval: item.autoReminderInterval || 24,
        contactUserId: item.contactUserId || '',
        contactDepartmentId: item.contactDepartmentId || '',
        contactNote: item.contactNote || '',
        editableAfterPublish: item.editableAfterPublish || false,
        pinned: item.pinned || false,
        expiryDate: item.expiryDate ? new Date(item.expiryDate) : null,
      });
    } catch (error) {
      console.error('Failed to load item:', error);
      alert('Failed to load InfoDesk item');
      navigate('/infodesk');
    }
  };

  const calculateRecipientCount = async () => {
    try {
      // This is a simplified calculation - in production, you'd call a backend endpoint
      let count = 0;

      if (formData.targetAudience === 'entire_organisation') {
        count = users.length;
      } else if (formData.targetAudience === 'specific_persons') {
        count = formData.selectedUserIds.length;
      } else if (formData.targetAudience === 'group_role') {
        count = users.filter((u) =>
          formData.selectedRoleIds.includes(u.role || '')
        ).length;
      } else if (formData.targetAudience === 'department') {
        count = users.filter((u) =>
          formData.selectedDepartmentIds.some((deptId) => {
            // Check if user's department matches
            return departments.find((d) => d.id === deptId)?.id === u.id;
          })
        ).length;
      }

      setRecipientCount(count);
    } catch (error) {
      console.error('Failed to calculate recipient count:', error);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setAttachments([...attachments, ...Array.from(e.target.files)]);
    }
  };

  const removeAttachment = (index: number) => {
    setAttachments(attachments.filter((_, i) => i !== index));
  };

  const handleSaveDraft = async () => {
    try {
      setLoading(true);
      const payload = {
        ...formData,
        acknowledgeBy: formData.acknowledgeBy?.toISOString() || null,
        expiryDate: formData.expiryDate?.toISOString() || null,
        targetUserIds: formData.targetAudience === 'entire_organisation' ? [] : formData.selectedUserIds,
        targetRoleIds: formData.targetAudience === 'entire_organisation' ? [] : formData.selectedRoleIds,
        targetDepartmentIds: formData.targetAudience === 'entire_organisation' ? [] : formData.selectedDepartmentIds,
        attachments: [], // Will be handled via separate upload endpoint
      };

      if (isEditMode && id) {
        await api.infodesk.update(id, payload);
      } else {
        await api.infodesk.create(payload);
      }

      alert('Draft saved successfully');
      navigate('/infodesk');
    } catch (error: any) {
      console.error('Failed to save draft:', error);
      alert(error.response?.data?.error || 'Failed to save draft');
    } finally {
      setLoading(false);
    }
  };

  const handlePublish = async () => {
    if (!formData.title || !formData.content) {
      alert('Title and content are required');
      return;
    }

    if (formData.acknowledgmentRequired === 'mandatory' && !formData.acknowledgeBy) {
      alert('Acknowledge By date is required when acknowledgment is mandatory');
      return;
    }

    if (recipientCount === 0) {
      alert('Please select at least one recipient');
      return;
    }

    if (!confirm(`This will be sent to ${recipientCount} users. Continue?`)) {
      return;
    }

    try {
      setLoading(true);
      const payload = {
        ...formData,
        acknowledgeBy: formData.acknowledgeBy?.toISOString() || null,
        expiryDate: formData.expiryDate?.toISOString() || null,
        targetUserIds: formData.targetAudience === 'entire_organisation' ? [] : formData.selectedUserIds,
        targetRoleIds: formData.targetAudience === 'entire_organisation' ? [] : formData.selectedRoleIds,
        targetDepartmentIds: formData.targetAudience === 'entire_organisation' ? [] : formData.selectedDepartmentIds,
        attachments: [], // Will be handled via separate upload endpoint
      };

      let itemId = id;
      if (!isEditMode) {
        const createRes = await api.infodesk.create(payload);
        itemId = createRes.data.id;
      } else {
        await api.infodesk.update(id!, payload);
      }

      await api.infodesk.publish(itemId!);
      alert('InfoDesk item published successfully');
      navigate('/infodesk');
    } catch (error: any) {
      console.error('Failed to publish:', error);
      alert(error.response?.data?.error || 'Failed to publish InfoDesk item');
    } finally {
      setLoading(false);
    }
  };

  const toggleUserSelection = (userId: string) => {
    setFormData((prev) => ({
      ...prev,
      selectedUserIds: prev.selectedUserIds.includes(userId)
        ? prev.selectedUserIds.filter((id) => id !== userId)
        : [...prev.selectedUserIds, userId],
    }));
  };

  const toggleRoleSelection = (role: string) => {
    setFormData((prev) => ({
      ...prev,
      selectedRoleIds: prev.selectedRoleIds.includes(role)
        ? prev.selectedRoleIds.filter((r) => r !== role)
        : [...prev.selectedRoleIds, role],
    }));
  };

  const toggleDepartmentSelection = (departmentId: string) => {
    setFormData((prev) => ({
      ...prev,
      selectedDepartmentIds: prev.selectedDepartmentIds.includes(departmentId)
        ? prev.selectedDepartmentIds.filter((id) => id !== departmentId)
        : [...prev.selectedDepartmentIds, departmentId],
    }));
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900">
      <div className="mx-auto max-w-5xl px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">
            {isEditMode ? 'Edit InfoDesk Item' : 'Create InfoDesk Item'}
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Share information with your organization with full acknowledgment tracking
          </p>
        </div>

        <div className="space-y-6">
          {/* Section A - Header */}
          <div className="rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-800">
            <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-slate-100">
              Section A — Header
            </h2>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Title <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="e.g., New Attendance Policy – Effective 1st Oct"
                  className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Information Type <span className="text-red-500">*</span>
                </label>
                <select
                  value={formData.informationType}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      informationType: e.target.value as typeof formData.informationType,
                    })
                  }
                  className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
                >
                  {INFORMATION_TYPES.map((type) => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Section B - Target Audience */}
          <div className="rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-800">
            <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-slate-100">
              Section B — Target Audience
            </h2>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Select Audience Type
                </label>
                <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {TARGET_AUDIENCE_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => {
                        setFormData({ ...formData, targetAudience: option.value });
                        // Clear selections when switching to entire_organisation
                        if (option.value === 'entire_organisation') {
                          setFormData((prev) => ({
                            ...prev,
                            selectedUserIds: [],
                            selectedRoleIds: [],
                            selectedDepartmentIds: [],
                          }));
                        }
                      }}
                      className={`rounded-lg border-2 p-3 text-left transition ${
                        formData.targetAudience === option.value
                          ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20'
                          : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:hover:border-slate-600'
                      }`}
                    >
                      <div className="text-2xl">{option.icon}</div>
                      <div className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                        {option.label.split(' ').slice(1).join(' ')}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Specific Persons Selection */}
              {formData.targetAudience === 'specific_persons' && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-900">
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Select Users
                  </label>
                  <div className="mt-2 max-h-48 space-y-2 overflow-y-auto">
                    {users.map((user) => (
                      <label
                        key={user.id}
                        className="flex items-center space-x-2 rounded p-2 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <input
                          type="checkbox"
                          checked={formData.selectedUserIds.includes(user.id)}
                          onChange={() => toggleUserSelection(user.id)}
                          className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span className="text-sm text-slate-900 dark:text-slate-100">
                          {user.name} ({user.email})
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {/* Group/Role Selection */}
              {formData.targetAudience === 'group_role' && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-900">
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Select Roles
                  </label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {roles.map((role) => (
                      <button
                        key={role}
                        type="button"
                        onClick={() => toggleRoleSelection(role)}
                        className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                          formData.selectedRoleIds.includes(role)
                            ? 'bg-indigo-600 text-white'
                            : 'bg-white text-slate-700 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                        }`}
                      >
                        {role}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Department Selection */}
              {formData.targetAudience === 'department' && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-900">
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Select Departments
                  </label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {departments.map((dept) => (
                      <button
                        key={dept.id}
                        type="button"
                        onClick={() => toggleDepartmentSelection(dept.id)}
                        className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                          formData.selectedDepartmentIds.includes(dept.id)
                            ? 'bg-indigo-600 text-white'
                            : 'bg-white text-slate-700 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                        }`}
                      >
                        {dept.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Audience Preview */}
              <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-4 dark:border-indigo-800 dark:bg-indigo-900/20">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-indigo-900 dark:text-indigo-100">
                    Audience Preview
                  </span>
                  <span className="text-lg font-bold text-indigo-600 dark:text-indigo-400">
                    {recipientCount} users
                  </span>
                </div>
                <p className="mt-1 text-xs text-indigo-700 dark:text-indigo-300">
                  This will be sent to {recipientCount} users
                </p>
              </div>
            </div>
          </div>

          {/* Section C - Content Body */}
          <div className="rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-800">
            <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-slate-100">
              Section C — Content Body
            </h2>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Content <span className="text-red-500">*</span>
                </label>
                <div className="mt-1 [&_.ql-container]:rounded-md [&_.ql-toolbar]:rounded-t-md [&_.ql-container]:rounded-t-none">
                  <ReactQuill
                    theme="snow"
                    value={formData.content}
                    onChange={(value) => setFormData({ ...formData, content: value })}
                    placeholder="Enter your information content here..."
                    modules={{
                      toolbar: [
                        [{ 'header': [1, 2, 3, false] }],
                        ['bold', 'italic', 'underline', 'strike'],
                        [{ 'list': 'ordered'}, { 'list': 'bullet' }],
                        ['link'],
                        [{ 'color': [] }, { 'background': [] }],
                        ['clean']
                      ],
                    }}
                    style={{ minHeight: '200px' }}
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Attachments
                </label>
                <input
                  type="file"
                  multiple
                  onChange={handleFileUpload}
                  className="mt-1 block w-full text-sm text-slate-500 file:mr-4 file:rounded-md file:border-0 file:bg-indigo-50 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-indigo-700 hover:file:bg-indigo-100 dark:file:bg-indigo-900/20 dark:file:text-indigo-300"
                />
                {attachments.length > 0 && (
                  <div className="mt-2 space-y-1">
                    {attachments.map((file, index) => (
                      <div
                        key={index}
                        className="flex items-center justify-between rounded bg-slate-100 px-3 py-2 dark:bg-slate-700"
                      >
                        <span className="text-sm text-slate-900 dark:text-slate-100">
                          {file.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeAttachment(index)}
                          className="text-red-600 hover:text-red-700"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Section D - Action Controls */}
          <div className="rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-800">
            <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-slate-100">
              Section D — Action Controls
            </h2>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Acknowledgement Required
                </label>
                <select
                  value={formData.acknowledgmentRequired}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      acknowledgmentRequired: e.target.value as 'mandatory' | 'optional' | 'none',
                    })
                  }
                  className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
                >
                  <option value="none">None</option>
                  <option value="optional">Optional</option>
                  <option value="mandatory">Mandatory</option>
                </select>
              </div>

              {formData.acknowledgmentRequired !== 'none' && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                      Acknowledge By
                      {formData.acknowledgmentRequired === 'mandatory' && (
                        <span className="text-red-500">*</span>
                      )}
                    </label>
                    <ModernCalendar
                      value={formData.acknowledgeBy}
                      onChange={(date) => setFormData({ ...formData, acknowledgeBy: date })}
                      placeholder="Select date and time"
                    />
                  </div>

                  <div className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      id="autoReminder"
                      checked={formData.autoReminderEnabled}
                      onChange={(e) =>
                        setFormData({ ...formData, autoReminderEnabled: e.target.checked })
                      }
                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <label
                      htmlFor="autoReminder"
                      className="text-sm font-medium text-slate-700 dark:text-slate-300"
                    >
                      Auto Reminder
                    </label>
                  </div>

                  {formData.autoReminderEnabled && (
                    <div>
                      <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                        Reminder Interval (hours)
                      </label>
                      <select
                        value={formData.autoReminderInterval || 24}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            autoReminderInterval: parseInt(e.target.value),
                          })
                        }
                        className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
                      >
                        <option value={24}>T+24 hrs</option>
                        <option value={48}>T+48 hrs</option>
                        <option value={72}>T+72 hrs</option>
                      </select>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Section E - Contact Me */}
          <div className="rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-800">
            <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-slate-100">
              Section E — Contact Me
            </h2>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Contact for Clarification
                </label>
                <div className="mt-2 space-y-2">
                  <select
                    value={formData.contactUserId}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        contactUserId: e.target.value,
                        contactDepartmentId: '',
                      })
                    }
                    className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
                  >
                    <option value="">Select Person (Default: Sender)</option>
                    {users.map((user) => (
                      <option key={user.id} value={user.id}>
                        {user.name} ({user.email})
                      </option>
                    ))}
                  </select>

                  <div className="text-center text-sm text-slate-500 dark:text-slate-400">OR</div>

                  <select
                    value={formData.contactDepartmentId}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        contactDepartmentId: e.target.value,
                        contactUserId: '',
                      })
                    }
                    className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
                  >
                    <option value="">Select Department</option>
                    {departments.map((dept) => (
                      <option key={dept.id} value={dept.id}>
                        {dept.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Contact Note (Optional)
                </label>
                <input
                  type="text"
                  value={formData.contactNote}
                  onChange={(e) => setFormData({ ...formData, contactNote: e.target.value })}
                  placeholder="e.g., For payroll-related queries only"
                  className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
                />
              </div>
            </div>
          </div>

          {/* Section F - Visibility & Control */}
          <div className="rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-800">
            <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-slate-100">
              Section F — Visibility & Control
            </h2>

            <div className="space-y-4">
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="editableAfterPublish"
                  checked={formData.editableAfterPublish}
                  onChange={(e) =>
                    setFormData({ ...formData, editableAfterPublish: e.target.checked })
                  }
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <label
                  htmlFor="editableAfterPublish"
                  className="text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Editable After Publish
                </label>
              </div>

              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="pinned"
                  checked={formData.pinned}
                  onChange={(e) => setFormData({ ...formData, pinned: e.target.checked })}
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <label
                  htmlFor="pinned"
                  className="text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Pin to Top (Urgent visibility)
                </label>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Expiry Date (Optional)
                </label>
                <ModernCalendar
                  value={formData.expiryDate}
                  onChange={(date) => setFormData({ ...formData, expiryDate: date })}
                  placeholder="Select expiry date"
                />
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Item will be auto-archived after this date
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Publish Bar (Sticky Footer) */}
        <div className="sticky bottom-0 mt-8 rounded-lg border border-slate-200 bg-white p-4 shadow-lg dark:border-slate-700 dark:bg-slate-800">
          <div className="flex items-center justify-between">
            <div className="text-sm text-slate-600 dark:text-slate-400">
              {recipientCount > 0 && (
                <span>Will be sent to {recipientCount} users</span>
              )}
            </div>
            <div className="flex space-x-3">
              <button
                type="button"
                onClick={() => navigate('/infodesk')}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveDraft}
                disabled={loading}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                {loading ? 'Saving...' : 'Save as Draft'}
              </button>
              <button
                type="button"
                onClick={handlePublish}
                disabled={loading || !formData.title || !formData.content}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? 'Publishing...' : 'Publish Info'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CreateInfoDesk;

