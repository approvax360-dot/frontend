import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../services/api';
import { useProjectStore } from '../stores/projectStore';
import ModernCalendar from '../components/shared/ModernCalendar';
import ParticipantInput from '../components/mom/ParticipantInput';
import AgendaItemsTable from '../components/mom/AgendaItemsTable';

interface User {
  id: string;
  name: string;
  email: string;
}

interface Department {
  id: string;
  name: string;
  isDiscontinued?: boolean;
}

interface AgendaItem {
  id?: string;
  itemNumber: number | string; // Int in DB, but can be string in frontend
  displayNumber?: string; // Computed hierarchical display: "1", "1.1", "1.2", etc.
  title: string;
  description: string;
  category: 'discussion' | 'decision' | 'action_item' | 'information';
  parentAgendaItemId?: string;
  parentItemNumber?: string; // For frontend reference when creating
  assignedToId?: string;
  reportToId?: string;
  dueDate?: string;
  priority?: 'low' | 'medium' | 'high' | 'urgent';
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

  // Split participants into To and CC
  const [toParticipants, setToParticipants] = useState<Participant[]>([]);
  const [ccParticipants, setCcParticipants] = useState<Participant[]>([]);
  const [agendaItems, setAgendaItems] = useState<AgendaItem[]>([]);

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
      
      // Check if document can be edited (draft or changes_requested)
      if (doc.status !== 'draft' && doc.status !== 'changes_requested') {
        alert('Only draft documents or documents with changes requested can be edited');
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
      
      // Load participants - split into To and CC
      if (doc.participants) {
        const allParticipants = doc.participants.map((p: any) => ({
          userId: p.userId || undefined,
          role: p.role || 'attendee',
          name: p.name || undefined,
          email: p.email || undefined,
        }));
        setToParticipants(allParticipants.filter((p: Participant) => p.role === 'attendee'));
        setCcParticipants(allParticipants.filter((p: Participant) => p.role === 'cc'));
      }
      
      // Load agenda items (including action items)
      if (doc.agendaItems) {
        setAgendaItems(doc.agendaItems.map((item: any) => ({
          id: item.id,
          itemNumber: item.itemNumber || 0,
          displayNumber: item.displayNumber || String(item.itemNumber || ''),
          title: item.title || '',
          description: item.description || '',
          category: (item.category as any) || 'discussion',
          parentAgendaItemId: item.parentAgendaItemId || undefined,
          parentItemNumber: item.parentAgendaItem?.displayNumber || item.parentAgendaItem?.itemNumber || undefined,
          assignedToId: item.assignedToId || undefined,
          reportToId: item.reportToId || undefined,
          dueDate: item.dueDate ? new Date(item.dueDate).toISOString().split('T')[0] : undefined,
          priority: item.priority || undefined,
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


  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.projectId || !formData.documentTypeId || !formData.title) {
      alert('Please fill in all required fields (Project, Document Type, and Title)');
      return;
    }

    if (toParticipants.length === 0) {
      alert('Please add at least one participant in the To field');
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
        participants: [...toParticipants, ...ccParticipants],
        agendaItems: (() => {
          // Combine all items (agenda items + action items)
          // Action items will have parentItemNumber set
          return agendaItems.map((item) => ({
            title: item.title,
            description: item.description,
            category: item.category,
            parentItemNumber: item.parentItemNumber || undefined, // Frontend uses this to link
            assignedToId: item.assignedToId || undefined,
            reportToId: item.reportToId || undefined,
            dueDate: item.dueDate || undefined,
            status: 'open',
            priority: item.priority || undefined,
            decision: item.decision || undefined,
            decisionMakerId: item.decisionMakerId || undefined,
            decisionDate: item.decisionDate || undefined,
            followUpRequired: item.followUpRequired,
            followUpDate: item.followUpDate || undefined,
          }));
        })(),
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
          {/* Project, Organization & Meeting Information */}
          <div className="rounded-2xl border border-slate-200/60 bg-white/95 shadow-sm backdrop-blur-sm transition-shadow duration-200 hover:shadow-md dark:border-slate-700/60 dark:bg-slate-800/60 p-6">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
              Project & Meeting Information
            </h2>
            <div className="space-y-4">
              {/* Project & Department */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Project *
                  </label>
                  <select
                    name="projectId"
                    value={formData.projectId}
                    onChange={handleInputChange}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-cyan-500/50 dark:focus:ring-cyan-500/30"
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
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-cyan-500/50 dark:focus:ring-cyan-500/30"
                  >
                    <option value="">No department</option>
                    {departments
                      .filter((dept) => !dept.isDiscontinued)
                      .map((dept) => (
                        <option key={dept.id} value={dept.id}>
                          {dept.name}
                        </option>
                      ))}
                  </select>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Tag this document with a department for filtering</p>
                </div>
              </div>

              {/* Meeting Title */}
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Meeting Title *
                </label>
                <input
                  type="text"
                  name="title"
                  value={formData.title}
                  onChange={handleInputChange}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-cyan-500/50 dark:focus:ring-cyan-500/30"
                  placeholder="e.g., Weekly Marketing Review"
                  required
                />
              </div>

              {/* Date & Time */}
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
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-cyan-500/50 dark:focus:ring-cyan-500/30"
                  />
                </div>
              </div>

              {/* Location & Duration */}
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
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-cyan-500/50 dark:focus:ring-cyan-500/30"
                    placeholder="e.g., Conference Room A / Virtual"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Duration (minutes)
                  </label>
                  <div className="flex items-center gap-2">
                  <input
                      type="number"
                    name="meetingDuration"
                    value={formData.meetingDuration}
                    onChange={handleInputChange}
                      min="1"
                      step="1"
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-cyan-500/50 dark:focus:ring-cyan-500/30"
                      placeholder="e.g., 120"
                    />
                    <span className="text-sm text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formData.meetingDuration && !isNaN(Number(formData.meetingDuration)) && Number(formData.meetingDuration) > 0
                        ? (() => {
                            const minutes = Number(formData.meetingDuration);
                            const hours = Math.floor(minutes / 60);
                            const mins = minutes % 60;
                            if (hours > 0 && mins > 0) {
                              return `${hours}h ${mins}m`;
                            } else if (hours > 0) {
                              return `${hours}h`;
                            } else {
                              return `${mins}m`;
                            }
                          })()
                        : 'minutes'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Participants */}
          <div className="rounded-2xl border border-slate-200/60 bg-white/95 shadow-sm backdrop-blur-sm transition-shadow duration-200 hover:shadow-md dark:border-slate-700/60 dark:bg-slate-800/60 p-6">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
              Participants *
            </h2>
            <ParticipantInput
              toParticipants={toParticipants}
              ccParticipants={ccParticipants}
              onToChange={setToParticipants}
              onCcChange={setCcParticipants}
              users={users}
              required
            />
          </div>

          {/* Executive Summary */}
          <div className="rounded-2xl border border-slate-200/60 bg-white/95 shadow-sm backdrop-blur-sm transition-shadow duration-200 hover:shadow-md dark:border-slate-700/60 dark:bg-slate-800/60 p-6">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
              Executive Summary
            </h2>
            <textarea
              name="summary"
              value={formData.summary}
              onChange={handleInputChange}
              rows={4}
              maxLength={2000}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-cyan-500/50 dark:focus:ring-cyan-500/30"
              placeholder="Brief overview of the meeting..."
            />
            <p className="mt-1 text-xs text-slate-500">
              {formData.summary.length}/2000 characters
            </p>
          </div>

          {/* Agenda Items */}
          <div className="rounded-2xl border border-slate-200/60 bg-white/95 shadow-sm backdrop-blur-sm transition-shadow duration-200 hover:shadow-md dark:border-slate-700/60 dark:bg-slate-800/60 p-6">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
              Agenda Items *
            </h2>
            <AgendaItemsTable
              items={agendaItems}
              onItemsChange={setAgendaItems}
              users={users}
            />
          </div>

          {/* Conclusion & Next Steps */}
          <div className="rounded-2xl border border-slate-200/60 bg-white/95 shadow-sm backdrop-blur-sm transition-shadow duration-200 hover:shadow-md dark:border-slate-700/60 dark:bg-slate-800/60 p-6">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
              Conclusion & Next Steps
            </h2>
            <textarea
              name="conclusion"
              value={formData.conclusion}
              onChange={handleInputChange}
              rows={4}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-cyan-500/50 dark:focus:ring-cyan-500/30"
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

