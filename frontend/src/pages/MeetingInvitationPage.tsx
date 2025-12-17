import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../hooks/useToast';
import ToastContainer from '../components/ToastContainer';
import SectionCard from '../components/mom/SectionCard';

interface AgendaItem {
  id: string;
  itemNumber: number;
  title: string;
  description?: string | null;
  category: string;
  acknowledgment?: {
    status: string;
    comments?: string | null;
    acknowledgedAt: string;
  } | null;
}

interface InvitationData {
  document: {
    id: string;
    title: string;
    meetingDate?: string | null;
    meetingTime?: string | null;
    meetingLocation?: string | null;
    meetingDuration?: string | null;
    summary?: string | null;
    notes?: string | null;
    conclusion?: string | null;
  };
  participant: {
    invitationStatus: string;
    respondedAt?: string | null;
    responseComment?: string | null;
  };
  agendaItems: AgendaItem[];
}

const MeetingInvitationPage = () => {
  const { documentId } = useParams<{ documentId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toasts, showToast, removeToast } = useToast();
  const [invitation, setInvitation] = useState<InvitationData | null>(null);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (documentId) {
      fetchInvitation();
    }
  }, [documentId]);

  const fetchInvitation = async () => {
    try {
      setLoading(true);
      const response = await api.get(`/documents/${documentId}/invitation`);
      setInvitation(response.data);
      if (response.data.participant.responseComment) {
        setComment(response.data.participant.responseComment);
      }
    } catch (error: any) {
      console.error('Failed to fetch invitation:', error);
      showToast(error.response?.data?.error || 'Failed to load invitation', 'error');
      if (error.response?.status === 404 || error.response?.status === 403) {
        setTimeout(() => navigate('/documents'), 2000);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRespond = async (status: 'accepted' | 'declined') => {
    if (!documentId || submitting) return;
    
    setSubmitting(true);
    try {
      await api.post(`/documents/${documentId}/invitation/respond`, {
        status,
        comment: comment.trim() || undefined
      });
      showToast(`Invitation ${status} successfully`, 'success');
      // Refresh invitation data
      await fetchInvitation();
    } catch (error: any) {
      console.error('Failed to respond to invitation:', error);
      showToast(error.response?.data?.error || 'Failed to respond to invitation', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAcknowledgeItem = async (itemId: string, status: string, comments: string) => {
    try {
      await api.post(`/documents/agenda-items/${itemId}/acknowledge`, {
        status,
        comments: comments.trim() || undefined
      });
      showToast('Agenda item acknowledged successfully', 'success');
      // Refresh invitation data
      await fetchInvitation();
    } catch (error: any) {
      console.error('Failed to acknowledge agenda item:', error);
      showToast(error.response?.data?.error || 'Failed to acknowledge agenda item', 'error');
    }
  };

  const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return 'TBD';
    try {
      return format(new Date(dateStr), 'PPP');
    } catch {
      return dateStr;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
          <p className="mt-4 text-slate-600 dark:text-slate-400">Loading invitation...</p>
        </div>
      </div>
    );
  }

  if (!invitation) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex items-center justify-center">
        <div className="text-center">
          <p className="text-slate-600 dark:text-slate-400">Invitation not found</p>
          <button
            onClick={() => navigate('/documents')}
            className="mt-4 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
          >
            Go to Documents
          </button>
        </div>
      </div>
    );
  }

  const { document, participant, agendaItems } = invitation;
  const hasResponded = participant.invitationStatus !== 'pending';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 py-8">
      <ToastContainer toasts={toasts} onRemove={removeToast} />
      <div className="max-w-4xl mx-auto px-4">
        {/* Header Card */}
        <div className="bg-white dark:bg-slate-800 rounded-lg shadow-lg p-6 mb-6">
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100 mb-4">
            {document.title}
          </h1>
          
          <div className="space-y-3 text-slate-600 dark:text-slate-400 mb-6">
            {document.meetingDate && (
              <div className="flex items-center gap-2">
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <span>{formatDate(document.meetingDate)}</span>
              </div>
            )}
            {document.meetingTime && (
              <div className="flex items-center gap-2">
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span>{document.meetingTime}</span>
              </div>
            )}
            {document.meetingLocation && (
              <div className="flex items-center gap-2">
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                <span>{document.meetingLocation}</span>
              </div>
            )}
            {document.meetingDuration && (
              <div className="flex items-center gap-2">
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span>{document.meetingDuration}</span>
              </div>
            )}
          </div>

          {document.summary && (
            <div className="mb-6 p-4 bg-slate-50 dark:bg-slate-700 rounded-lg">
              <h3 className="font-semibold text-slate-900 dark:text-slate-100 mb-2">Summary</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 whitespace-pre-wrap">
                {document.summary}
              </p>
            </div>
          )}

          {/* Response Section */}
          <div className="border-t border-slate-200 dark:border-slate-700 pt-6">
            <h3 className="font-semibold text-slate-900 dark:text-slate-100 mb-4">Your Response</h3>
            {!hasResponded ? (
              <div className="space-y-4">
                <textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Add a comment (optional)"
                  rows={3}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
                <div className="flex gap-3">
                  <button
                    onClick={() => handleRespond('accepted')}
                    disabled={submitting}
                    className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition font-semibold"
                  >
                    {submitting ? 'Submitting...' : 'Accept'}
                  </button>
                  <button
                    onClick={() => handleRespond('declined')}
                    disabled={submitting}
                    className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition font-semibold"
                  >
                    {submitting ? 'Submitting...' : 'Decline'}
                  </button>
                </div>
              </div>
            ) : (
              <div className={`p-4 rounded-lg ${
                participant.invitationStatus === 'accepted' 
                  ? 'bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800' 
                  : 'bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800'
              }`}>
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  You have <span className="capitalize">{participant.invitationStatus}</span> this invitation.
                </p>
                {participant.responseComment && (
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                    Your comment: {participant.responseComment}
                  </p>
                )}
                {participant.respondedAt && (
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-500">
                    Responded on {format(new Date(participant.respondedAt), 'PPP p')}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Agenda Items */}
        {agendaItems.length > 0 && (
          <SectionCard title="Agenda Items" subtitle={`${agendaItems.length} item${agendaItems.length !== 1 ? 's' : ''}`}>
            <div className="space-y-4">
              {agendaItems.map((item) => (
                <AgendaItemCard
                  key={item.id}
                  item={item}
                  onAcknowledge={handleAcknowledgeItem}
                />
              ))}
            </div>
          </SectionCard>
        )}

        {/* Additional Information */}
        {(document.notes || document.conclusion) && (
          <div className="mt-6 bg-white dark:bg-slate-800 rounded-lg shadow-lg p-6">
            {document.notes && (
              <div className="mb-6">
                <h3 className="font-semibold text-slate-900 dark:text-slate-100 mb-2">Notes</h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 whitespace-pre-wrap">
                  {document.notes}
                </p>
              </div>
            )}
            {document.conclusion && (
              <div>
                <h3 className="font-semibold text-slate-900 dark:text-slate-100 mb-2">Conclusion</h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 whitespace-pre-wrap">
                  {document.conclusion}
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

interface AgendaItemCardProps {
  item: AgendaItem;
  onAcknowledge: (itemId: string, status: string, comments: string) => Promise<void>;
}

const AgendaItemCard = ({ item, onAcknowledge }: AgendaItemCardProps) => {
  const [status, setStatus] = useState(item.acknowledgment?.status || '');
  const [comments, setComments] = useState(item.acknowledgment?.comments || '');
  const [submitting, setSubmitting] = useState(false);

  const handleAcknowledge = async (ackStatus: string) => {
    setSubmitting(true);
    try {
      await onAcknowledge(item.id, ackStatus, comments);
      setStatus(ackStatus);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-4 bg-white dark:bg-slate-800">
      <div className="flex justify-between items-start mb-3">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-sm font-semibold text-indigo-600 dark:text-indigo-400">
              Item {item.itemNumber}
            </span>
            {item.category && (
              <span className="text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-400">
                {item.category}
              </span>
            )}
          </div>
          <h4 className="font-semibold text-slate-900 dark:text-slate-100">{item.title}</h4>
          {item.description && (
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 whitespace-pre-wrap">
              {item.description}
            </p>
          )}
        </div>
      </div>

      <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-700">
        <textarea
          value={comments}
          onChange={(e) => setComments(e.target.value)}
          placeholder="Add your comments..."
          rows={2}
          className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        />
        <div className="flex gap-2 mt-3">
          <button
            onClick={() => handleAcknowledge('acknowledged')}
            disabled={submitting || status === 'acknowledged'}
            className="px-3 py-1.5 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition font-medium"
          >
            ✓ Acknowledge
          </button>
          <button
            onClick={() => handleAcknowledge('needs_clarification')}
            disabled={submitting || status === 'needs_clarification'}
            className="px-3 py-1.5 text-sm bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 disabled:opacity-50 disabled:cursor-not-allowed transition font-medium"
          >
            ? Needs Clarification
          </button>
          <button
            onClick={() => handleAcknowledge('disagreed')}
            disabled={submitting || status === 'disagreed'}
            className="px-3 py-1.5 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition font-medium"
          >
            ✗ Disagree
          </button>
        </div>
        {status && (
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-500">
            Status: <strong className="capitalize">{status.replace('_', ' ')}</strong>
            {item.acknowledgment?.acknowledgedAt && (
              <span className="ml-2">
                on {format(new Date(item.acknowledgment.acknowledgedAt), 'PPP')}
              </span>
            )}
          </p>
        )}
      </div>
    </div>
  );
};

export default MeetingInvitationPage;

