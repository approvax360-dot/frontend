import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { format } from 'date-fns';
import RejectionModal from '../components/RejectionModal';
import { useToast } from '../hooks/useToast';
import ToastContainer from '../components/ToastContainer';

type FilterStatus = 'all' | 'pending' | 'approved' | 'rejected' | 'changes_requested';

interface ApprovalItem {
  id: string;
  type: 'task' | 'document' | 'due_date_change';
  status: 'pending' | 'approved' | 'rejected' | 'changes_requested';
  levelOrder: number | null;
  actionAt?: string | null;
  task?: any;
  document?: any;
  dueDateChangeRequest?: {
    id: string;
    newDueDate: string;
    reason: string | null;
    requestedBy: {
      id: string;
      name: string;
      email: string;
    } | null;
    requestedDate: string;
    status: string;
  };
  approver?: {
    id: string;
    name: string;
    email: string;
  } | null;
}

const ApprovalBucket = () => {
  const navigate = useNavigate();
  const { toasts, showToast, removeToast } = useToast();
  const [allApprovals, setAllApprovals] = useState<ApprovalItem[]>([]);
  const [filteredApprovals, setFilteredApprovals] = useState<ApprovalItem[]>([]);
  const [loading, setLoading] = useState(true);
  // Background refresh after an action: never blanks the page (see fetchApprovals).
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<FilterStatus>('pending');
  const [showRejectionModal, setShowRejectionModal] = useState(false);
  const [showSuggestChangesModal, setShowSuggestChangesModal] = useState(false);
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState<{ id: string; type: 'task' | 'document' | 'due_date_change'; requestId?: string; title?: string } | null>(null);
  const [rejectBusy, setRejectBusy] = useState(false);
  const [approveBusy, setApproveBusy] = useState(false);
  // Per-approval busy flag so only the acted-on card shows a spinner.
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [suggestChangesText, setSuggestChangesText] = useState('');
  
  // Section expansion state
  const [expandedSections, setExpandedSections] = useState({
    tasks: true,
    documents: true,
    dueDateChanges: true,
  });

  useEffect(() => {
    fetchApprovals();
  }, []);

  useEffect(() => {
    filterApprovals();
  }, [activeFilter, allApprovals]);

  const fetchApprovals = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await api.get('/tasks/approval/bucket?all=true');
      // Ensure response.data is an array
      const approvals = Array.isArray(response.data) ? response.data : [];
      
      // Remove validation check - backend already ensures data exists
      // Just log for debugging purposes
      console.log('[ApprovalBucket] ✅ NEW VERSION LOADED - Timestamp:', new Date().toISOString());
      console.log('[ApprovalBucket] Total approvals received:', approvals.length);
      const dueDateChangeCount = approvals.filter(a => a.type === 'due_date_change').length;
      const taskCount = approvals.filter(a => a.type === 'task').length;
      const documentCount = approvals.filter(a => a.type === 'document').length;
      console.log('[ApprovalBucket] Breakdown:', { 
        tasks: taskCount, 
        documents: documentCount, 
        dueDateChanges: dueDateChangeCount 
      });

      // Log sample of each type for debugging
      if (dueDateChangeCount > 0) {
        const sample = approvals.find(a => a.type === 'due_date_change');
        if (sample) {
          console.log('[ApprovalBucket] Sample due_date_change structure:', {
            hasTask: !!sample.task,
            hasRequest: !!sample.dueDateChangeRequest,
            taskId: sample.task?.id,
            requestId: sample.dueDateChangeRequest?.id
          });
        }
      }
      
      setAllApprovals(approvals);
    } catch (error: any) {
      console.error('Failed to fetch approvals:', error);
      setError(error.response?.data?.error || 'Failed to load approvals');
      setAllApprovals([]);
    } finally {
      setLoading(false);
    }
  };

  const filterApprovals = () => {
    let filtered = [];
    if (activeFilter === 'all') {
      filtered = allApprovals;
    } else {
      filtered = allApprovals.filter((approval) => approval.status === activeFilter);
    }
    
    // No validation - backend already ensures data exists
    const validFiltered = filtered;
    
    setFilteredApprovals(validFiltered);
  };

  // Separate approvals by type
  const taskApprovals = filteredApprovals.filter(a => a.type === 'task');
  const documentApprovals = filteredApprovals.filter(a => a.type === 'document');
  const dueDateChangeApprovals = filteredApprovals.filter(a => a.type === 'due_date_change');

  // Get counts for each section based on active filter
  const getSectionCount = (type: 'task' | 'document' | 'due_date_change') => {
    const items = allApprovals.filter((approval) => {
      if (approval.type !== type) return false;
      
      // Filter by active filter
      if (activeFilter !== 'all' && approval.status !== activeFilter) return false;
      
      // No validation - backend already ensures data exists
      return true;
    });
    return items.length;
  };

  const toggleSection = (section: 'tasks' | 'documents' | 'dueDateChanges') => {
    setExpandedSections(prev => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  const handleAction = async (itemId: string, itemType: 'task' | 'document' | 'due_date_change', action: 'approve' | 'reject' | 'suggest_changes', requestId?: string) => {
    try {
      if (action === 'approve') {
        if (itemType === 'due_date_change' && requestId) {
          await api.post(`/tasks/${itemId}/due-date-change-requests/${requestId}/approve`);
          showToast('Due date change request approved successfully', 'success');
        } else if (itemType === 'task') {
          await api.post(`/tasks/${itemId}/approve`);
          showToast('Task approved successfully', 'success');
        } else {
          await api.post(`/documents/${itemId}/approve`, { action: 'approve' });
          showToast('Document approved successfully', 'success');
        }
        fetchApprovals();
      } else if (action === 'suggest_changes') {
        setSelectedItem({ id: itemId, type: itemType });
        setShowSuggestChangesModal(true);
      } else {
        if (itemType === 'due_date_change' && requestId) {
          // For due date change requests, we'll use the rejection modal
          setSelectedItem({ id: itemId, type: itemType, requestId });
          setShowRejectionModal(true);
      } else {
        setSelectedItem({ id: itemId, type: itemType });
        setShowRejectionModal(true);
        }
      }
    } catch (error: any) {
      showToast(error.response?.data?.error || 'Action failed', 'error');
    }
  };

  const handleRejectConfirm = async (reason: string) => {
    if (!selectedItem) return;
    
    setRejectBusy(true);
    try {
      if (selectedItem.type === 'due_date_change' && selectedItem.requestId) {
        await api.post(`/tasks/${selectedItem.id}/due-date-change-requests/${selectedItem.requestId}/reject`, {
          reason: reason || undefined
        });
        showToast('Due date change request rejected successfully', 'success');
      } else if (selectedItem.type === 'task') {
        await api.post(`/tasks/${selectedItem.id}/reject`, { reason: reason || undefined });
        showToast('Task rejected successfully', 'success');
      } else {
        await api.post(`/documents/${selectedItem.id}/approve`, { 
          action: 'reject',
          comments: reason || undefined 
        });
        showToast('Document rejected successfully', 'success');
      }
      setShowRejectionModal(false);
      setSelectedItem(null);
      fetchApprovals();
    } catch (error: any) {
      showToast(error.response?.data?.error || 'Failed to reject', 'error');
    } finally {
      setRejectBusy(false);
    }
  };

  const handleSuggestChangesConfirm = async () => {
    if (!selectedItem || !suggestChangesText.trim()) {
      showToast('Please describe the changes you would like', 'error');
      return;
    }
    
    setRejectBusy(true);
    try {
      await api.post(`/documents/${selectedItem.id}/approve`, { 
        action: 'suggest_changes',
        comments: suggestChangesText.trim()
      });
      showToast('Changes suggested successfully! The comment has been added.', 'success');
      setShowSuggestChangesModal(false);
      setSuggestChangesText('');
      setSelectedItem(null);
      fetchApprovals();
    } catch (error: any) {
      showToast(error.response?.data?.error || 'Failed to suggest changes', 'error');
    } finally {
      setRejectBusy(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const badges: Record<string, string> = {
      pending: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
      approved: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
      rejected: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300',
      changes_requested: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300',
    };
    return (
      <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${badges[status] || badges.pending}`}>
        {status === 'changes_requested' ? 'Changes Requested' : status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    );
  };

  const getTaskStatusBadge = (status: string) => {
    const badges: Record<string, string> = {
      open: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
      in_progress: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
      pending_approval: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300',
      approved: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
      rejected: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
    };
    return (
      <span className={`inline-flex rounded-md px-2 py-1 text-xs font-medium ${badges[status] || 'bg-slate-100 text-slate-700 dark:bg-slate-800/60 dark:text-slate-300'}`}>
        {status.replace(/_/g, ' ').toUpperCase()}
      </span>
    );
  };

  const getFilterCount = (filter: FilterStatus) => {
    // No validation - backend already ensures data exists
    if (filter === 'all') return allApprovals.length;
    return allApprovals.filter((a) => a.status === filter).length;
  };

  // Render a single approval item (extracted for reuse)
  const renderApprovalItem = (approval: ApprovalItem) => {
    const isTask = approval.type === 'task';
    const isDueDateChange = approval.type === 'due_date_change';
    const item = isTask ? approval.task : isDueDateChange ? approval.task : approval.document;
    
    // Simplified validation - just check if item exists (backend ensures data)
    if (!item) {
      console.warn('[ApprovalBucket] renderApprovalItem - Missing item:', { type: approval.type, approvalId: approval.id });
      return null;
    }
    
    // For due date change requests, also check for dueDateChangeRequest
    if (isDueDateChange && !approval.dueDateChangeRequest) {
      console.warn('[ApprovalBucket] renderApprovalItem - Missing dueDateChangeRequest:', { approvalId: approval.id });
      return null;
    }
    
    const itemId = item.id || item._id;
    const itemType = isTask ? 'task' : isDueDateChange ? 'due_date_change' : 'document';
    const requestId = isDueDateChange ? approval.dueDateChangeRequest?.id : undefined;

    return (
      <div
        key={approval.id}
        className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md dark:border-slate-700 dark:bg-slate-800"
      >
        <div className="px-4 py-4 sm:px-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex-1 min-w-0">
              {/* Type Badge */}
              <div className="mb-2 flex items-center gap-2">
                <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  isTask 
                    ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300'
                    : isDueDateChange
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300'
                    : 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300'
                }`}>
                  {isTask ? 'Task' : isDueDateChange ? 'Due Date Change Request' : 'Document'}
                </span>
              </div>

              {/* Title */}
              <button
                onClick={() => navigate(isTask || isDueDateChange ? `/tasks/${itemId}` : `/documents/${itemId}`)}
                className="text-left text-lg font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
              >
                {isDueDateChange ? `Due Date Change: ${item.title}` : item.title}
              </button>

              {/* Status Badges */}
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {getStatusBadge(approval.status)}
                {isTask && item.status && getTaskStatusBadge(item.status)}
                {!isTask && !isDueDateChange && item.status && (
                  <span className={`inline-flex rounded-md px-2 py-1 text-xs font-medium ${
                    item.status === 'submitted' ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300' :
                    item.status === 'approved' ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300' :
                    item.status === 'rejected' ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300' :
                    item.status === 'changes_requested' ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300' :
                    'bg-slate-100 text-slate-700 dark:bg-slate-800/60 dark:text-slate-300'
                  }`}>
                    {item.status.replace('_', ' ').toUpperCase()}
                  </span>
                )}
                {approval.levelOrder !== null && (
                  <span className="inline-flex items-center rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-medium text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300">
                    Level {approval.levelOrder}
                  </span>
                )}
              </div>

              {/* Details */}
              <div className="mt-3 space-y-1.5 text-sm">
                {isDueDateChange && approval.dueDateChangeRequest && (
                  <>
                    <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 dark:bg-amber-900/20 dark:border-amber-800 mb-3">
                      <div className="flex items-center gap-2 mb-2">
                        <svg className="h-4 w-4 text-amber-600 dark:text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                        <span className="font-semibold text-amber-900 dark:text-amber-200">Due Date Change Request</span>
                      </div>
                      <div className="space-y-1.5 text-sm">
                        <div className="flex items-center text-amber-800 dark:text-amber-300">
                          <span className="font-medium mr-2">Current Due Date:</span>
                          <span>{item.dueDate ? format(new Date(item.dueDate), 'MMM d, yyyy') : 'Not set'}</span>
                        </div>
                        <div className="flex items-center text-amber-800 dark:text-amber-300">
                          <span className="font-medium mr-2">New Due Date:</span>
                          <span className="font-semibold">{format(new Date(approval.dueDateChangeRequest.newDueDate), 'MMM d, yyyy')}</span>
                        </div>
                        {approval.dueDateChangeRequest.reason && (
                          <div className="mt-2 pt-2 border-t border-amber-200 dark:border-amber-700">
                            <span className="font-medium text-amber-800 dark:text-amber-300">Reason:</span>
                            <p className="text-amber-700 dark:text-amber-400 mt-1">{approval.dueDateChangeRequest.reason}</p>
                          </div>
                        )}
                        <div className="mt-2 pt-2 border-t border-amber-200 dark:border-amber-700 text-xs text-amber-600 dark:text-amber-400">
                          Requested by <strong>{approval.dueDateChangeRequest.requestedBy?.name || 'Unknown'}</strong> on {format(new Date(approval.dueDateChangeRequest.requestedDate), 'MMM d, yyyy')}
                        </div>
                      </div>
                    </div>
                  </>
                )}
                
                <div className="flex items-center text-slate-600 dark:text-slate-300">
                  <svg className="mr-2 h-4 w-4 flex-shrink-0 text-slate-400" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" />
                  </svg>
                  Created by <strong className="ml-1">{isTask || isDueDateChange ? item.creator?.name : item.createdBy?.name}</strong>
                  {item.createdAt && (
                    <span className="ml-2 text-slate-400">
                      • {format(new Date(item.createdAt), 'MMM d, yyyy')}
                    </span>
                  )}
                </div>

                {isTask && item.department && (
                  <div className="flex items-center text-slate-600 dark:text-slate-300">
                    <svg className="mr-2 h-4 w-4 flex-shrink-0 text-slate-400" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M4 4a2 2 0 012-2h8a2 2 0 012 2v12a1 1 0 110 2h-3a1 1 0 01-1-1v-2a1 1 0 00-1-1H9a1 1 0 00-1 1v2a1 1 0 01-1 1H4a1 1 0 110-2V4zm3 1h2v2H7V5zm2 4H7v2h2V9zm2-4h2v2h-2V5zm2 4h-2v2h2V9z" clipRule="evenodd" />
                    </svg>
                    {item.department.name}
                  </div>
                )}

                {!isTask && !isDueDateChange && item.documentType && (
                  <div className="flex items-center text-slate-600 dark:text-slate-300">
                    <svg className="mr-2 h-4 w-4 flex-shrink-0 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    {item.documentType.displayName}
                  </div>
                )}

                {isTask && item.amount && (
                  <div className="flex items-center text-slate-600 dark:text-slate-300">
                    <svg className="mr-2 h-4 w-4 flex-shrink-0 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    ${item.amount.toLocaleString()}
                  </div>
                )}

                {isTask && item.description && (
                  <p className="mt-2 line-clamp-2 text-slate-600 dark:text-slate-400">
                    {item.description}
                  </p>
                )}

                {approval.actionAt && (
                  <div className="mt-1 text-xs text-slate-400">
                    Action taken: {format(new Date(approval.actionAt), 'MMM d, yyyy HH:mm')}
                  </div>
                )}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-row gap-2 sm:flex-col sm:flex-shrink-0">
              {approval.status === 'pending' && (
                <>
                  <button
                    onClick={() => handleAction(itemId, itemType, 'approve', requestId)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 sm:flex-initial"
                  >
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    Approve
                  </button>
                  {!isTask && !isDueDateChange && (
                    <button
                      onClick={() => handleAction(itemId, itemType, 'suggest_changes')}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 sm:flex-initial"
                    >
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                      </svg>
                      Suggest Changes
                    </button>
                  )}
                  <button
                    onClick={() => handleAction(itemId, itemType, 'reject', requestId)}
                    disabled={!isTask && !isDueDateChange}
                    className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold shadow-sm transition sm:flex-initial ${
                      !isTask && !isDueDateChange
                        ? 'cursor-not-allowed bg-slate-300 text-slate-500 opacity-50 dark:bg-slate-700 dark:text-slate-400'
                        : 'bg-rose-600 text-white hover:bg-rose-700'
                    }`}
                    title={!isTask && !isDueDateChange ? 'Reject is not available for documents' : 'Reject this item'}
                  >
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                    Reject
                  </button>
                </>
              )}
              <button
                onClick={() => navigate(isTask || isDueDateChange ? `/tasks/${itemId}` : `/documents/${itemId}`)}
                className="flex flex-1 items-center justify-center rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-medium text-indigo-700 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-100 dark:border-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300 sm:flex-initial"
              >
                View Details
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center bg-slate-50 dark:bg-slate-900">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-indigo-400 border-t-transparent" />
          <p className="text-sm text-slate-500 dark:text-slate-300">Loading approvals…</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-full items-center justify-center bg-slate-50 dark:bg-slate-900">
        <div className="flex flex-col items-center gap-3 rounded-lg border border-red-200 bg-red-50 p-6 dark:border-red-800 dark:bg-red-900/20">
          <p className="text-sm font-medium text-red-800 dark:text-red-300">{error}</p>
          <button
            onClick={fetchApprovals}
            className="mt-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-slate-50 dark:bg-slate-900">
      <ToastContainer toasts={toasts} onRemove={removeToast} />
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-4 py-4 sm:px-6">
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-400 dark:text-slate-500">
              Approvals
            </p>
            <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
              Approval Bucket
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Review and approve tasks, documents, and due date change requests
            </p>
          </div>

          {/* Filter Tabs */}
          <div className="border-b border-slate-200 dark:border-slate-700">
            <nav className="-mb-px flex space-x-6 overflow-x-auto">
              {[
                { key: 'pending' as FilterStatus, label: 'Pending' },
                { key: 'approved' as FilterStatus, label: 'Approved' },
                { key: 'rejected' as FilterStatus, label: 'Rejected' },
                { key: 'changes_requested' as FilterStatus, label: 'Changes Requested' },
                { key: 'all' as FilterStatus, label: 'All' },
              ].map((filter) => (
                <button
                  key={filter.key}
                  onClick={() => setActiveFilter(filter.key)}
                  className={`whitespace-nowrap border-b-2 px-1 pb-3 text-sm font-medium transition ${
                    activeFilter === filter.key
                      ? 'border-indigo-500 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
                      : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700 dark:text-slate-400 dark:hover:border-slate-600 dark:hover:text-slate-300'
                  }`}
                >
                  {filter.label}
                  <span
                    className={`ml-2 rounded-full px-2 py-0.5 text-xs ${
                      activeFilter === filter.key
                        ? 'bg-indigo-100 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-300'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {getFilterCount(filter.key)}
                  </span>
                </button>
              ))}
            </nav>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 overflow-y-auto px-4 py-6 sm:px-6">
        <div className="space-y-4">
          {/* Task Approvals Section */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
            <button
              onClick={() => toggleSection('tasks')}
              className="w-full flex items-center justify-between px-6 py-4 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors"
            >
              <div className="flex items-center gap-3">
                <svg
                  className={`h-5 w-5 text-blue-600 dark:text-blue-400 transition-transform ${expandedSections.tasks ? 'rotate-90' : ''}`}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
                <div className="flex items-center gap-2">
                  <span className="inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300">
                    Task Approvals
                  </span>
                  <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-800 dark:bg-blue-900/30 dark:text-blue-300">
                    {getSectionCount('task')}
                  </span>
                </div>
              </div>
            </button>
            {expandedSections.tasks && (
              <div className="border-t border-slate-200 dark:border-slate-700 px-6 py-4">
                {taskApprovals.length > 0 ? (
                  <div className="space-y-4">
                    {taskApprovals.map((approval) => renderApprovalItem(approval))}
                  </div>
                ) : (
                  <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                    No {activeFilter !== 'all' ? activeFilter : ''} task approvals
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Document Approvals Section */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
            <button
              onClick={() => toggleSection('documents')}
              className="w-full flex items-center justify-between px-6 py-4 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors"
            >
              <div className="flex items-center gap-3">
                <svg
                  className={`h-5 w-5 text-purple-600 dark:text-purple-400 transition-transform ${expandedSections.documents ? 'rotate-90' : ''}`}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
                <div className="flex items-center gap-2">
                  <span className="inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300">
                    Document Approvals
                  </span>
                  <span className="rounded-full bg-purple-100 px-2.5 py-0.5 text-xs font-semibold text-purple-800 dark:bg-purple-900/30 dark:text-purple-300">
                    {getSectionCount('document')}
                  </span>
                </div>
              </div>
            </button>
            {expandedSections.documents && (
              <div className="border-t border-slate-200 dark:border-slate-700 px-6 py-4">
                {documentApprovals.length > 0 ? (
                  <div className="space-y-4">
                    {documentApprovals.map((approval) => renderApprovalItem(approval))}
                  </div>
                ) : (
                  <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                    No {activeFilter !== 'all' ? activeFilter : ''} document approvals
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Due Date Change Requests Section */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
            <button
              onClick={() => toggleSection('dueDateChanges')}
              className="w-full flex items-center justify-between px-6 py-4 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors"
            >
              <div className="flex items-center gap-3">
                <svg
                  className={`h-5 w-5 text-amber-600 dark:text-amber-400 transition-transform ${expandedSections.dueDateChanges ? 'rotate-90' : ''}`}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
                <div className="flex items-center gap-2">
                  <span className="inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
                    Due Date Change Requests
                  </span>
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
                    {getSectionCount('due_date_change')}
                  </span>
                </div>
              </div>
            </button>
            {expandedSections.dueDateChanges && (
              <div className="border-t border-slate-200 dark:border-slate-700 px-6 py-4">
                {dueDateChangeApprovals.length > 0 ? (
                  <div className="space-y-4">
                    {dueDateChangeApprovals.map((approval) => renderApprovalItem(approval))}
                  </div>
                ) : (
                  <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                    No {activeFilter !== 'all' ? activeFilter : ''} due date change requests
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Empty State - Show only if all sections are empty */}
          {filteredApprovals.length === 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm dark:border-slate-700 dark:bg-slate-800">
              <svg
                className="mx-auto h-12 w-12 text-slate-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
              <h3 className="mt-2 text-sm font-medium text-slate-900 dark:text-slate-100">
                No {activeFilter !== 'all' ? activeFilter : ''} approvals
              </h3>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {activeFilter === 'pending'
                  ? "You don't have any pending approvals at the moment."
                  : `No ${activeFilter !== 'all' ? activeFilter : ''} approvals found.`}
              </p>
            </div>
          )}
        </div>
      </main>

      {/* Rejection Modal */}
      <RejectionModal
        isOpen={showRejectionModal}
        onClose={() => {
          setShowRejectionModal(false);
          setSelectedItem(null);
        }}
        onConfirm={handleRejectConfirm}
        isLoading={rejectBusy}
        title={selectedItem?.type === 'task' ? 'Reject Task' : selectedItem?.type === 'due_date_change' ? 'Reject Due Date Change Request' : 'Reject Document'}
        placeholder="Please provide a reason for rejection (optional)..."
      />

      {/* Suggest Changes Modal */}
      {showSuggestChangesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-md rounded-lg bg-white p-6 dark:bg-slate-800">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
              Suggest Changes
            </h3>
            <textarea
              value={suggestChangesText}
              onChange={(e) => setSuggestChangesText(e.target.value)}
              placeholder="Please describe the changes you would like..."
              className="w-full rounded-lg border border-slate-300 p-3 text-sm dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
              rows={4}
            />
            <div className="mt-4 flex gap-2">
              <button
                onClick={() => {
                  setShowSuggestChangesModal(false);
                  setSuggestChangesText('');
                  setSelectedItem(null);
                }}
                className="flex-1 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                onClick={handleSuggestChangesConfirm}
                disabled={rejectBusy || !suggestChangesText.trim()}
                className="flex-1 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {rejectBusy ? 'Submitting...' : 'Submit'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ApprovalBucket;



