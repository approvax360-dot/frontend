import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from 'react-query';
import api from '../services/api';
import { format } from 'date-fns';
import RejectionModal from '../components/RejectionModal';
import { useToast } from '../hooks/useToast';
import ToastContainer from '../components/ToastContainer';
import {
  ApprovalAttentionItem,
  useApprovalCount,
  useApprovalHistory,
  useApprovalPending,
} from '../hooks/useApprovalAttention';

type FilterStatus = 'all' | 'pending' | 'approved' | 'rejected' | 'changes_requested';

const ApprovalBucket = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toasts, showToast, removeToast } = useToast();
  const [activeFilter, setActiveFilter] = useState<FilterStatus>('pending');
  const [showRejectionModal, setShowRejectionModal] = useState(false);
  const [showSuggestChangesModal, setShowSuggestChangesModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState<{
    id: string;
    type: 'task' | 'document' | 'due_date_change';
    requestId?: string;
  } | null>(null);
  const [approveTarget, setApproveTarget] = useState<{
    id: string;
    type: 'task' | 'document' | 'due_date_change';
    requestId?: string;
    title: string;
  } | null>(null);
  const [approveBusy, setApproveBusy] = useState(false);
  const [rejectBusy, setRejectBusy] = useState(false);
  const [suggestChangesText, setSuggestChangesText] = useState('');
  const [expandedSections, setExpandedSections] = useState({
    tasks: true,
    documents: true,
    dueDateChanges: true,
  });

  const isPendingView = activeFilter === 'pending';
  const countQuery = useApprovalCount();
  const pendingQuery = useApprovalPending(undefined);
  const historyQuery = useApprovalHistory(activeFilter, !isPendingView);

  const activeQuery = isPendingView ? pendingQuery : historyQuery;
  const items: ApprovalAttentionItem[] =
    activeQuery.data?.pages.flatMap((p) => p.items) ?? [];

  const needsAttention = isPendingView
    ? (pendingQuery.data?.pages[0]?.needsAttention ?? countQuery.data?.count ?? 0)
    : (historyQuery.data?.pages[0]?.total ?? items.length);

  const loading = activeQuery.isLoading;
  const error = activeQuery.error as Error | null;

  const invalidateApprovals = () => {
    queryClient.invalidateQueries(['approvals']);
  };

  const handleAction = async (
    itemId: string,
    itemType: 'task' | 'document' | 'due_date_change',
    action: 'reject' | 'suggest_changes',
    requestId?: string,
  ) => {
    if (action === 'suggest_changes') {
      setSelectedItem({ id: itemId, type: itemType });
      setShowSuggestChangesModal(true);
    } else {
      setSelectedItem({ id: itemId, type: itemType, requestId });
      setShowRejectionModal(true);
    }
  };

  const handleApproveConfirm = async () => {
    if (!approveTarget) return;
    const { id: itemId, type: itemType, requestId } = approveTarget;
    setApproveBusy(true);
    try {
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
      invalidateApprovals();
      setApproveTarget(null);
    } catch (err: unknown) {
      const message =
        err && typeof err === 'object' && 'response' in err
          ? (err as { response?: { data?: { error?: string } } }).response?.data?.error
          : undefined;
      showToast(message || 'Action failed', 'error');
    } finally {
      setApproveBusy(false);
    }
  };

  const handleRejectConfirm = async (reason: string) => {
    if (!selectedItem) return;
    setRejectBusy(true);
    try {
      if (selectedItem.type === 'due_date_change' && selectedItem.requestId) {
        await api.post(
          `/tasks/${selectedItem.id}/due-date-change-requests/${selectedItem.requestId}/reject`,
          { reason: reason || undefined },
        );
        showToast('Due date change request rejected successfully', 'success');
      } else if (selectedItem.type === 'task') {
        await api.post(`/tasks/${selectedItem.id}/reject`, { reason: reason || undefined });
        showToast('Task rejected successfully', 'success');
      } else {
        await api.post(`/documents/${selectedItem.id}/approve`, {
          action: 'reject',
          comments: reason || undefined,
        });
        showToast('Document rejected successfully', 'success');
      }
      setShowRejectionModal(false);
      setSelectedItem(null);
      invalidateApprovals();
    } catch (err: unknown) {
      const message =
        err && typeof err === 'object' && 'response' in err
          ? (err as { response?: { data?: { error?: string } } }).response?.data?.error
          : undefined;
      showToast(message || 'Failed to reject', 'error');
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
        comments: suggestChangesText.trim(),
      });
      showToast('Changes suggested successfully!', 'success');
      setShowSuggestChangesModal(false);
      setSuggestChangesText('');
      setSelectedItem(null);
      invalidateApprovals();
    } catch (err: unknown) {
      const message =
        err && typeof err === 'object' && 'response' in err
          ? (err as { response?: { data?: { error?: string } } }).response?.data?.error
          : undefined;
      showToast(message || 'Failed to suggest changes', 'error');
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
      <span
        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${badges[status] || badges.pending}`}
      >
        {status === 'changes_requested'
          ? 'Changes Requested'
          : status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    );
  };

  const toggleSection = (section: 'tasks' | 'documents' | 'dueDateChanges') => {
    setExpandedSections((prev) => ({ ...prev, [section]: !prev[section] }));
  };

  const taskApprovals = items.filter((a) => a.type === 'task');
  const documentApprovals = items.filter((a) => a.type === 'document');
  const dueDateChangeApprovals = items.filter((a) => a.type === 'due_date_change');

  const getSectionCount = (type: ApprovalAttentionItem['type']) =>
    items.filter((a) => a.type === type).length;

  const renderApprovalItem = (approval: ApprovalAttentionItem) => {
    const isTask = approval.type === 'task';
    const isDueDateChange = approval.type === 'due_date_change';
    const itemId = approval.targetId;
    const itemType = approval.type;
    const requestId = approval.requestId;

    return (
      <div
        key={`${approval.type}-${approval.id}`}
        className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md dark:border-slate-700 dark:bg-slate-800"
      >
        <div className="px-4 py-4 sm:px-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 flex-1">
              <div className="mb-2 flex items-center gap-2">
                <span
                  className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    isTask
                      ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300'
                      : isDueDateChange
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300'
                        : 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300'
                  }`}
                >
                  {isTask ? 'Task' : isDueDateChange ? 'Due Date Change Request' : 'Document'}
                </span>
              </div>

              <button
                onClick={() => navigate(approval.targetUrl)}
                className="text-left text-lg font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
              >
                {isDueDateChange ? `Due Date Change: ${approval.title}` : approval.title}
              </button>

              <div className="mt-2 flex flex-wrap items-center gap-2">
                {getStatusBadge(approval.status)}
                {approval.approvalStep && (
                  <span className="inline-flex items-center rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-medium text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300">
                    Step {approval.approvalStep}
                  </span>
                )}
              </div>

              <div className="mt-3 space-y-1.5 text-sm">
                {isDueDateChange && (
                  <div className="mb-3 rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-900/20">
                    <div className="space-y-1.5 text-sm text-amber-800 dark:text-amber-300">
                      {approval.currentDueDate && (
                        <div>
                          <span className="font-medium">Current: </span>
                          {format(new Date(approval.currentDueDate), 'MMM d, yyyy')}
                        </div>
                      )}
                      {approval.newDueDate && (
                        <div>
                          <span className="font-medium">New: </span>
                          {format(new Date(approval.newDueDate), 'MMM d, yyyy')}
                        </div>
                      )}
                      {approval.reason && (
                        <p className="mt-1 text-amber-700 dark:text-amber-400">{approval.reason}</p>
                      )}
                    </div>
                  </div>
                )}
                <div className="text-slate-600 dark:text-slate-300">
                  From <strong>{approval.requesterName}</strong>
                  <span className="ml-2 text-slate-400">
                    · {format(new Date(approval.submittedAt), 'MMM d, yyyy')}
                  </span>
                </div>
                {approval.actionAt && (
                  <div className="text-xs text-slate-400">
                    Action: {format(new Date(approval.actionAt), 'MMM d, yyyy HH:mm')}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-row gap-2 sm:flex-col sm:flex-shrink-0">
              {approval.status === 'pending' && approval.canActNow && (
                <>
                  <button
                    onClick={() =>
                      setApproveTarget({
                        id: itemId,
                        type: itemType,
                        requestId,
                        title: isDueDateChange ? `Due Date Change: ${approval.title}` : approval.title,
                      })
                    }
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 sm:flex-initial"
                  >
                    Approve
                  </button>
                  {!isTask && !isDueDateChange && (
                    <button
                      onClick={() => handleAction(itemId, itemType, 'suggest_changes')}
                      className="flex flex-1 items-center justify-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 sm:flex-initial"
                    >
                      Suggest Changes
                    </button>
                  )}
                  <button
                    onClick={() => handleAction(itemId, itemType, 'reject', requestId)}
                    disabled={!isTask && !isDueDateChange}
                    className={`flex flex-1 items-center justify-center rounded-lg px-4 py-2 text-sm font-semibold sm:flex-initial ${
                      !isTask && !isDueDateChange
                        ? 'cursor-not-allowed bg-slate-300 text-slate-500 opacity-50'
                        : 'bg-rose-600 text-white hover:bg-rose-700'
                    }`}
                  >
                    Reject
                  </button>
                </>
              )}
              <button
                onClick={() => navigate(approval.targetUrl)}
                className="flex flex-1 items-center justify-center rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-medium text-indigo-700 sm:flex-initial dark:border-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300"
              >
                View Details
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  if (loading && items.length === 0) {
    return (
      <div className="flex h-full items-center justify-center bg-slate-50 dark:bg-slate-900">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-indigo-400 border-t-transparent" />
          <p className="text-sm text-slate-500 dark:text-slate-300">Loading approvals…</p>
        </div>
      </div>
    );
  }

  if (error && items.length === 0) {
    return (
      <div className="flex h-full items-center justify-center bg-slate-50 dark:bg-slate-900">
        <div className="flex flex-col items-center gap-3 rounded-lg border border-red-200 bg-red-50 p-6 dark:border-red-800 dark:bg-red-900/20">
          <p className="text-sm font-medium text-red-800 dark:text-red-300">
            {error.message || 'Failed to load approvals'}
          </p>
          <button
            onClick={() => activeQuery.refetch()}
            className="mt-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const filterCount = (filter: FilterStatus) => {
    if (filter === 'pending') return countQuery.data?.count ?? needsAttention;
    if (filter === activeFilter && historyQuery.data?.pages[0]) {
      return historyQuery.data.pages[0].total;
    }
    return '—';
  };

  return (
    <div className="flex h-full flex-col bg-slate-50 dark:bg-slate-900">
      <ToastContainer toasts={toasts} onRemove={removeToast} />
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-4 py-4 sm:px-6">
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-400">Approvals</p>
            <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Approval Bucket</h1>
            {isPendingView && (
              <p className="mt-1 text-sm font-medium text-indigo-600 dark:text-indigo-400">
                Needs attention: {needsAttention} item{needsAttention !== 1 ? 's' : ''}
              </p>
            )}
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Review and approve tasks, documents, and due date change requests
            </p>
          </div>

          <div className="border-b border-slate-200 dark:border-slate-700">
            <nav className="-mb-px flex space-x-6 overflow-x-auto">
              {(
                [
                  { key: 'pending' as FilterStatus, label: 'Pending' },
                  { key: 'approved' as FilterStatus, label: 'Approved' },
                  { key: 'rejected' as FilterStatus, label: 'Rejected' },
                  { key: 'changes_requested' as FilterStatus, label: 'Changes Requested' },
                  { key: 'all' as FilterStatus, label: 'All' },
                ] as const
              ).map((filter) => (
                <button
                  key={filter.key}
                  onClick={() => setActiveFilter(filter.key)}
                  className={`whitespace-nowrap border-b-2 px-1 pb-3 text-sm font-medium transition ${
                    activeFilter === filter.key
                      ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400'
                      : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400'
                  }`}
                >
                  {filter.label}
                  <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs dark:bg-slate-800">
                    {filterCount(filter.key)}
                  </span>
                </button>
              ))}
            </nav>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 overflow-y-auto px-4 py-6 sm:px-6">
        <div className="space-y-4">
          {/* Task section */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => toggleSection('tasks')}
              className="flex w-full items-center justify-between px-6 py-4 transition-colors hover:bg-slate-50 dark:hover:bg-slate-700/50"
            >
              <span className="text-sm font-semibold text-blue-800 dark:text-blue-300">
                Task Approvals ({getSectionCount('task')})
              </span>
            </button>
            {expandedSections.tasks && (
              <div className="border-t border-slate-200 px-6 py-4 dark:border-slate-700">
                {taskApprovals.length > 0 ? (
                  <div className="space-y-4">{taskApprovals.map(renderApprovalItem)}</div>
                ) : (
                  <p className="py-8 text-center text-sm text-slate-500">No task approvals</p>
                )}
              </div>
            )}
          </div>

          {/* Document section */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => toggleSection('documents')}
              className="flex w-full items-center justify-between px-6 py-4 transition-colors hover:bg-slate-50 dark:hover:bg-slate-700/50"
            >
              <span className="text-sm font-semibold text-purple-800 dark:text-purple-300">
                Document Approvals ({getSectionCount('document')})
              </span>
            </button>
            {expandedSections.documents && (
              <div className="border-t border-slate-200 px-6 py-4 dark:border-slate-700">
                {documentApprovals.length > 0 ? (
                  <div className="space-y-4">{documentApprovals.map(renderApprovalItem)}</div>
                ) : (
                  <p className="py-8 text-center text-sm text-slate-500">No document approvals</p>
                )}
              </div>
            )}
          </div>

          {/* Due date section */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => toggleSection('dueDateChanges')}
              className="flex w-full items-center justify-between px-6 py-4 transition-colors hover:bg-slate-50 dark:hover:bg-slate-700/50"
            >
              <span className="text-sm font-semibold text-amber-800 dark:text-amber-300">
                Due Date Changes ({getSectionCount('due_date_change')})
              </span>
            </button>
            {expandedSections.dueDateChanges && (
              <div className="border-t border-slate-200 px-6 py-4 dark:border-slate-700">
                {dueDateChangeApprovals.length > 0 ? (
                  <div className="space-y-4">{dueDateChangeApprovals.map(renderApprovalItem)}</div>
                ) : (
                  <p className="py-8 text-center text-sm text-slate-500">No due date requests</p>
                )}
              </div>
            )}
          </div>

          {items.length === 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm dark:border-slate-700 dark:bg-slate-800">
              <p className="text-slate-500 dark:text-slate-400">No approvals in this view</p>
            </div>
          )}

          {activeQuery.hasNextPage && (
            <div className="flex justify-center pt-4">
              <button
                type="button"
                onClick={() => activeQuery.fetchNextPage()}
                disabled={activeQuery.isFetchingNextPage}
                className="rounded-lg bg-indigo-600 px-6 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {activeQuery.isFetchingNextPage ? 'Loading…' : 'Load more'}
              </button>
            </div>
          )}
        </div>
      </main>

      <RejectionModal
        isOpen={showRejectionModal}
        onClose={() => {
          setShowRejectionModal(false);
          setSelectedItem(null);
        }}
        onConfirm={handleRejectConfirm}
        isLoading={rejectBusy}
        title="Reject"
        placeholder="Please provide a reason for rejection (optional):"
      />

      {approveTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => !approveBusy && setApproveTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl dark:bg-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-900/30">
                <svg
                  className="h-5 w-5 text-emerald-600 dark:text-emerald-400"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M5 13l4 4L19 7"
                  />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Confirm approval</h3>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Are you sure you want to approve{' '}
              <span className="font-medium text-slate-900 dark:text-slate-100">{approveTarget.title}</span>?
              This action cannot be undone.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setApproveTarget(null)}
                disabled={approveBusy}
                className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 disabled:opacity-50 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApproveConfirm}
                disabled={approveBusy}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {approveBusy ? 'Approving…' : 'Approve'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showSuggestChangesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl dark:bg-slate-800">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Suggest Changes</h3>
            <textarea
              value={suggestChangesText}
              onChange={(e) => setSuggestChangesText(e.target.value)}
              className="mt-4 w-full rounded-lg border border-slate-300 p-3 text-sm dark:border-slate-600 dark:bg-slate-900"
              rows={4}
              placeholder="Describe the changes needed…"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowSuggestChangesModal(false);
                  setSuggestChangesText('');
                }}
                className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSuggestChangesConfirm}
                disabled={rejectBusy}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                Submit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ApprovalBucket;
