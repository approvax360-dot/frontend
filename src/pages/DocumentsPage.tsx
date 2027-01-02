import { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useProjectStore } from '../stores/projectStore';
import { useAuth } from '../contexts/AuthContext';
import api from '../services/api';
import ListSortControl from '../components/lists/ListSortControl';
import { useListSort } from '../hooks/useListSort';
import { sortByTime, timeOf } from '../utils/listSort';

interface DocumentType {
  id: string;
  name: string;
  displayName: string;
  description?: string;
  icon?: string;
  color?: string;
}

interface Document {
  id: string;
  title: string;
  sequenceNumber: number;
  version: number;
  status: string;
  meetingDate?: string;
  project?: {
    id: string;
    name: string;
    color?: string;
  };
  department?: {
    id: string;
    name: string;
  };
  createdBy: {
    id: string;
    name: string;
    email: string;
  };
  _count: {
    agendaItems: number;
    participants: number;
    attachments: number;
  };
  // Phase 2.3 list-view enhancements (already returned by backend as scalar fields)
  meetingType?: string | null;
  meetingPriority?: string | null;
  recurrenceType?: string | null;
  meetingSeriesId?: string | null;
  parentMeetingId?: string | null;
  continuationType?: string | null;
}

interface Department {
  id: string;
  name: string;
}

const DocumentsPage = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const { projects, selectedProjectId, selectProject, fetchProjects } = useProjectStore();
  const [documentTypes, setDocumentTypes] = useState<DocumentType[]>([]);
  const [selectedType, setSelectedType] = useState<string>('');
  const [documents, setDocuments] = useState<Document[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [selectedDepartment, setSelectedDepartment] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [loadingTypes, setLoadingTypes] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorTypes, setErrorTypes] = useState<string | null>(null);
  const { order: documentOrder } = useListSort('documents');
  const [showDocumentTypeDropdown, setShowDocumentTypeDropdown] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Get valid project ID (exclude 'all' which is not a real project)
  const validProjectId = selectedProjectId && selectedProjectId !== 'all' ? selectedProjectId : null;

  useEffect(() => {
    fetchDocumentTypes();
    fetchDepartments();
    fetchProjects(); // Fetch projects from backend to populate dropdown
  }, [fetchProjects]);

  // Auto-select a valid project only on initial load (when selectedProjectId is null, not 'all')
  useEffect(() => {
    // Only auto-select if selectedProjectId is null (not set yet), not if it's explicitly 'all'
    if (selectedProjectId === null && projects.length > 0) {
      // Find first valid project (not 'all')
      const validProject = projects.find(p => p.id !== 'all');
      if (validProject) {
        selectProject(validProject.id);
      }
    }
  }, [projects, selectedProjectId, selectProject]);

  // Handle URL params for project, type, and status selection
  useEffect(() => {
    const projectId = searchParams.get('projectId');
    const typeId = searchParams.get('typeId');
    const status = searchParams.get('status') || '';
    
    if (projectId && projectId !== selectedProjectId) {
      selectProject(projectId);
    }
    
    if (typeId && typeId !== selectedType) {
      setSelectedType(typeId);
    }

    if (status !== statusFilter) {
      setStatusFilter(status);
    }
  }, [searchParams, selectedProjectId, selectedType, statusFilter, selectProject]);

  useEffect(() => {
    if (selectedType) {
      fetchDocuments();
    } else {
      setDocuments([]);
    }
  }, [selectedProjectId, selectedType, selectedDepartment, statusFilter]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowDocumentTypeDropdown(false);
      }
    };

    if (showDocumentTypeDropdown) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showDocumentTypeDropdown]);

  const handleCreateDocument = (documentType: DocumentType) => {
    setShowDocumentTypeDropdown(false);
    
    // Route based on document type
    // For now, MOM goes to create-mom, others can be added later
    if (documentType.name === 'MOM') {
      navigate('/documents/create-mom');
    } else {
      // For other document types, we can create generic forms later
      // For now, show a message or navigate to a generic form
      alert(`${documentType.displayName} creation form coming soon!`);
    }
  };

  const fetchDocumentTypes = async () => {
    try {
      setLoadingTypes(true);
      setErrorTypes(null);
      const response = await api.get('/documents/types');
      const types = Array.isArray(response.data) ? response.data : [];
      setDocumentTypes(types);
      
      // Auto-select MOM if available
      const momType = types.find((t: DocumentType) => t.name === 'MOM');
      if (momType) {
        setSelectedType(momType.id);
      } else if (types.length > 0) {
        setSelectedType(types[0].id);
      }
      
      if (types.length === 0) {
        setErrorTypes('No document types found. Please run seed script to create document types.');
        console.warn('No document types found. Please run seed script to create document types.');
      }
    } catch (error: any) {
      console.error('Failed to fetch document types:', error);
      const errorMessage = error.response?.data?.error || error.message || 'Failed to load document types';
      setErrorTypes(errorMessage);
      setDocumentTypes([]);
    } finally {
      setLoadingTypes(false);
    }
  };

  const fetchDepartments = async () => {
    try {
      const response = await api.get('/departments');
      setDepartments(response.data);
    } catch (error) {
      console.error('Failed to fetch departments:', error);
    }
  };

  const fetchDocuments = async () => {
    if (!selectedType) {
      setDocuments([]);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const params: any = {};
      if (selectedDepartment) {
        params.departmentId = selectedDepartment;
      }
      
      // Use project-specific endpoint if project is selected, otherwise use type-only endpoint
      const endpoint = validProjectId
        ? `/documents/project/${validProjectId}/type/${selectedType}`
        : `/documents/type/${selectedType}`;
      
      const response = await api.get(endpoint, { params });
      const docs = Array.isArray(response.data) ? response.data : [];
      setDocuments(docs);
    } catch (error: any) {
      console.error('Failed to fetch documents:', error);
      const errorMessage = error.response?.data?.error || error.message || 'Failed to load documents';
      setError(errorMessage);
      setDocuments([]);
    } finally {
      setLoading(false);
    }
  };

  const getDocumentTypeIcon = (type: DocumentType) => {
    return type.icon || '📄';
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'approved':
        return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400';
      case 'submitted':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400';
      case 'rejected':
        return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400';
      case 'draft':
        return 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400';
      case 'changes_requested':
        return 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400';
      default:
        return 'bg-slate-100 text-slate-800 dark:bg-slate-700 dark:text-slate-300';
    }
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return '';
    try {
      return new Date(dateString).toLocaleDateString();
    } catch {
      return dateString;
    }
  };

  return (
    <div className="flex h-full flex-col p-4 sm:p-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            Documents
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Manage project documents by type
          </p>
        </div>
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setShowDocumentTypeDropdown(!showDocumentTypeDropdown)}
            className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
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
                d="M12 4v16m8-8H4"
              />
            </svg>
            New Document
            <svg
              className={`h-4 w-4 transition-transform ${
                showDocumentTypeDropdown ? 'rotate-180' : ''
              }`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M19 9l-7 7-7-7"
              />
            </svg>
          </button>

          {/* Dropdown Menu */}
          {showDocumentTypeDropdown && (
            <div className="absolute right-0 z-50 mt-2 w-64 origin-top-right rounded-lg border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-800">
              <div className="py-1">
                <div className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Select Document Type
                </div>
                {loadingTypes ? (
                  <div className="flex items-center justify-center px-3 py-4">
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-indigo-400 border-t-transparent" />
                    <span className="ml-2 text-sm text-slate-500 dark:text-slate-400">Loading...</span>
                  </div>
                ) : documentTypes.length === 0 ? (
                  <div className="px-3 py-4">
                    <div className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      No document types available
                    </div>
                    <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Please contact administrator to set up document types, or run the seed script.
                    </div>
                    <button
                      onClick={() => {
                        fetchDocumentTypes();
                      }}
                      className="mt-3 w-full rounded-md bg-indigo-50 px-3 py-2 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100 dark:bg-indigo-900/20 dark:text-indigo-300 dark:hover:bg-indigo-900/30"
                    >
                      Refresh
                    </button>
                  </div>
                ) : (
                  documentTypes.map((type) => (
                    <button
                      key={type.id}
                      onClick={() => handleCreateDocument(type)}
                      className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm text-slate-700 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700"
                    >
                      <span className="text-xl">{getDocumentTypeIcon(type)}</span>
                      <div className="flex-1">
                        <div className="font-medium">{type.displayName}</div>
                        {type.description && (
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {type.description}
                          </div>
                        )}
                      </div>
                      <svg
                        className="h-4 w-4 text-slate-400"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M9 5l7 7-7 7"
                        />
                      </svg>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {!selectedType ? (
        <div className="flex flex-col items-center justify-center py-12">
          <div className="mb-4 text-6xl">📄</div>
          <p className="text-lg font-medium text-slate-900 dark:text-slate-100">
            Select a document type to view documents
          </p>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Choose a document type from above to get started
          </p>
        </div>
      ) : (
        <>
          {/* Error Message for Document Types */}
          {errorTypes && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 dark:border-red-800 dark:bg-red-900/20">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-red-800 dark:text-red-300">{errorTypes}</p>
                <button
                  onClick={fetchDocumentTypes}
                  className="rounded-md bg-red-600 px-3 py-1 text-xs font-medium text-white hover:bg-red-700"
                >
                  Retry
                </button>
              </div>
            </div>
          )}

          {/* Document Type Tabs */}
          {documentTypes.length > 0 && (
            <div className="mb-4 border-b border-slate-200 dark:border-slate-700">
              <nav className="-mb-px flex space-x-4 overflow-x-auto">
                {documentTypes.map((type) => (
                  <button
                    key={type.id}
                    onClick={() => setSelectedType(type.id)}
                    className={`
                      whitespace-nowrap border-b-2 px-4 py-3 text-sm font-medium transition
                      ${
                        selectedType === type.id
                          ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400'
                          : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300'
                      }
                    `}
                  >
                    <span className="mr-2">{getDocumentTypeIcon(type)}</span>
                    {type.displayName}
                  </button>
                ))}
              </nav>
            </div>
          )}

          {/* Loading Document Types */}
          {loadingTypes && documentTypes.length === 0 && (
            <div className="mb-4 flex items-center justify-center py-8">
              <div className="flex flex-col items-center gap-2">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-indigo-400 border-t-transparent" />
                <p className="text-sm text-slate-600 dark:text-slate-400">Loading document types...</p>
              </div>
            </div>
          )}

          {/* Filters */}
          {selectedType && (
            <div className="mb-4 flex flex-wrap gap-4">
              {/* Project Filter */}
              <select
                value={validProjectId || ''}
                onChange={(e) => {
                  const projectId = e.target.value || null;
                  if (projectId) {
                    selectProject(projectId);
                    // Update URL
                    const params = new URLSearchParams(searchParams);
                    params.set('projectId', projectId);
                    setSearchParams(params);
                  } else {
                    selectProject('all');
                    const params = new URLSearchParams(searchParams);
                    params.delete('projectId');
                    setSearchParams(params);
                  }
                }}
                className="rounded-md border border-slate-300 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
              >
                <option value="">All Projects</option>
                {projects.filter(p => p.id !== 'all').map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>

              <select
                value={selectedDepartment}
                onChange={(e) => setSelectedDepartment(e.target.value)}
                className="rounded-md border border-slate-300 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
              >
                <option value="">All Departments</option>
                {departments.map((dept) => (
                  <option key={dept.id} value={dept.id}>
                    {dept.name}
                  </option>
                ))}
              </select>
              
              {/* Status Filter */}
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-md border border-slate-300 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
              >
                <option value="">All Status</option>
                <option value="draft">Draft</option>
                <option value="submitted">Submitted</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
                <option value="changes_requested">Changes Requested</option>
              </select>
              <ListSortControl tabId="documents" />
            </div>
          )}

          {/* Error Message for Documents */}
          {error && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 dark:border-red-800 dark:bg-red-900/20">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-red-800 dark:text-red-300">{error}</p>
                <button
                  onClick={fetchDocuments}
                  className="rounded-md bg-red-600 px-3 py-1 text-xs font-medium text-white hover:bg-red-700"
                >
                  Retry
                </button>
              </div>
            </div>
          )}

          {/* Documents List */}
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="flex flex-col items-center gap-2">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-indigo-400 border-t-transparent" />
                <p className="text-sm text-slate-600 dark:text-slate-400">Loading documents...</p>
              </div>
            </div>
          ) : !selectedType ? (
            <div className="flex flex-col items-center justify-center py-12">
              <div className="mb-4 text-6xl">📋</div>
              <p className="text-lg font-medium text-slate-900 dark:text-slate-100">
                Select a document type
              </p>
            </div>
          ) : (() => {
            // Filter documents by status
            const filteredDocuments = sortByTime(
              documents.filter((doc) => {
                if (statusFilter && doc.status !== statusFilter) {
                  return false;
                }
                return true;
              }),
              documentOrder,
              (doc) => timeOf(doc.meetingDate, doc.sequenceNumber),
            );

            if (filteredDocuments.length === 0) {
              return (
                <div className="flex flex-col items-center justify-center py-12">
                  <div className="mb-4 text-6xl">
                    {documentTypes.find((t) => t.id === selectedType)?.icon || '📄'}
                  </div>
                  <p className="text-lg font-medium text-slate-900 dark:text-slate-100">
                    {statusFilter ? `No ${statusFilter} documents found` : 'No documents yet'}
                  </p>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                    {statusFilter 
                      ? 'Try selecting a different status filter'
                      : 'Create your first document by clicking the button above'}
                  </p>
                </div>
              );
            }

            return (
              <div className="space-y-3">
                {filteredDocuments.map((doc) => (
                <div
                  key={doc.id}
                  className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm transition hover:shadow-md dark:border-slate-700 dark:bg-slate-800"
                >
                  <div className="flex items-start justify-between">
                    <div 
                      className="flex-1 cursor-pointer"
                      onClick={() => navigate(`/documents/${doc.id}`)}
                    >
                      <div className="flex flex-wrap items-center gap-2 mb-2">
                        <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                          #{doc.sequenceNumber}
                        </span>
                        <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                          {doc.title}
                        </h3>
                        {doc.version > 1 && (
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                            v{doc.version}
                          </span>
                        )}
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-medium ${getStatusColor(
                            doc.status
                          )}`}
                        >
                          {doc.status}
                        </span>
                        {/* Phase 2.3: meeting metadata chips */}
                        {doc.meetingType && (
                          <span className="rounded-full bg-indigo-50 text-indigo-700 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide capitalize dark:bg-indigo-900/30 dark:text-indigo-300">
                            {doc.meetingType.replace(/_/g, ' ')}
                          </span>
                        )}
                        {doc.meetingPriority && doc.meetingPriority !== 'normal' && (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${
                              doc.meetingPriority === 'critical'
                                ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300'
                                : doc.meetingPriority === 'high'
                                ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300'
                                : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {doc.meetingPriority}
                          </span>
                        )}
                        {doc.recurrenceType && doc.recurrenceType !== 'one_time' && (
                          <span className="rounded-full bg-emerald-50 text-emerald-700 px-2 py-0.5 text-[11px] font-medium capitalize dark:bg-emerald-900/30 dark:text-emerald-300">
                            ↻ {doc.recurrenceType}
                          </span>
                        )}
                        {doc.parentMeetingId && (
                          <span
                            className="rounded-full bg-violet-50 text-violet-700 px-2 py-0.5 text-[11px] font-medium dark:bg-violet-900/30 dark:text-violet-300"
                            title={
                              doc.continuationType
                                ? `Continuation: ${doc.continuationType.replace(/_/g, ' ')}`
                                : 'Continuation from previous meeting'
                            }
                          >
                            ↳ continuation
                          </span>
                        )}
                        {doc.meetingSeriesId && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/documents/series/${doc.meetingSeriesId}`);
                            }}
                            className="rounded-full bg-blue-50 text-blue-700 px-2 py-0.5 text-[11px] font-medium hover:bg-blue-100 dark:bg-blue-900/30 dark:text-blue-300"
                            title="View entire meeting series"
                          >
                            series →
                          </button>
                        )}
                      </div>
                      <div className="flex items-center gap-4 text-sm text-slate-600 dark:text-slate-400">
                        {doc.project && (
                          <span className="flex items-center gap-1">
                            <span
                              className="inline-block h-2 w-2 rounded-full"
                              style={{ backgroundColor: doc.project.color || '#6366f1' }}
                            />
                            {doc.project.name}
                          </span>
                        )}
                        {doc.meetingDate && (
                          <span>📅 {formatDate(doc.meetingDate)}</span>
                        )}
                        {doc.department && (
                          <span>🏢 {doc.department.name}</span>
                        )}
                        <span>👤 {doc.createdBy.name}</span>
                        <span>📋 {doc._count.agendaItems} items</span>
                        <span>👥 {doc._count.participants} participants</span>
                      </div>
                    </div>
                    
                    {/* Edit Button for Drafts */}
                    {doc.status === 'draft' && doc.createdBy.id === user?.id && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/documents/${doc.id}/edit`);
                        }}
                        className="ml-4 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                        title="Edit Draft"
                      >
                        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                      </button>
                    )}
                  </div>
                </div>
              ))}
              </div>
            );
          })()}
        </>
      )}
    </div>
  );
};

export default DocumentsPage;
