import { useEffect, useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import ApprovalBox from '../components/ApprovalBox';
import CommentsPanel from '../components/CommentsPanel';
import TimelinePanel from '../components/TimelinePanel';
import { useToast } from '../hooks/useToast';
import ToastContainer from '../components/ToastContainer';

interface DocumentApprover {
  id: string;
  approverUserId: string;
  levelOrder: number;
  status: 'pending' | 'approved' | 'rejected' | 'changes_requested';
  comments?: string | null;
  suggestedChanges?: string | null;
  actionAt?: string | null;
  approver?: {
    id: string;
    name: string;
    email: string;
  } | null;
}

interface DocumentParticipant {
  id: string;
  userId?: string | null;
  name?: string | null;
  email?: string | null;
  role: string;
  user?: {
    id: string;
    name: string;
    email: string;
  } | null;
}

interface AgendaItem {
  id: string;
  itemNumber: number;
  title: string;
  description?: string | null;
  category: string;
  actionRequired: boolean;
  assignedToId?: string | null;
  dueDate?: string | null;
  status: string;
  priority?: string | null;
  assignedTo?: {
    id: string;
    name: string;
    email: string;
  } | null;
}

interface Document {
  id: string;
  title: string;
  status: string;
  sequenceNumber: number;
  version: number;
  meetingDate?: string | null;
  meetingTime?: string | null;
  meetingLocation?: string | null;
  meetingDuration?: string | null;
  summary?: string | null;
  notes?: string | null;
  conclusion?: string | null;
  createdById: string;
  createdAt: string;
  submittedAt?: string | null;
  approvedAt?: string | null;
  documentType?: {
    id: string;
    name: string;
    displayName: string;
  } | null;
  department?: {
    id: string;
    name: string;
  } | null;
  approvers?: DocumentApprover[];
  participants?: DocumentParticipant[];
  agendaItems?: AgendaItem[];
}

const SectionCard = ({
  title,
  subtitle,
  children,
  className = '',
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  className?: string;
}) => (
  <section className={`rounded-2xl border border-slate-200 bg-white shadow-sm transition-all hover:shadow-md dark:border-slate-700 dark:bg-slate-800 ${className}`}>
    <header className="border-b border-slate-100 px-3 py-2 sm:px-4 sm:py-3 dark:border-slate-700">
      <div>
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h2>
        {subtitle && (
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
        )}
      </div>
    </header>
    <div className="px-3 py-3 sm:px-4 sm:py-4">{children}</div>
  </section>
);

const DocumentDetailPage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toasts, showToast, removeToast } = useToast();
  
  const [document, setDocument] = useState<Document | null>(null);
  const [timeline, setTimeline] = useState<any[]>([]);
  const [comment, setComment] = useState('');
  const [commentBusy, setCommentBusy] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [approveBusy, setApproveBusy] = useState(false);
  const [rejectBusy, setRejectBusy] = useState(false);
  const [submitBusy, setSubmitBusy] = useState(false);

  useEffect(() => {
    if (id) {
      fetchDocument();
      fetchTimeline();
    }
  }, [id]);

  const fetchDocument = async () => {
    if (!id) return;
    try {
      setIsLoading(true);
      const response = await api.get(`/documents/${id}`);
      setDocument(response.data);
    } catch (error: any) {
      console.error('Failed to fetch document:', error);
      showToast(error.response?.data?.error || 'Failed to load document', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchTimeline = async () => {
    if (!id) return;
    try {
      // For now, we'll create a simple timeline from document data
      // In the future, this could be a dedicated endpoint
      const response = await api.get(`/documents/${id}`);
      const doc = response.data;
      
      const timelineItems: any[] = [];
      
      // Add creation event
      timelineItems.push({
        id: `create-${doc.id}`,
        type: 'activity',
        action: 'created',
        description: 'Document created',
        user: { id: doc.createdById, name: 'Creator' },
        createdAt: doc.createdAt,
      });

      // Add submission event
      if (doc.submittedAt) {
        timelineItems.push({
          id: `submit-${doc.id}`,
          type: 'activity',
          action: 'submitted',
          description: 'Document submitted for approval',
          createdAt: doc.submittedAt,
        });
      }

      // Add approval events
      if (doc.approvers) {
        doc.approvers.forEach((approver: any) => {
          if (approver.actionAt) {
            timelineItems.push({
              id: `approve-${approver.id}`,
              type: 'activity',
              action: approver.status === 'approved' ? 'approved' : approver.status === 'rejected' ? 'rejected' : 'pending',
              description: `${approver.status === 'approved' ? 'Approved' : approver.status === 'rejected' ? 'Rejected' : 'Pending approval'} by ${approver.approver?.name || 'Unknown'}`,
              user: approver.approver,
              createdAt: approver.actionAt,
            });
          }
        });
      }

      // Add comments if available (comments are already included in document response)
      if (doc.comments && Array.isArray(doc.comments)) {
        doc.comments.forEach((comment: any) => {
          timelineItems.push({
            id: comment.id,
            type: 'comment',
            action: 'commented',
            description: comment.content,
            user: comment.user || { id: '', name: 'Unknown', email: '' },
            createdAt: comment.createdAt,
          });
        });
      }

      // Sort by date
      timelineItems.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setTimeline(timelineItems);
    } catch (error) {
      console.error('Failed to fetch timeline:', error);
    }
  };

  const handleAddComment = async () => {
    const content = comment.trim();
    if (!content || !id) return;
    
    try {
      setCommentBusy(true);
      await api.post(`/documents/${id}/comments`, { content });
      setComment('');
      // Refresh both document and timeline to get updated comments
      await Promise.all([fetchDocument(), fetchTimeline()]);
      showToast('Comment added successfully', 'success');
    } catch (error: any) {
      console.error('Failed to add comment:', error);
      showToast(error.response?.data?.error || 'Failed to add comment', 'error');
    } finally {
      setCommentBusy(false);
    }
  };

  // Get approvers from document
  const approvers = useMemo(() => {
    return document?.approvers || [];
  }, [document]);

  // Check if current user can approve
  const canApprove = useMemo(() => {
    if (!user || !approvers.length) return false;
    return approvers.some(
      (a) => a.approverUserId === user.id && a.status === 'pending'
    );
  }, [user, approvers]);

  // Check if document is pending approval
  const isPendingApproval = useMemo(() => {
    return document?.status === 'submitted' || document?.status === 'changes_requested';
  }, [document]);

  // Check if user is creator
  const isCreator = useMemo(() => {
    return document?.createdById === user?.id;
  }, [document, user]);

  const handleApprove = async () => {
    if (!id || !user || approveBusy) return;
    
    try {
      setApproveBusy(true);
      await api.post(`/documents/${id}/approve`, { action: 'approve' });
      await fetchDocument();
      showToast('Document approved successfully! 🎉', 'success');
    } catch (error: any) {
      showToast(error.response?.data?.error || 'Failed to approve document', 'error');
    } finally {
      setApproveBusy(false);
    }
  };

  const handleReject = async () => {
    if (!id || !user || rejectBusy) return;
    
    const reason = window.prompt('Reason for rejection (optional):');
    if (reason === null) return; // User cancelled
    
    try {
      setRejectBusy(true);
      await api.post(`/documents/${id}/approve`, { 
        action: 'reject',
        comments: reason || undefined 
      });
      await fetchDocument();
      showToast('Document rejected', 'info');
    } catch (error: any) {
      showToast(error.response?.data?.error || 'Failed to reject document', 'error');
    } finally {
      setRejectBusy(false);
    }
  };

  const handleSubmit = async () => {
    if (!id || !isCreator || submitBusy) return;
    
    if (!confirm('Submit this document for approval? All attendees will be notified.')) {
      return;
    }
    
    try {
      setSubmitBusy(true);
      const response = await api.post(`/documents/${id}/submit`);
      // Refresh document and timeline after submission
      await Promise.all([fetchDocument(), fetchTimeline()]);
      showToast('Document submitted for approval! 📤', 'success');
    } catch (error: any) {
      console.error('Submit error:', error);
      console.error('Error response:', error.response?.data);
      const errorMessage = error.response?.data?.error || error.response?.data?.details || 'Failed to submit document';
      showToast(errorMessage, 'error');
    } finally {
      setSubmitBusy(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const styles = {
      draft: 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300',
      submitted: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
      approved: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
      rejected: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
      changes_requested: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
    };
    
    return (
      <span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
        styles[status as keyof typeof styles] || styles.draft
      }`}>
        {status.replace('_', ' ')}
      </span>
    );
  };

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center bg-slate-50 dark:bg-slate-900">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-indigo-400 border-t-transparent" />
          <p className="text-sm text-slate-500 dark:text-slate-300">Loading document…</p>
        </div>
      </div>
    );
  }

  if (!document) {
    return (
      <div className="flex h-full items-center justify-center bg-slate-50 dark:bg-slate-900">
        <div className="text-center">
          <p className="text-sm text-slate-500 dark:text-slate-300">Document not found</p>
          <button
            onClick={() => navigate('/documents')}
            className="mt-4 text-sm text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
          >
            ← Back to Documents
          </button>
        </div>
      </div>
    );
  }

  const allApproved = approvers.length > 0 && approvers.every(a => a.status === 'approved');
  const hasRejections = approvers.some(a => a.status === 'rejected');

  return (
    <div className="flex h-full flex-col bg-slate-50 dark:bg-slate-900">
      <ToastContainer toasts={toasts} onRemove={removeToast} />
      
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate('/documents')}
              className="rounded-lg p-2 text-slate-600 transition hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              aria-label="Back to documents"
            >
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
                  {document.title}
                </h1>
                {getStatusBadge(document.status)}
              </div>
              <div className="mt-1 flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                <span>#{document.sequenceNumber}</span>
                {document.documentType && (
                  <span className="flex items-center gap-1">
                    <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    {document.documentType.displayName}
                  </span>
                )}
                {document.department && (
                  <span className="flex items-center gap-1">
                    <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                    </svg>
                    {document.department.name}
                  </span>
                )}
              </div>
            </div>
          </div>
          
          {/* Action Buttons */}
          <div className="flex items-center gap-2">
            {isCreator && document.status === 'draft' && (
              <button
                onClick={handleSubmit}
                disabled={submitBusy}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitBusy ? 'Submitting...' : 'Submit for Approval'}
              </button>
            )}
            {isCreator && document.status === 'changes_requested' && (
              <button
                onClick={() => navigate(`/documents/${id}/edit`)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                Make Changes
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-7xl space-y-4 p-4 sm:p-6">
          {/* Document Overview */}
          <SectionCard title="Meeting Information" subtitle="Key details about this meeting">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {document.meetingDate && (
                <div>
                  <p className="text-xs uppercase tracking-wide text-slate-400 dark:text-slate-500">
                    Meeting Date
                  </p>
                  <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                    {format(new Date(document.meetingDate), 'PPP')}
                  </p>
                </div>
              )}
              {document.meetingTime && (
                <div>
                  <p className="text-xs uppercase tracking-wide text-slate-400 dark:text-slate-500">
                    Time
                  </p>
                  <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                    {document.meetingTime}
                  </p>
                </div>
              )}
              {document.meetingLocation && (
                <div>
                  <p className="text-xs uppercase tracking-wide text-slate-400 dark:text-slate-500">
                    Location
                  </p>
                  <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                    {document.meetingLocation}
                  </p>
                </div>
              )}
              {document.meetingDuration && (
                <div>
                  <p className="text-xs uppercase tracking-wide text-slate-400 dark:text-slate-500">
                    Duration
                  </p>
                  <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                    {document.meetingDuration}
                  </p>
                </div>
              )}
            </div>
          </SectionCard>

          {/* Approval Box - Beautiful and Prominent */}
          {approvers && approvers.length > 0 && (
            <ApprovalBox
              approvers={approvers.map(a => ({
                id: a.id,
                approverUserId: a.approverUserId,
                levelOrder: a.levelOrder,
                status: a.status === 'changes_requested' ? 'pending' : a.status as 'pending' | 'approved' | 'rejected',
                approvedAt: a.actionAt || null,
                approver: a.approver || null,
              }))}
              approvalType="attendee"
              taskId={document.id}
              onApprove={handleApprove}
              onReject={handleReject}
              canApprove={canApprove}
              isPending={isPendingApproval}
            />
          )}

          {/* Status Messages */}
          {allApproved && document.status !== 'approved' && (
            <div className="rounded-2xl border border-green-200 bg-green-50 p-4 dark:border-green-800 dark:bg-green-900/20">
              <div className="flex items-center gap-3">
                <svg className="h-6 w-6 text-green-600 dark:text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <div>
                  <p className="text-sm font-semibold text-green-900 dark:text-green-300">
                    All Approvals Received! ✅
                  </p>
                  <p className="mt-1 text-xs text-green-700 dark:text-green-400">
                    All attendees have approved this document. It's ready for finalization.
                  </p>
                </div>
              </div>
            </div>
          )}

          {hasRejections && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-4 dark:border-red-800 dark:bg-red-900/20">
              <div className="flex items-center gap-3">
                <svg className="h-6 w-6 text-red-600 dark:text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <div>
                  <p className="text-sm font-semibold text-red-900 dark:text-red-300">
                    Document Rejected
                  </p>
                  <p className="mt-1 text-xs text-red-700 dark:text-red-400">
                    Some attendees have rejected this document. Please review and make necessary changes.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Summary */}
          {document.summary && (
            <SectionCard title="Executive Summary" subtitle="Brief overview of the meeting">
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {document.summary}
              </p>
            </SectionCard>
          )}

          {/* Participants */}
          {document.participants && document.participants.length > 0 && (
            <SectionCard 
              title="Participants" 
              subtitle={`${document.participants.length} ${document.participants.length === 1 ? 'person' : 'people'} attended`}
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {document.participants.map((participant) => (
                  <div
                    key={participant.id}
                    className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-100 text-sm font-semibold text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300">
                      {(participant.user?.name || participant.name || 'U').charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                        {participant.user?.name || participant.name || 'Unknown'}
                      </p>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {participant.user?.email || participant.email || 'No email'}
                      </p>
                      <span className="mt-1 inline-block rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-300">
                        {participant.role}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </SectionCard>
          )}

          {/* Agenda Items */}
          {document.agendaItems && document.agendaItems.length > 0 && (
            <SectionCard 
              title="Agenda Items" 
              subtitle={`${document.agendaItems.length} ${document.agendaItems.length === 1 ? 'item' : 'items'} discussed`}
            >
              <div className="space-y-4">
                {document.agendaItems.map((item) => (
                  <div
                    key={item.id}
                    className="group rounded-lg border-l-4 border-indigo-500 bg-slate-50 p-4 transition hover:bg-slate-100 dark:bg-slate-800/50 dark:hover:bg-slate-800"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300">
                            {item.itemNumber}
                          </span>
                          <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {item.title}
                          </h4>
                        </div>
                        {item.description && (
                          <p className="ml-9 text-sm text-slate-600 dark:text-slate-400">
                            {item.description}
                          </p>
                        )}
                        {item.actionRequired && (
                          <div className="mt-3 ml-9 flex flex-wrap items-center gap-3 text-xs">
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-1 font-semibold text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
                              <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                              </svg>
                              Action Required
                            </span>
                            {item.assignedTo && (
                              <span className="text-slate-500 dark:text-slate-400">
                                Assigned to: <span className="font-medium">{item.assignedTo.name}</span>
                              </span>
                            )}
                            {item.dueDate && (
                              <span className="text-slate-500 dark:text-slate-400">
                                Due: {format(new Date(item.dueDate), 'MMM d, yyyy')}
                              </span>
                            )}
                            {item.priority && (
                              <span className={`rounded-full px-2 py-1 font-semibold ${
                                item.priority === 'high' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300' :
                                item.priority === 'medium' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300' :
                                'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300'
                              }`}>
                                {item.priority} priority
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </SectionCard>
          )}

          {/* Notes */}
          {document.notes && (
            <SectionCard title="Additional Notes">
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {document.notes}
              </p>
            </SectionCard>
          )}

          {/* Conclusion */}
          {document.conclusion && (
            <SectionCard title="Conclusion">
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {document.conclusion}
              </p>
            </SectionCard>
          )}

          {/* Comments Panel */}
          <CommentsPanel
            taskId={document.id}
            comments={(timeline.filter(t => t.type === 'comment') as any).map((c: any) => ({
              id: c.id,
              content: c.description || c.content,
              createdAt: c.createdAt,
              user: c.user,
            })) || []}
            commentValue={comment}
            onChangeComment={setComment}
            onSubmit={handleAddComment}
            isSubmitting={commentBusy}
          />

          {/* Timeline Panel - Filter out comments (they show in CommentsPanel) */}
          <TimelinePanel items={timeline.filter(t => t.type !== 'comment')} />
        </div>
      </main>
    </div>
  );
};

export default DocumentDetailPage;

