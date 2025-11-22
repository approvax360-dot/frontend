import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../services/api';
import { useProjectStore } from '../stores/projectStore';
import ModernCalendar from '../components/shared/ModernCalendar';

interface User {
  id: string;
  name: string;
  email: string;
}

interface Department {
  id: string;
  name: string;
}

interface AgendaItem {
  itemNumber: number;
  title: string;
  description: string;
  category: 'discussion' | 'decision' | 'action_item' | 'information';
  actionRequired: boolean;
  assignedToId?: string;
  dueDate?: string;
  priority?: 'low' | 'medium' | 'high' | 'urgent';
  autoCreateTask: boolean;
  decision?: string;
  decisionMakerId?: string;
  decisionDate?: string;
  followUpRequired: boolean;
  followUpDate?: string;
}

interface Participant {
  userId?: string;
  role: 'attendee' | 'guest' | 'cc';
  name?: string;
  email?: string;
}

const CreateMOMPage = () => {
  const navigate = useNavigate();
  const { id: documentId } = useParams<{ id?: string }>();
  const isEditMode = !!documentId;
  const { projects, selectedProjectId } = useProjectStore();
  
  const [loading, setLoading] = useState(false);
  const [loadingDocument, setLoadingDocument] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [documentTypes, setDocumentTypes] = useState<any[]>([]);
  
  const [formData, setFormData] = useState({
    projectId: selectedProjectId || '',
    documentTypeId: '',
    departmentId: '', // Optional department tag
    title: '',
    meetingDate: '',
    meetingTime: '',
    meetingLocation: '',
    meetingDuration: '',
    summary: '',
    notes: '',
    conclusion: '',
  });

  const [participants, setParticipants] = useState<Participant[]>([]);
  const [agendaItems, setAgendaItems] = useState<AgendaItem[]>([]);
  const [newParticipant, setNewParticipant] = useState<Participant>({
    role: 'attendee',
  });
  const [newAgendaItem, setNewAgendaItem] = useState<Partial<AgendaItem>>({
    category: 'discussion',
    actionRequired: false,
    autoCreateTask: true,
    followUpRequired: false,
  });

  useEffect(() => {
    fetchData();
  }, []);

  // Load document data if editing
  useEffect(() => {
    if (isEditMode && documentId) {
      loadDocumentForEdit(documentId);
    }
  }, [documentId, isEditMode]);

  const fetchData = async () => {
    try {
      const [usersRes, typesRes, deptsRes] = await Promise.all([
        api.get('/users'),
        api.get('/documents/types'),
        api.get('/departments'),
      ]);
      setUsers(usersRes.data.filter((u: User) => u.active !== false));
      setDocumentTypes(typesRes.data);
      setDepartments(deptsRes.data);
      
      // Auto-select MOM type if available (only if not editing)
      if (!isEditMode) {
        const momType = typesRes.data.find((t: any) => t.name === 'MOM');
        if (momType) {
          setFormData((prev) => ({ ...prev, documentTypeId: momType.id }));
        }
      }
    } catch (error) {
      console.error('Failed to fetch data:', error);
      // Set default MOM type if API fails
      setDocumentTypes([{ id: 'mom', name: 'MOM', displayName: 'Minutes of Meeting' }]);
    }
  };

  const loadDocumentForEdit = async (id: string) => {
    try {
      setLoadingDocument(true);
      const response = await api.get(`/documents/${id}`);
      const doc = response.data;
      
      // Check if document is draft and can be edited
      if (doc.status !== 'draft') {
        alert('Only draft documents can be edited');
        navigate('/documents');
        return;
      }
      
      // Populate form with document data
      setFormData({
        projectId: doc.projectId || '',
        documentTypeId: doc.documentTypeId || '',
        departmentId: doc.departmentId || '',
        title: doc.title || '',
        meetingDate: doc.meetingDate ? new Date(doc.meetingDate).toISOString().split('T')[0] : '',
        meetingTime: doc.meetingTime || '',
        meetingLocation: doc.meetingLocation || '',
        meetingDuration: doc.meetingDuration || '',
        summary: doc.summary || '',
        notes: doc.notes || '',
        conclusion: doc.conclusion || '',
      });
      
      // Load participants
      if (doc.participants) {
        setParticipants(doc.participants.map((p: any) => ({
          userId: p.userId || undefined,
          role: p.role || 'attendee',
          name: p.name || undefined,
          email: p.email || undefined,
        })));
      }
      
      // Load agenda items
      if (doc.agendaItems) {
        setAgendaItems(doc.agendaItems.map((item: any) => ({
          itemNumber: item.itemNumber || 0,
          title: item.title || '',
          description: item.description || '',
          category: (item.category as any) || 'discussion',
          actionRequired: item.actionRequired || false,
          assignedToId: item.assignedToId || undefined,
          dueDate: item.dueDate ? new Date(item.dueDate).toISOString().split('T')[0] : undefined,
          priority: item.priority || undefined,
          autoCreateTask: item.autoCreateTask !== undefined ? item.autoCreateTask : true,
          decision: item.decision || undefined,
          decisionMakerId: item.decisionMakerId || undefined,
          decisionDate: item.decisionDate ? new Date(item.decisionDate).toISOString().split('T')[0] : undefined,
          followUpRequired: item.followUpRequired || false,
          followUpDate: item.followUpDate ? new Date(item.followUpDate).toISOString().split('T')[0] : undefined,
        })));
      }
    } catch (error) {
      console.error('Failed to load document:', error);
      alert('Failed to load document for editing');
      navigate('/documents');
    } finally {
      setLoadingDocument(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const addParticipant = () => {
    // Validate: must have either userId OR both name and email
    if (!newParticipant.userId && (!newParticipant.name || !newParticipant.email)) {
      alert('Please select a user or enter both name and email for external participant');
      return;
    }

    // Add participant
    setParticipants([...participants, { ...newParticipant }]);
    
    // Clear all fields properly
    setNewParticipant({
      role: 'attendee',
      userId: undefined,
      name: undefined,
      email: undefined,
    });
  };

  const removeParticipant = (index: number) => {
    setParticipants(participants.filter((_, i) => i !== index));
  };

  const addAgendaItem = () => {
    if (newAgendaItem.title) {
      const item: AgendaItem = {
        itemNumber: agendaItems.length + 1,
        title: newAgendaItem.title || '',
        description: newAgendaItem.description || '',
        category: (newAgendaItem.category as any) || 'discussion',
        actionRequired: newAgendaItem.actionRequired || false,
        assignedToId: newAgendaItem.assignedToId,
        dueDate: newAgendaItem.dueDate,
        priority: newAgendaItem.priority,
        autoCreateTask: newAgendaItem.autoCreateTask !== false,
        decision: newAgendaItem.decision,
        decisionMakerId: newAgendaItem.decisionMakerId,
        decisionDate: newAgendaItem.decisionDate,
        followUpRequired: newAgendaItem.followUpRequired || false,
        followUpDate: newAgendaItem.followUpDate,
      };
      setAgendaItems([...agendaItems, item]);
      setNewAgendaItem({
        category: 'discussion',
        actionRequired: false,
        autoCreateTask: true,
        followUpRequired: false,
      });
    }
  };

  const removeAgendaItem = (index: number) => {
    setAgendaItems(agendaItems.filter((_, i) => i !== index).map((item, idx) => ({
      ...item,
      itemNumber: idx + 1,
    })));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.projectId || !formData.documentTypeId || !formData.title) {
      alert('Please fill in all required fields (Project, Document Type, and Title)');
      return;
    }

    if (participants.length === 0) {
      alert('Please add at least one participant');
      return;
    }

    if (agendaItems.length === 0) {
      alert('Please add at least one agenda item');
      return;
    }

    setLoading(true);
    try {
      // Get the MOM document type ID
      let documentTypeId = formData.documentTypeId;
      if (!documentTypeId && documentTypes.length > 0) {
        const momType = documentTypes.find((t: any) => t.name === 'MOM');
        if (momType) {
          documentTypeId = momType.id;
        }
      }
      
      if (!documentTypeId) {
        alert('MOM document type not found. Please contact administrator.');
        setLoading(false);
        return;
      }

      const payload = {
        projectId: formData.projectId,
        documentTypeId,
        departmentId: formData.departmentId || undefined,
        title: formData.title,
        meetingDate: formData.meetingDate || undefined,
        meetingTime: formData.meetingTime || undefined,
        meetingLocation: formData.meetingLocation || undefined,
        meetingDuration: formData.meetingDuration || undefined,
        summary: formData.summary || undefined,
        notes: formData.notes || undefined,
        conclusion: formData.conclusion || undefined,
        participants,
        agendaItems: agendaItems.map((item) => ({
          title: item.title,
          description: item.description,
          category: item.category,
          actionRequired: item.actionRequired,
          assignedToId: item.assignedToId || undefined,
          dueDate: item.dueDate || undefined,
          status: 'open',
          priority: item.priority || undefined,
          autoCreateTask: item.autoCreateTask,
          decision: item.decision || undefined,
          decisionMakerId: item.decisionMakerId || undefined,
          decisionDate: item.decisionDate || undefined,
          followUpRequired: item.followUpRequired,
          followUpDate: item.followUpDate || undefined,
        })),
      };

      if (isEditMode && documentId) {
        // Update existing document
        await api.put(`/documents/${documentId}`, payload);
        navigate(`/documents?projectId=${formData.projectId}&typeId=${documentTypeId}`);
      } else {
        // Create new document
        const response = await api.post('/documents', payload);
        navigate(`/documents?projectId=${formData.projectId}&typeId=${documentTypeId}`);
      }
    } catch (error: any) {
      console.error('Failed to create MOM:', error);
      alert(error.response?.data?.error || 'Failed to create MOM. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex h-full flex-col bg-slate-50 dark:bg-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md shadow-sm dark:border-slate-800/80 dark:bg-slate-900/95">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between px-4 py-4 sm:px-6">
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-400 dark:text-slate-500">
              Create Document
            </p>
            <h1 className="mt-0.5 text-xl font-semibold text-slate-900 dark:text-slate-100">
              Minutes of Meeting
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="inline-flex items-center rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition-all duration-150 hover:bg-slate-50 hover:border-slate-400 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-slate-400 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:border-slate-600"
              disabled={loading}
            >
              Cancel
            </button>
            <button
              form="mom-create-form"
              type="submit"
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:bg-indigo-700 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={loading}
            >
              {loading && (
                <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
              )}
              {loading ? (isEditMode ? 'Updating…' : 'Creating…') : (isEditMode ? 'Update Draft' : 'Save Draft')}
            </button>
          </div>
        </div>
      </header>

      {loadingDocument ? (
        <div className="flex items-center justify-center py-12">
          <div className="text-slate-600 dark:text-slate-400">Loading document...</div>
        </div>
      ) : (
      <form id="mom-create-form" onSubmit={handleSubmit} className="mx-auto w-full max-w-6xl flex-1 overflow-y-auto px-4 py-6 sm:px-6">
        <div className="space-y-6">
          {/* Project & Organization */}
          <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-800">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
              Project & Organization
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Project *
                </label>
                <select
                  name="projectId"
                  value={formData.projectId}
                  onChange={handleInputChange}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-700"
                  required
                >
                  <option value="">Select a project</option>
                  {projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Department (Optional)
                </label>
                <select
                  name="departmentId"
                  value={formData.departmentId}
                  onChange={handleInputChange}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-700"
                >
                  <option value="">No department</option>
                  {departments.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {dept.name}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-slate-500">Tag this document with a department for filtering</p>
              </div>
            </div>
          </div>

          {/* Meeting Information */}
          <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-800">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
              Meeting Information
            </h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Title *
                </label>
                <input
                  type="text"
                  name="title"
                  value={formData.title}
                  onChange={handleInputChange}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-700"
                  placeholder="e.g., Weekly Marketing Review"
                  required
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Meeting Date
                  </label>
                  <ModernCalendar
                    value={formData.meetingDate ? new Date(formData.meetingDate) : undefined}
                    onChange={(date) => {
                      if (date) {
                        const dateStr = date.toISOString().split('T')[0];
                        setFormData((prev) => ({ ...prev, meetingDate: dateStr }));
                      }
                    }}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Meeting Time
                  </label>
                  <input
                    type="time"
                    name="meetingTime"
                    value={formData.meetingTime}
                    onChange={handleInputChange}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-700"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Location
                  </label>
                  <input
                    type="text"
                    name="meetingLocation"
                    value={formData.meetingLocation}
                    onChange={handleInputChange}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-700"
                    placeholder="e.g., Conference Room A / Virtual"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Duration
                  </label>
                  <input
                    type="text"
                    name="meetingDuration"
                    value={formData.meetingDuration}
                    onChange={handleInputChange}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-700"
                    placeholder="e.g., 2 hours"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Participants */}
          <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-800">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
              Participants *
            </h2>
            <div className="space-y-4">
              <div className="flex gap-2">
                <select
                  value={newParticipant.role}
                  onChange={(e) => setNewParticipant({ ...newParticipant, role: e.target.value as any })}
                  className="rounded-md border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-700"
                >
                  <option value="attendee">Attendee</option>
                  <option value="guest">Guest</option>
                  <option value="cc">CC</option>
                </select>
                <select
                  value={newParticipant.userId || ''}
                  onChange={(e) => setNewParticipant({ ...newParticipant, userId: e.target.value || undefined, name: undefined, email: undefined })}
                  className="flex-1 rounded-md border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-700"
                >
                  <option value="">Select user (or enter external)</option>
                  {users.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.name} ({user.email})
                    </option>
                  ))}
                </select>
                {!newParticipant.userId && (
                  <>
                    <input
                      type="text"
                      placeholder="Name"
                      value={newParticipant.name || ''}
                      onChange={(e) => setNewParticipant({ ...newParticipant, name: e.target.value })}
                      className="flex-1 rounded-md border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-700"
                    />
                    <input
                      type="email"
                      placeholder="Email"
                      value={newParticipant.email || ''}
                      onChange={(e) => setNewParticipant({ ...newParticipant, email: e.target.value })}
                      className="flex-1 rounded-md border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-700"
                    />
                  </>
                )}
                <button
                  type="button"
                  onClick={addParticipant}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
                >
                  Add
                </button>
              </div>
              {participants.length > 0 && (
                <div className="space-y-2">
                  {participants.map((p, index) => {
                    const user = p.userId ? users.find((u) => u.id === p.userId) : null;
                    return (
                      <div key={index} className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2 dark:border-slate-700">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-slate-500">{p.role.toUpperCase()}</span>
                          <span className="text-sm text-slate-900 dark:text-slate-100">
                            {user ? `${user.name} (${user.email})` : `${p.name} (${p.email})`}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeParticipant(index)}
                          className="text-red-600 hover:text-red-700"
                        >
                          Remove
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Executive Summary */}
          <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-800">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
              Executive Summary
            </h2>
            <textarea
              name="summary"
              value={formData.summary}
              onChange={handleInputChange}
              rows={4}
              maxLength={2000}
              className="w-full rounded-md border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-700"
              placeholder="Brief overview of the meeting..."
            />
            <p className="mt-1 text-xs text-slate-500">
              {formData.summary.length}/2000 characters
            </p>
          </div>

          {/* Agenda Items */}
          <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-800">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
              Agenda Items *
            </h2>
            <div className="space-y-4">
              {/* Add New Agenda Item */}
              <div className="rounded-md border border-slate-200 p-4 dark:border-slate-700">
                <div className="space-y-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      placeholder="Agenda Item Title *"
                      value={newAgendaItem.title || ''}
                      onChange={(e) => setNewAgendaItem({ ...newAgendaItem, title: e.target.value })}
                      className="rounded-md border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-700"
                    />
                    <select
                      value={newAgendaItem.category || 'discussion'}
                      onChange={(e) => setNewAgendaItem({ ...newAgendaItem, category: e.target.value as any })}
                      className="rounded-md border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-700"
                    >
                      <option value="discussion">Discussion</option>
                      <option value="decision">Decision</option>
                      <option value="action_item">Action Item</option>
                      <option value="information">Information</option>
                    </select>
                  </div>
                  <textarea
                    placeholder="Description"
                    value={newAgendaItem.description || ''}
                    onChange={(e) => setNewAgendaItem({ ...newAgendaItem, description: e.target.value })}
                    rows={2}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-700"
                  />
                  <div className="flex items-center gap-4">
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={newAgendaItem.actionRequired || false}
                        onChange={(e) => setNewAgendaItem({ ...newAgendaItem, actionRequired: e.target.checked })}
                        className="rounded border-slate-300"
                      />
                      <span className="text-sm text-slate-700 dark:text-slate-300">Action Required</span>
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={newAgendaItem.autoCreateTask !== false}
                        onChange={(e) => setNewAgendaItem({ ...newAgendaItem, autoCreateTask: e.target.checked })}
                        className="rounded border-slate-300"
                        disabled={!newAgendaItem.actionRequired}
                      />
                      <span className="text-sm text-slate-700 dark:text-slate-300">Auto-create Task</span>
                    </label>
                  </div>
                  {newAgendaItem.actionRequired && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <select
                        value={newAgendaItem.assignedToId || ''}
                        onChange={(e) => setNewAgendaItem({ ...newAgendaItem, assignedToId: e.target.value || undefined })}
                        className="rounded-md border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-700"
                      >
                        <option value="">Assign To</option>
                        {users.map((user) => (
                          <option key={user.id} value={user.id}>
                            {user.name}
                          </option>
                        ))}
                      </select>
                      <input
                        type="date"
                        value={newAgendaItem.dueDate || ''}
                        onChange={(e) => setNewAgendaItem({ ...newAgendaItem, dueDate: e.target.value || undefined })}
                        className="rounded-md border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-700"
                        placeholder="Due Date"
                      />
                      <select
                        value={newAgendaItem.priority || ''}
                        onChange={(e) => setNewAgendaItem({ ...newAgendaItem, priority: e.target.value as any || undefined })}
                        className="rounded-md border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-700"
                      >
                        <option value="">Priority</option>
                        <option value="low">Low</option>
                        <option value="medium">Medium</option>
                        <option value="high">High</option>
                        <option value="urgent">Urgent</option>
                      </select>
                    </div>
                  )}
                  {(newAgendaItem.category === 'decision' || newAgendaItem.category === 'action_item') && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <input
                        type="text"
                        placeholder="Decision (if applicable)"
                        value={newAgendaItem.decision || ''}
                        onChange={(e) => setNewAgendaItem({ ...newAgendaItem, decision: e.target.value || undefined })}
                        className="rounded-md border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-700"
                      />
                      <select
                        value={newAgendaItem.decisionMakerId || ''}
                        onChange={(e) => setNewAgendaItem({ ...newAgendaItem, decisionMakerId: e.target.value || undefined })}
                        className="rounded-md border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-700"
                      >
                        <option value="">Decision Maker</option>
                        {users.map((user) => (
                          <option key={user.id} value={user.id}>
                            {user.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={addAgendaItem}
                    className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
                  >
                    Add Agenda Item
                  </button>
                </div>
              </div>

              {/* Existing Agenda Items */}
              {agendaItems.length > 0 && (
                <div className="space-y-3">
                  {agendaItems.map((item, index) => (
                    <div key={index} className="rounded-md border border-slate-200 p-4 dark:border-slate-700">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                              #{item.itemNumber} {item.title}
                            </span>
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                              {item.category}
                            </span>
                          </div>
                          {item.description && (
                            <p className="text-sm text-slate-600 dark:text-slate-400 mb-2">{item.description}</p>
                          )}
                          {item.actionRequired && (
                            <div className="mt-2 space-y-1">
                              {item.assignedToId && (
                                <p className="text-xs text-slate-500">
                                  Assignee: {users.find((u) => u.id === item.assignedToId)?.name}
                                </p>
                              )}
                              {item.dueDate && (
                                <p className="text-xs text-slate-500">Due: {item.dueDate}</p>
                              )}
                              {item.priority && (
                                <p className="text-xs text-slate-500">Priority: {item.priority}</p>
                              )}
                              {item.autoCreateTask && (
                                <p className="text-xs text-indigo-600">✓ Task will be created automatically</p>
                              )}
                            </div>
                          )}
                          {item.decision && (
                            <p className="text-xs text-slate-500 mt-2">
                              Decision: {item.decision}
                              {item.decisionMakerId && ` (by ${users.find((u) => u.id === item.decisionMakerId)?.name})`}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => removeAgendaItem(index)}
                          className="ml-4 text-red-600 hover:text-red-700"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Additional Notes */}
          <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-800">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
              Additional Notes
            </h2>
            <textarea
              name="notes"
              value={formData.notes}
              onChange={handleInputChange}
              rows={4}
              className="w-full rounded-md border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-700"
              placeholder="Any additional observations or context..."
            />
          </div>

          {/* Conclusion */}
          <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-800">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
              Conclusion
            </h2>
            <textarea
              name="conclusion"
              value={formData.conclusion}
              onChange={handleInputChange}
              rows={4}
              className="w-full rounded-md border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-700"
              placeholder="Meeting conclusion and next steps..."
            />
          </div>
        </div>
      </form>
      )}
    </div>
  );
};

export default CreateMOMPage;

