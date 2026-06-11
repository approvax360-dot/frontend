import React, { useEffect, useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import CommentsPanel from '../components/CommentsPanel';
import TimelinePanel from '../components/TimelinePanel';
import { useToast } from '../hooks/useToast';
import ToastContainer from '../components/ToastContainer';
import PreReadPanel from '../components/mom/PreReadPanel';
import VersionHistory from '../components/mom/VersionHistory';
import MeetingIntelligencePanel from '../components/mom/MeetingIntelligencePanel';
import MeetingRsvpStrip from '../components/mom/MeetingRsvpStrip';
import CarriedForwardSection, {
  getCarriedItems,
  isCarriedOrContainer,
} from '../components/mom/CarriedForwardSection';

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
  invitationStatus?: string;
  user?: {
    id: string;
    name: string;
    email: string;
  } | null;
}

interface AgendaItem {
  id: string;
  itemNumber: number;
  displayNumber?: string;
  title: string;
  description?: string | null;
  category: string;
  actionRequired: boolean;
  parentAgendaItemId?: string | null;
  assignedToId?: string | null;
  reportToId?: string | null;
  dueDate?: string | null;
  status: string;
  priority?: string | null;
  taskId?: string | null;
  isCarriedForward?: boolean;
  discussedAt?: string | null;
  discussionNotes?: string | null;
  assignedTo?: {
    id: string;
    name: string;
    email: string;
  } | null;
  reportTo?: {
    id: string;
    name: string;
    email: string;
  } | null;
}

interface Document {
  id: string;
  title: string;
  status: string;
  meetingPhase?: string;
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
  projectId?: string;
  project?: {
    id: string;
    name: string;
  } | null;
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

  // Phase 1 fields
  meetingType?: string | null;
  meetingPriority?: string | null;
  confidentiality?: string | null;
  chairUserId?: string | null;
  chair?: { id: string; name: string; email: string } | null;
  recurrenceType?: string | null;
  recurrenceRule?: string | null;
  meetingSeriesId?: string | null;
  nextMeetingDate?: string | null;
  parentMeetingId?: string | null;
  parentMeeting?: {
    id: string;
    title: string;
    sequenceNumber: number;
    meetingDate?: string | null;
    status: string;
  } | null;
  continuationType?: string | null;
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
  const [showSuggestChangesModal, setShowSuggestChangesModal] = useState(false);
  const [suggestChangesText, setSuggestChangesText] = useState('');
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());
  const [generateTasksBusy, setGenerateTasksBusy] = useState(false);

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
      console.error('Error response:', error.response?.data);
      
      // Handle 404 specifically
      if (error.response?.status === 404) {
        const errorMessage = error.response?.data?.error || 'Document not found';
        showToast(errorMessage + '. It may have been deleted.', 'error');
        // Redirect to documents list after a delay
        setTimeout(() => navigate('/documents'), 2000);
      } else {
        const errorMessage = error.response?.data?.details || error.response?.data?.error || 'Failed to load document';
        showToast(errorMessage, 'error');
      }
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
            const statusText = approver.status === 'approved' 
              ? 'Approved' 
              : approver.status === 'rejected' 
              ? 'Rejected' 
              : approver.status === 'changes_requested'
              ? 'Requested Changes'
              : 'Pending approval';
            
            let description = `${statusText} by ${approver.approver?.name || 'Unknown'}`;
            if (approver.status === 'changes_requested' && approver.comments) {
              description += `: ${approver.comments}`;
            }
            
            timelineItems.push({
              id: `approve-${approver.id}`,
              type: 'activity',
              action: approver.status === 'approved' ? 'approved' : approver.status === 'rejected' ? 'rejected' : approver.status === 'changes_requested' ? 'changes_requested' : 'pending',
              description,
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

  // Check if current user can approve (only if they have pending status, not changes_requested)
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

  const canRunMeeting = useMemo(() => {
    if (!document || !user) return false;
    const isChair = document.chairUserId === user.id;
    const isAdmin = user.role === 'admin';
    return isCreator || isChair || isAdmin;
  }, [document, user, isCreator]);

  const handleStartMeeting = async () => {
    if (!id) return;
    try {
      await api.patch(`/documents/${id}/meeting-phase`, { meetingPhase: 'live' });
      navigate(`/documents/${id}/session`);
    } catch (error: any) {
      showToast(error.response?.data?.error || 'Could not start meeting', 'error');
    }
  };

  const handleApprove = async () => {
    if (!id || !user || approveBusy) return;
    
    try {
      setApproveBusy(true);
      const response = await api.post(`/documents/${id}/approve`, { action: 'approve' });
      if (response.data) {
        setDocument((prev) => prev ? { ...prev, ...response.data } : prev);
      }
      await Promise.all([fetchDocument(), fetchTimeline()]);
      showToast('Document approved successfully! 🎉', 'success');
    } catch (error: any) {
      showToast(error.response?.data?.error || 'Failed to approve document', 'error');
    } finally {
      setApproveBusy(false);
    }
  };

  const handleSuggestChanges = async () => {
    if (!id || !user || rejectBusy) return;
    
    if (!suggestChangesText.trim()) {
      showToast('Please describe the changes you would like', 'error');
      return;
    }
    
    try {
      setRejectBusy(true);
      await api.post(`/documents/${id}/approve`, { 
        action: 'suggest_changes',
        comments: suggestChangesText.trim()
      });
      await Promise.all([fetchDocument(), fetchTimeline()]);
      setShowSuggestChangesModal(false);
      setSuggestChangesText('');
      showToast('Changes suggested successfully! The comment has been added.', 'success');
    } catch (error: any) {
      showToast(error.response?.data?.error || 'Failed to suggest changes', 'error');
    } finally {
      setRejectBusy(false);
    }
  };

  const handleReject = async () => {
    if (!id || !user || rejectBusy) return;
    
    const reason = window.prompt('Please provide a reason for rejection (optional):');
    if (reason === null) return; // User cancelled
    
    try {
      setRejectBusy(true);
      await api.post(`/documents/${id}/approve`, { 
        action: 'reject',
        comments: reason || undefined 
      });
      await fetchDocument();
      showToast('Document rejected', 'success');
    } catch (error: any) {
      showToast(error.response?.data?.error || 'Failed to reject document', 'error');
    } finally {
      setRejectBusy(false);
    }
  };

  const handleSubmit = async () => {
    if (!id || !isCreator || submitBusy) return;
    
    const isResubmit = document?.status === 'changes_requested';
    const confirmMessage = isResubmit 
      ? 'Resubmit this document for approval? All attendees will be notified again.'
      : 'Submit this document for approval? All attendees will be notified.';
    
    if (!confirm(confirmMessage)) {
      return;
    }
    
    try {
      setSubmitBusy(true);
      const response = await api.post(`/documents/${id}/submit`);
      if (response.data) {
        setDocument((prev) => prev ? { ...prev, ...response.data } : prev);
      }
      await Promise.all([fetchDocument(), fetchTimeline()]);
      const taskInfo = response.data?._taskCreation;
      const taskMsg = taskInfo?.created > 0 ? ` ${taskInfo.created} task(s) created.` : '';
      showToast((isResubmit ? 'Document resubmitted for approval!' : 'Document submitted for approval!') + taskMsg + ' 📤', 'success');
    } catch (error: any) {
      console.error('Submit error:', error);
      console.error('Error response:', error.response?.data);
      const errorMessage = error.response?.data?.error || error.response?.data?.details || 'Failed to submit document';
      showToast(errorMessage, 'error');
    } finally {
      setSubmitBusy(false);
    }
  };

  const handleGenerateTasks = async () => {
    if (!id || generateTasksBusy) return;
    try {
      setGenerateTasksBusy(true);
      const response = await api.post(`/documents/${id}/generate-tasks`);
      const { created, skipped, errors } = response.data;
      if (response.data.agendaItems) {
        setDocument((prev) => prev ? { ...prev, agendaItems: response.data.agendaItems } : prev);
      }
      await fetchDocument();
      if (created > 0) {
        showToast(`${created} task(s) created successfully!`, 'success');
      } else if (skipped > 0) {
        showToast('All tasks already exist.', 'success');
      } else if (errors?.length > 0) {
        showToast(`Task creation failed: ${errors[0].message}`, 'error');
      } else {
        showToast('No eligible action items found (need assignee set).', 'error');
      }
    } catch (error: any) {
      showToast(error.response?.data?.error || 'Failed to generate tasks', 'error');
    } finally {
      setGenerateTasksBusy(false);
    }
  };

  const toggleItem = (itemId: string) => {
    setExpandedItems(prev => {
      const next = new Set(prev);
      if (next.has(itemId)) {
        next.delete(itemId);
      } else {
        next.add(itemId);
      }
      return next;
    });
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
  const hasChangesRequested = approvers.some(a => a.status === 'changes_requested') || document?.status === 'changes_requested';
  
  // Allow editing if:
  // 1. Status is 'draft' or 'changes_requested'
  // 2. Status is 'submitted' but not all approvers have approved (still in approval process)
  const canEdit = document?.status === 'draft' || 
                  hasChangesRequested ||
                  (document?.status === 'submitted' && !allApproved && approvers.length > 0);

  return (
    <div className="flex h-full flex-col bg-slate-50 dark:bg-slate-900 print:bg-white">
      <style>{`
        @page {
          size: A4 landscape;
          margin: 1cm;
        }
        @media print {
          .no-print { display: none !important; }
          body { background: white !important; }
          .print\\:bg-white { background: white !important; }
          .print\\:text-black { color: black !important; }
          .print\\:border { border: 1px solid #cbd5e1 !important; }
          .print\\:border-r { border-right: 1px solid #cbd5e1 !important; }
          .print\\:border-b { border-bottom: 1px solid #cbd5e1 !important; }
          .print\\:border-slate-300 { border-color: #cbd5e1 !important; }
          .print\\:bg-slate-100 { background-color: #f1f5f9 !important; }
          .print\\:bg-transparent { background: transparent !important; }
          .print\\:overflow-visible { overflow: visible !important; }
          .print\\:table-header-group { display: table-header-group !important; }
          .print\\:hover\\:bg-transparent:hover { background: transparent !important; }
          .print\\:block { display: block !important; }
          .print\\:hidden { display: none !important; }
          header, .no-print, nav, aside, footer { display: none !important; }
          main { padding: 20px !important; margin: 0 !important; max-height: none !important; height: auto !important; }
          .print-content { padding: 0 !important; margin: 0 !important; max-height: none !important; height: auto !important; }
          section { page-break-inside: avoid; margin-bottom: 20px; }
          .section-card { 
            page-break-inside: auto !important; 
            break-inside: auto !important;
            orphans: 1 !important;
            widows: 1 !important;
            height: auto !important;
            max-height: none !important;
            overflow: visible !important;
          }
          table { page-break-inside: auto !important; break-inside: auto !important; border-collapse: collapse !important; table-layout: auto !important; width: 100% !important; }
          thead { display: table-header-group !important; }
          tbody { display: table-row-group !important; }
          tr { page-break-inside: avoid !important; break-inside: avoid !important; page-break-after: auto !important; }
          td, th { page-break-inside: avoid !important; break-inside: avoid !important; }
          .agenda-descriptions { 
            page-break-inside: auto !important; 
            break-inside: auto !important;
            display: block !important;
            orphans: 1 !important;
            widows: 1 !important;
            height: auto !important;
            max-height: none !important;
            overflow: visible !important;
            position: relative !important;
          }
          .agenda-description-item { 
            page-break-inside: avoid !important; 
            break-inside: avoid !important; 
            page-break-after: auto !important;
            page-break-before: auto !important;
            display: block !important;
            visibility: visible !important;
            opacity: 1 !important;
            margin-bottom: 0.5rem !important;
            height: auto !important;
            max-height: none !important;
            position: relative !important;
          }
          /* Ensure description container allows all items to flow */
          .agenda-descriptions > div {
            height: auto !important;
            max-height: none !important;
            overflow: visible !important;
            display: block !important;
            position: relative !important;
          }
          /* Prevent last item from being cut off - force it to render */
          .agenda-description-item:last-child,
          .agenda-description-item-last {
            page-break-after: auto !important;
            page-break-before: auto !important;
            margin-bottom: 0 !important;
            display: block !important;
            visibility: visible !important;
            opacity: 1 !important;
            height: auto !important;
            max-height: none !important;
            overflow: visible !important;
            position: relative !important;
            /* Force last item to always render on next page if needed */
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
          /* Ensure ALL agenda description items are visible */
          .agenda-description-item:nth-child(n) {
            display: block !important;
            visibility: visible !important;
            opacity: 1 !important;
            height: auto !important;
            max-height: none !important;
          }
          /* Force render for 8th item specifically */
          .agenda-description-item[data-item-number="8"],
          .agenda-description-item[data-item-index="7"] {
            display: block !important;
            visibility: visible !important;
            opacity: 1 !important;
            height: auto !important;
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }
          .print-header { margin-bottom: 30px; padding-bottom: 20px; border-bottom: 2px solid #000; }
          /* Ensure table container doesn't restrict height */
          .overflow-x-auto { overflow: visible !important; max-height: none !important; height: auto !important; }
          /* Prevent any height restrictions on main content */
          /* Ensure all table rows are visible and can flow across pages */
          tbody tr { display: table-row !important; visibility: visible !important; opacity: 1 !important; }
          /* Prevent table from being cut off */
          .section-card > div { height: auto !important; max-height: none !important; overflow: visible !important; }
          /* Force all content to be visible */
          * { 
            max-height: none !important;
            overflow: visible !important;
          }
          /* Specific fix for agenda items container */
          .agenda-descriptions,
          .agenda-descriptions * {
            max-height: none !important;
            height: auto !important;
            overflow: visible !important;
          }
        }
      `}</style>
      <ToastContainer toasts={toasts} onRemove={removeToast} />
      
      {/* Header */}
      <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/95">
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
          <div className="no-print flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              Print / Save as PDF
            </button>
            {isCreator && document.status === 'draft' && (
              <button
                onClick={handleSubmit}
                disabled={submitBusy}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitBusy ? 'Submitting...' : 'Submit for Approval'}
              </button>
            )}
            {canRunMeeting && document.status === 'draft' && document.meetingPhase !== 'finalized' && (
              <button
                onClick={() =>
                  document.meetingPhase === 'live'
                    ? navigate(`/documents/${id}/session`)
                    : handleStartMeeting()
                }
                className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700"
              >
                {document.meetingPhase === 'live' ? 'Continue session' : 'Start meeting'}
              </button>
            )}
            {isCreator && canEdit && (
              <button
                onClick={() => navigate(`/documents/${id}/edit`)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                Edit
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto print:overflow-visible">
        <div className="mx-auto w-full max-w-7xl space-y-4 p-4 sm:p-6 print:p-0 print-content">
          {/* Print-Only Header */}
          <div className="hidden print:block print-header mb-6 print:mb-8">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 print:text-black mb-4">
              {document.title}
            </h1>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 print:grid-cols-3">
              {document.project && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 print:text-black print:font-bold">
                    Project
                  </p>
                  <p className="mt-1 text-base font-medium text-slate-900 dark:text-slate-100 print:text-black">
                    {document.project.name}
                  </p>
                </div>
              )}
              {document.department && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 print:text-black print:font-bold">
                    Department
                  </p>
                  <p className="mt-1 text-base font-medium text-slate-900 dark:text-slate-100 print:text-black">
                    {document.department.name}
                  </p>
                </div>
              )}
              {document.documentType && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 print:text-black print:font-bold">
                    Document Type
                  </p>
                  <p className="mt-1 text-base font-medium text-slate-900 dark:text-slate-100 print:text-black">
                    {document.documentType.displayName}
                  </p>
                </div>
              )}
            </div>
            {document.meetingDate && (
              <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-700 print:border-t print:border-black">
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 print:grid-cols-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 print:text-black print:font-bold">
                      Meeting Date
                    </p>
                    <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100 print:text-black">
                      {format(new Date(document.meetingDate), 'PPP')}
                    </p>
                  </div>
                  {document.meetingTime && (
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 print:text-black print:font-bold">
                        Time
                      </p>
                      <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100 print:text-black">
                        {document.meetingTime}
                      </p>
                    </div>
                  )}
                  {document.meetingLocation && (
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 print:text-black print:font-bold">
                        Location
                      </p>
                      <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100 print:text-black">
                        {document.meetingLocation}
                      </p>
                    </div>
                  )}
                  {document.meetingDuration && (
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 print:text-black print:font-bold">
                        Duration
                      </p>
                      <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100 print:text-black">
                        {document.meetingDuration}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Meeting Details - Combined Project, Department, and Meeting Info */}
          {(document.project || document.department || document.meetingDate) && (
            <div className="print:hidden">
              <SectionCard 
                title="Meeting Details" 
                subtitle="Project, organization, and meeting information"
              >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {document.project && (
                    <div>
                      <p className="text-xs uppercase tracking-wide text-slate-400 dark:text-slate-500">
                        Project
                      </p>
                      <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                        {document.project.name}
                      </p>
                    </div>
                  )}
                  {document.department && (
                    <div>
                      <p className="text-xs uppercase tracking-wide text-slate-400 dark:text-slate-500">
                        Department
                      </p>
                      <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                        {document.department.name}
                      </p>
                    </div>
                  )}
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
            </div>
          )}

          {/* Phase 1: Meeting Identity & Continuation Strip */}
          {(document.meetingType ||
            document.meetingPriority ||
            document.confidentiality ||
            document.chair ||
            document.recurrenceType ||
            document.parentMeeting ||
            document.continuationType) && (
            <div className="no-print mb-3">
              <SectionCard title="Meeting Identity" subtitle="Type, governance, and continuation context">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {document.meetingType && (
                    <div>
                      <p className="text-[11px] uppercase tracking-wide text-slate-400 dark:text-slate-500">Type</p>
                      <p className="mt-0.5 text-sm font-medium capitalize text-slate-900 dark:text-slate-100">
                        {document.meetingType.replace('_', ' ')}
                      </p>
                    </div>
                  )}
                  {document.meetingPriority && (
                    <div>
                      <p className="text-[11px] uppercase tracking-wide text-slate-400 dark:text-slate-500">Priority</p>
                      <p
                        className={`mt-0.5 text-sm font-medium capitalize ${
                          document.meetingPriority === 'critical'
                            ? 'text-red-600 dark:text-red-400'
                            : document.meetingPriority === 'high'
                            ? 'text-orange-600 dark:text-orange-400'
                            : 'text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {document.meetingPriority}
                      </p>
                    </div>
                  )}
                  {document.confidentiality && (
                    <div>
                      <p className="text-[11px] uppercase tracking-wide text-slate-400 dark:text-slate-500">
                        Confidentiality
                      </p>
                      <p className="mt-0.5 text-sm font-medium capitalize text-slate-700 dark:text-slate-200">
                        {document.confidentiality}
                      </p>
                    </div>
                  )}
                  {document.chair?.name && (
                    <div>
                      <p className="text-[11px] uppercase tracking-wide text-slate-400 dark:text-slate-500">
                        Chair / Owner
                      </p>
                      <p className="mt-0.5 text-sm font-medium text-slate-900 dark:text-slate-100">
                        {document.chair.name}
                      </p>
                    </div>
                  )}
                  {document.recurrenceType && document.recurrenceType !== 'one_time' && (
                    <div>
                      <p className="text-[11px] uppercase tracking-wide text-slate-400 dark:text-slate-500">
                        Recurrence
                      </p>
                      <p className="mt-0.5 text-sm font-medium capitalize text-slate-700 dark:text-slate-200">
                        {document.recurrenceType}
                      </p>
                    </div>
                  )}
                  {document.nextMeetingDate && (
                    <div>
                      <p className="text-[11px] uppercase tracking-wide text-slate-400 dark:text-slate-500">
                        Next Meeting
                      </p>
                      <p className="mt-0.5 text-sm font-medium text-slate-700 dark:text-slate-200">
                        {format(new Date(document.nextMeetingDate), 'PPP')}
                      </p>
                    </div>
                  )}
                  {document.parentMeeting && (
                    <div className="sm:col-span-2 lg:col-span-2">
                      <p className="text-[11px] uppercase tracking-wide text-slate-400 dark:text-slate-500">
                        Continuation From
                      </p>
                      <button
                        type="button"
                        onClick={() => navigate(`/documents/${document.parentMeeting!.id}`)}
                        className="mt-0.5 text-left text-sm font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
                      >
                        #{document.parentMeeting.sequenceNumber} · {document.parentMeeting.title}
                        {document.parentMeeting.meetingDate && (
                          <span className="ml-1 text-xs text-slate-500">
                            ({new Date(document.parentMeeting.meetingDate).toLocaleDateString()})
                          </span>
                        )}
                      </button>
                      {document.continuationType && (
                        <p className="text-xs capitalize text-slate-500 dark:text-slate-400">
                          {document.continuationType.replace('_', ' ')}
                        </p>
                      )}
                    </div>
                  )}
                  {document.meetingSeriesId && (
                    <div className="sm:col-span-2 lg:col-span-2 flex items-end">
                      <button
                        type="button"
                        onClick={() => navigate(`/documents/series/${document.meetingSeriesId}`)}
                        className="text-sm font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
                      >
                        View entire meeting series →
                      </button>
                    </div>
                  )}
                </div>
              </SectionCard>
            </div>
          )}

          {/* RSVP + Pre-Read */}
          {document.participants && document.participants.length > 0 && (
            <div className="no-print mb-3">
              <MeetingRsvpStrip participants={document.participants} />
            </div>
          )}

          {/* Phase 2.1: Pre-Read context (only when there's a parent meeting or sibling history) */}
          {(document.parentMeeting || document.meetingSeriesId) && id && (
            <div className="no-print mb-3">
              {/* Pre-read is prep material: collapse it once the meeting is finished */}
              <PreReadPanel documentId={id} defaultCollapsed={document.meetingPhase === 'finalized'} />
            </div>
          )}

          {/* Phase 2.2: Meeting Intelligence (rule-based today, pluggable to AI later) */}
          {id && (
            <div className="no-print mb-3">
              <MeetingIntelligencePanel
                documentId={id}
                defaultCollapsed={document.meetingPhase !== 'finalized'}
                showCarryForwardSuggestions={document.meetingPhase === 'finalized'}
                onJumpToAgendaItem={(agendaItemId) => {
                  // The agenda items table only renders top-level rows; for nested action items
                  // we fall back to scrolling to the parent agenda row.
                  let targetId = agendaItemId;
                  const item = (document?.agendaItems || []).find((a) => a.id === agendaItemId);
                  if (item?.parentAgendaItemId) targetId = item.parentAgendaItemId;
                  const el = window.document.getElementById(`agenda-item-${targetId}`);
                  if (el) {
                    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    el.classList.add('ring-2', 'ring-violet-400');
                    setTimeout(() => el.classList.remove('ring-2', 'ring-violet-400'), 1800);
                  }
                }}
              />
            </div>
          )}

          {/* Phase 1: Action item readiness banner (creator-only, when document is editable) */}
          {isCreator &&
            (document.status === 'draft' ||
              document.status === 'changes_requested' ||
              document.status === 'submitted') &&
            (() => {
              const ais = (document.agendaItems || []).filter((a) => a.category === 'action_item');
              const incomplete = ais.filter(
                (a) =>
                  !a.assignedToId ||
                  !a.dueDate ||
                  !a.reportToId ||
                  !a.title?.trim()
              );
              if (ais.length === 0 || incomplete.length === 0) return null;
              return (
                <div className="no-print mb-3 rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-800/40 dark:bg-amber-900/20">
                  <div className="flex items-start gap-2">
                    <svg className="h-5 w-5 flex-shrink-0 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
                    </svg>
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                        {incomplete.length} action item{incomplete.length > 1 ? 's' : ''} cannot create tasks yet
                      </p>
                      <p className="mt-0.5 text-xs text-amber-800 dark:text-amber-300">
                        Each action item needs a title, assignee, due date and approver (Report To). Tasks are
                        auto-created when the first approver approves; missing items will be skipped with a clear reason.
                      </p>
                      <button
                        type="button"
                        onClick={() => navigate(`/documents/${id}/edit`)}
                        className="mt-2 rounded-md bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                      >
                        Edit MOM
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}

          {/* Status Messages - More Compact */}
          <div className="no-print space-y-3">
            {allApproved && document.status !== 'approved' && (
              <div className="rounded-lg border border-green-200 bg-green-50 p-3 dark:border-green-800 dark:bg-green-900/20">
                <div className="flex items-center gap-2">
                  <svg className="h-5 w-5 text-green-600 dark:text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-green-900 dark:text-green-300">
                      All Approvals Received! ✅
                    </p>
                    <p className="text-xs text-green-700 dark:text-green-400">
                      All attendees have approved this document.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {hasChangesRequested && (
              <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 dark:border-blue-800 dark:bg-blue-900/20">
                <div className="flex items-center gap-2">
                  <svg className="h-5 w-5 text-blue-600 dark:text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                  </svg>
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-blue-900 dark:text-blue-300">
                      Changes Requested
                    </p>
                    <p className="text-xs text-blue-700 dark:text-blue-400">
                      {document?.rejectionReason 
                        ? document.rejectionReason
                        : 'An attendee has requested changes. Please review and resubmit.'}
                    </p>
                    {isCreator && (
                      <button
                        onClick={handleSubmit}
                        disabled={submitBusy}
                        className="mt-2 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
                      >
                        {submitBusy ? 'Resubmitting...' : 'Resubmit for Approval'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {hasRejections && !hasChangesRequested && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 dark:border-red-800 dark:bg-red-900/20">
                <div className="flex items-center gap-2">
                  <svg className="h-5 w-5 text-red-600 dark:text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <div>
                    <p className="text-sm font-semibold text-red-900 dark:text-red-300">
                      Document Rejected
                    </p>
                    <p className="text-xs text-red-700 dark:text-red-400">
                      Some attendees have rejected this document.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Summary */}
          {document.summary && (
            <SectionCard title="Executive Summary" subtitle="Brief overview of the meeting">
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {document.summary}
              </p>
            </SectionCard>
          )}

          {/* Attendees - Enhanced with Approval Status */}
          {document.participants && document.participants.length > 0 && (
            <SectionCard 
              title="Attendees & Approval Status" 
              subtitle={`${document.participants.filter(p => p.role === 'attendee').length} attended${document.participants.filter(p => p.role === 'cc').length > 0 ? `, ${document.participants.filter(p => p.role === 'cc').length} in CC` : ''}${approvers.length > 0 ? ` • ${approvers.filter(a => a.status === 'approved').length}/${approvers.length} approved` : ''}`}
            >
              {/* Action Buttons for Current User if they can approve - Above Table */}
              {canApprove && isPendingApproval && (
                <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50 p-3 dark:border-indigo-800 dark:bg-indigo-900/20">
                  <div className="flex items-center gap-2 text-sm font-semibold text-indigo-900 dark:text-indigo-300">
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    Your Approval Required
                  </div>
                  <div className="ml-auto flex gap-2">
                    <button
                      onClick={handleApprove}
                      disabled={approveBusy}
                      className="rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {approveBusy ? 'Approving...' : 'Approve'}
                    </button>
                    <button
                      onClick={() => setShowSuggestChangesModal(true)}
                      disabled={rejectBusy}
                      className="rounded-lg border border-blue-300 bg-white px-4 py-2 text-sm font-semibold text-blue-600 transition hover:bg-blue-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed dark:border-blue-700 dark:bg-slate-800 dark:text-blue-400 dark:hover:bg-blue-900/20"
                    >
                      Suggest Changes
                    </button>
                    <button
                      onClick={handleReject}
                      disabled={true}
                      className="cursor-not-allowed rounded-lg border border-slate-300 bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-500 opacity-50 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400"
                      title="Reject is not available for documents"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              )}

              <div className="overflow-x-auto print:overflow-visible">
                <table className="w-full border-collapse print:border print:border-slate-300">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/50 print:bg-slate-100 print:border-b print:border-slate-300">
                      <th className="px-3 py-1.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 print:text-black print:border-r print:border-slate-300">Name</th>
                      <th className="px-3 py-1.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 print:text-black print:border-r print:border-slate-300">Email</th>
                      <th className="px-3 py-1.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 print:text-black print:border-r print:border-slate-300">Role</th>
                      <th className="px-3 py-1.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 print:text-black print:border-r print:border-slate-300">Approval Status</th>
                      <th className="px-3 py-1.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 print:text-black">Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {/* Attendees first */}
                    {document.participants
                      .filter(p => p.role === 'attendee')
                      .map((participant) => {
                        // Find matching approver by userId
                        const approver = approvers.find(a => 
                          a.approverUserId === (participant.user?.id || participant.userId)
                        );
                        
                        return (
                          <tr
                            key={participant.id}
                            className="border-b border-slate-100 dark:border-slate-700/50 print:border-b print:border-slate-300"
                          >
                            <td className="px-3 py-2 text-sm font-medium text-slate-900 dark:text-slate-100 print:text-black print:border-r print:border-slate-300">
                              {participant.user?.name || participant.name || 'Unknown'}
                            </td>
                            <td className="px-3 py-2 text-sm text-slate-600 dark:text-slate-400 print:text-black print:border-r print:border-slate-300">
                              {participant.user?.email || participant.email || 'No email'}
                            </td>
                            <td className="px-3 py-2 text-sm text-slate-600 dark:text-slate-400 print:text-black print:border-r print:border-slate-300">
                              <span className="inline-block rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-semibold text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300 print:bg-transparent print:border print:border-slate-300 print:text-black">
                                Attendee
                              </span>
                            </td>
                            <td className="px-3 py-2 text-sm text-slate-600 dark:text-slate-400 print:text-black print:border-r print:border-slate-300">
                              {approver ? (
                                <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${
                                  approver.status === 'approved' 
                                    ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300 print:bg-transparent print:border print:border-slate-300 print:text-black' :
                                  approver.status === 'rejected' 
                                    ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300 print:bg-transparent print:border print:border-slate-300 print:text-black' :
                                  approver.status === 'changes_requested' 
                                    ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300 print:bg-transparent print:border print:border-slate-300 print:text-black' :
                                  'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300 print:bg-transparent print:border print:border-slate-300 print:text-black'
                                }`}>
                                  {approver.status === 'approved' && (
                                    <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                    </svg>
                                  )}
                                  {approver.status === 'rejected' && (
                                    <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                    </svg>
                                  )}
                                  {approver.status === 'changes_requested' && (
                                    <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                    </svg>
                                  )}
                                  {approver.status === 'pending' && (
                                    <svg className="h-3 w-3 animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                  )}
                                  <span className="capitalize">
                                    {approver.status === 'changes_requested' ? 'Changes Requested' : approver.status}
                                  </span>
                                </span>
                              ) : (
                                <span className="text-xs text-slate-400 dark:text-slate-500 print:text-slate-500">
                                  Not an approver
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2 text-sm text-slate-600 dark:text-slate-400 print:text-black">
                              {approver?.actionAt ? (
                                format(new Date(approver.actionAt), 'MMM d, yyyy')
                              ) : (
                                approver ? '-' : '-'
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    {/* CC participants */}
                    {document.participants
                      .filter(p => p.role === 'cc')
                      .map((participant) => {
                        // Find matching approver by userId
                        const approver = approvers.find(a => 
                          a.approverUserId === (participant.user?.id || participant.userId)
                        );
                        
                        return (
                          <tr
                            key={participant.id}
                            className="border-b border-slate-100 dark:border-slate-700/50 print:border-b print:border-slate-300"
                          >
                            <td className="px-3 py-2 text-sm font-medium text-slate-900 dark:text-slate-100 print:text-black print:border-r print:border-slate-300">
                              {participant.user?.name || participant.name || 'Unknown'}
                            </td>
                            <td className="px-3 py-2 text-sm text-slate-600 dark:text-slate-400 print:text-black print:border-r print:border-slate-300">
                              {participant.user?.email || participant.email || 'No email'}
                            </td>
                            <td className="px-3 py-2 text-sm text-slate-600 dark:text-slate-400 print:text-black print:border-r print:border-slate-300">
                              <span className="inline-block rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-300 print:bg-transparent print:border print:border-slate-300 print:text-black">
                                CC
                              </span>
                            </td>
                            <td className="px-3 py-2 text-sm text-slate-600 dark:text-slate-400 print:text-black print:border-r print:border-slate-300">
                              {approver ? (
                                <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${
                                  approver.status === 'approved' 
                                    ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300 print:bg-transparent print:border print:border-slate-300 print:text-black' :
                                  approver.status === 'rejected' 
                                    ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300 print:bg-transparent print:border print:border-slate-300 print:text-black' :
                                  approver.status === 'changes_requested' 
                                    ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300 print:bg-transparent print:border print:border-slate-300 print:text-black' :
                                  'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300 print:bg-transparent print:border print:border-slate-300 print:text-black'
                                }`}>
                                  {approver.status === 'approved' && (
                                    <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                    </svg>
                                  )}
                                  {approver.status === 'rejected' && (
                                    <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                    </svg>
                                  )}
                                  {approver.status === 'changes_requested' && (
                                    <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                    </svg>
                                  )}
                                  {approver.status === 'pending' && (
                                    <svg className="h-3 w-3 animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                  )}
                                  <span className="capitalize">
                                    {approver.status === 'changes_requested' ? 'Changes Requested' : approver.status}
                                  </span>
                                </span>
                              ) : (
                                <span className="text-xs text-slate-400 dark:text-slate-500 print:text-slate-500">
                                  Not an approver
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2 text-sm text-slate-600 dark:text-slate-400 print:text-black">
                              {approver?.actionAt ? (
                                format(new Date(approver.actionAt), 'MMM d, yyyy')
                              ) : (
                                approver ? '-' : '-'
                              )}
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </SectionCard>
          )}

          {/* Carried Forward — separate from the main agenda */}
          {document.agendaItems && getCarriedItems(document.agendaItems).length > 0 && (
            <div className="mb-3">
              <CarriedForwardSection items={getCarriedItems(document.agendaItems)} variant="detail" />
            </div>
          )}

          {/* Agenda Items - Table Format */}
          {document.agendaItems && document.agendaItems.some((i) => !isCarriedOrContainer(i)) && (
            <SectionCard 
              title="Agenda Items" 
              subtitle={(() => {
                const n = document.agendaItems.filter((i) => !isCarriedOrContainer(i)).length;
                return `${n} ${n === 1 ? 'item' : 'items'} discussed`;
              })()}
              className="section-card"
            >
              {(() => {
                const actionItemsWithoutTasks = document.agendaItems.filter(
                  (ai) => ai.category === 'action_item' && ai.assignedToId && !ai.taskId
                );
                const hasAnyActionItems = document.agendaItems.some((ai) => ai.category === 'action_item' && ai.assignedToId);
                if (actionItemsWithoutTasks.length > 0) {
                  return (
                    <div className="mb-3 flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 dark:border-amber-800/50 dark:bg-amber-900/20 print:hidden">
                      <div className="flex items-center gap-2">
                        <svg className="h-5 w-5 text-amber-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
                        </svg>
                        <span className="text-sm font-medium text-amber-800 dark:text-amber-200">
                          {actionItemsWithoutTasks.length} action item{actionItemsWithoutTasks.length !== 1 ? 's' : ''} {actionItemsWithoutTasks.length !== 1 ? 'don\'t' : 'doesn\'t'} have linked tasks
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleGenerateTasks}
                        disabled={generateTasksBusy}
                        className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {generateTasksBusy ? (
                          <>
                            <svg className="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                            </svg>
                            Generating...
                          </>
                        ) : (
                          <>
                            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                            </svg>
                            Generate Tasks
                          </>
                        )}
                      </button>
                    </div>
                  );
                }
                if (hasAnyActionItems && actionItemsWithoutTasks.length === 0) {
                  return (
                    <div className="mb-3 flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 px-4 py-2.5 dark:border-green-800/50 dark:bg-green-900/20 print:hidden">
                      <svg className="h-5 w-5 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <span className="text-sm font-medium text-green-800 dark:text-green-200">
                        All action items have linked tasks
                      </span>
                    </div>
                  );
                }
                return null;
              })()}
              <div className="overflow-x-auto print:overflow-visible print:max-h-none print:h-auto">
                <table className="w-full border-collapse print:border print:border-slate-300 print:break-inside-auto">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/50 print:bg-slate-100 print:border-b print:border-slate-300">
                      <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 print:text-black print:border-r print:border-slate-300">#</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 print:text-black print:border-r print:border-slate-300">Agenda</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 print:text-black print:border-r print:border-slate-300">Category</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 print:text-black print:border-r print:border-slate-300">Action Item</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 print:text-black print:border-r print:border-slate-300">Assignee</th>
                      <th
                        className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 print:text-black print:border-r print:border-slate-300"
                        title="Approver — the person who validates task completion (also called Report To)"
                      >
                        Approver
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 print:text-black print:border-r print:border-slate-300">Due Date</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 print:text-black">Priority</th>
                    </tr>
                  </thead>
                  <tbody>
                    {document.agendaItems
                      // Only this meeting's own main agenda items (carried items render in their own section)
                      .filter(
                        (item) =>
                          item.category !== 'action_item' &&
                          !item.parentAgendaItemId &&
                          !isCarriedOrContainer(item)
                      )
                      .map((item) => {
                        const isExpanded = expandedItems.has(item.id);
                        const hasDescription = !!item.description && item.category !== 'action_item';
                        
                        // Get action items for this agenda item
                        const actionItems = document.agendaItems.filter(
                          (ai) => ai.category === 'action_item' && ai.parentAgendaItemId === item.id
                        );
                        
                        return (
                          <React.Fragment key={item.id}>
                            {/* Main Row */}
                            <tr
                              id={`agenda-item-${item.id}`}
                              className={`border-b border-slate-100 dark:border-slate-700/50 hover:bg-slate-50 dark:hover:bg-slate-800/30 print:border-b print:border-slate-300 print:hover:bg-transparent transition-shadow ${
                                hasDescription ? 'cursor-pointer' : ''
                              }`}
                              onClick={hasDescription ? () => toggleItem(item.id) : undefined}
                            >
                              <td className="px-4 py-3 text-sm font-medium text-slate-900 dark:text-slate-100 print:text-black print:border-r print:border-slate-300">
                                <div className="flex items-center gap-2">
                                  {item.displayNumber || item.itemNumber}
                                  {hasDescription && (
                                    <svg
                                      className={`h-4 w-4 text-slate-400 transition-transform print:hidden ${
                                        isExpanded ? 'rotate-180' : ''
                                      }`}
                                      fill="none"
                                      viewBox="0 0 24 24"
                                      stroke="currentColor"
                                    >
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                    </svg>
                                  )}
                                </div>
                              </td>
                              <td className="px-4 py-3 text-sm font-medium text-slate-900 dark:text-slate-100 print:text-black print:border-r print:border-slate-300">
                                {item.title}
                              </td>
                              <td className="px-4 py-3 text-sm text-slate-600 dark:text-slate-400 print:text-black print:border-r print:border-slate-300">
                                <span className="capitalize">{item.category.replace('_', ' ')}</span>
                              </td>
                              <td className="px-4 py-3 text-sm text-slate-600 dark:text-slate-400 print:text-black print:border-r print:border-slate-300">
                                {actionItems.length > 0 ? (
                                  <div className="space-y-2">
                                    {actionItems.map((actionItem) => (
                                      <div key={actionItem.id} className="flex items-start gap-2">
                                        <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 print:text-black mt-0.5 flex-shrink-0">
                                          {actionItem.displayNumber || actionItem.itemNumber}:
                                        </span>
                                        <div className="flex-1 min-w-0">
                                          {actionItem.taskId ? (
                                            <button
                                              type="button"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                navigate(`/tasks/${actionItem.taskId}`);
                                              }}
                                              className="group flex items-center gap-2 w-full text-left rounded-md px-2 py-1.5 -mx-2 -my-1 transition-colors hover:bg-indigo-50 dark:hover:bg-indigo-900/20"
                                            >
                                              <svg className="h-4 w-4 flex-shrink-0 text-indigo-500 dark:text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                                              </svg>
                                              <span className="font-medium text-indigo-700 dark:text-indigo-300 group-hover:text-indigo-800 dark:group-hover:text-indigo-200 truncate">
                                                {actionItem.title}
                                              </span>
                                              <svg className="h-3.5 w-3.5 flex-shrink-0 text-indigo-400 dark:text-indigo-500 opacity-0 group-hover:opacity-100 transition-opacity" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                              </svg>
                                            </button>
                                          ) : (
                                            <span className="font-medium text-slate-700 dark:text-slate-300">{actionItem.title}</span>
                                          )}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                ) : (
                                  '-'
                                )}
                              </td>
                              <td className="px-4 py-3 text-sm text-slate-600 dark:text-slate-400 print:text-black print:border-r print:border-slate-300">
                                {actionItems.length > 0 ? (
                                  <div className="space-y-2">
                                    {actionItems.map((ai) => (
                                      <div key={ai.id} className="truncate">{ai.assignedTo?.name || '-'}</div>
                                    ))}
                                  </div>
                                ) : '-'}
                              </td>
                              <td className="px-4 py-3 text-sm text-slate-600 dark:text-slate-400 print:text-black print:border-r print:border-slate-300">
                                {actionItems.length > 0 ? (
                                  <div className="space-y-2">
                                    {actionItems.map((ai) => (
                                      <div key={ai.id} className="truncate">{ai.reportTo?.name || '-'}</div>
                                    ))}
                                  </div>
                                ) : '-'}
                              </td>
                              <td className="px-4 py-3 text-sm text-slate-600 dark:text-slate-400 print:text-black print:border-r print:border-slate-300">
                                {actionItems.length > 0 ? (
                                  <div className="space-y-2">
                                    {actionItems.map((ai) => (
                                      <div key={ai.id}>
                                        {ai.dueDate ? format(new Date(ai.dueDate), 'MMM d, yyyy') : '-'}
                                      </div>
                                    ))}
                                  </div>
                                ) : '-'}
                              </td>
                              <td className="px-4 py-3 text-sm print:text-black">
                                {actionItems.length > 0 ? (
                                  <div className="space-y-2">
                                    {actionItems.map((ai) => (
                                      <div key={ai.id}>
                                        {ai.priority ? (
                                          <span className={`capitalize ${
                                            ai.priority === 'urgent' || ai.priority === 'high' ? 'text-red-600 dark:text-red-400 print:text-black' :
                                            ai.priority === 'medium' ? 'text-amber-600 dark:text-amber-400 print:text-black' :
                                            'text-green-600 dark:text-green-400 print:text-black'
                                          }`}>
                                            {ai.priority}
                                          </span>
                                        ) : '-'}
                                      </div>
                                    ))}
                                  </div>
                                ) : '-'}
                              </td>
                            </tr>
                            
                            {/* Description Row - Only for non-action items */}
                            {hasDescription && (
                              <tr className={`print:table-row ${isExpanded ? 'table-row' : 'hidden'}`}>
                                <td colSpan={8} className="px-4 py-3 bg-slate-50 dark:bg-slate-800/30 print:bg-transparent print:border-b print:border-slate-300">
                                  <div className="pl-6 border-l-2 border-indigo-200 dark:border-indigo-800 print:border-l print:border-slate-300">
                                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 print:text-black mb-1">
                                      Description
                                    </p>
                                    <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300 print:text-black whitespace-pre-wrap">
                                      {item.description}
                                    </p>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                  </tbody>
                </table>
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

          {/* Comments Panel - Hide in print */}
          <div className="no-print">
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
          </div>

          {/* Timeline Panel - Hide in print */}
          <div className="no-print">
            <TimelinePanel items={timeline.filter(t => t.type !== 'comment')} />
          </div>

          {/* Phase 2.1: Version History - Hide in print */}
          {id && (
            <div className="no-print">
              <VersionHistory documentId={id} />
            </div>
          )}
        </div>
      </main>

      {/* Suggest Changes Modal */}
      {showSuggestChangesModal && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" 
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowSuggestChangesModal(false);
              setSuggestChangesText('');
            }
          }}
        >
          <div 
            className="w-full max-w-md rounded-lg bg-white shadow-xl dark:bg-slate-800" 
            onClick={(e) => e.stopPropagation()}
          >
            <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-700">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Suggest Changes
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Please describe the changes you would like the creator to make.
              </p>
            </div>
            <div className="px-6 py-4">
              <textarea
                value={suggestChangesText}
                onChange={(e) => setSuggestChangesText(e.target.value)}
                placeholder="Describe the changes you'd like to see..."
                rows={5}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
                autoFocus
              />
            </div>
            <div className="flex justify-end gap-3 border-t border-slate-200 px-6 py-4 dark:border-slate-700">
              <button
                onClick={() => {
                  setShowSuggestChangesModal(false);
                  setSuggestChangesText('');
                }}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                onClick={handleSuggestChanges}
                disabled={rejectBusy || !suggestChangesText.trim()}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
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

export default DocumentDetailPage;

