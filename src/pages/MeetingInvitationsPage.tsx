import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { format, formatDistanceToNow } from 'date-fns';
import api from '../services/api';
import { useBadgeCounts } from '../hooks/useBadgeCounts';

interface InvitationItem {
  id: string;
  documentId: string;
  invitationStatus: string;
  invitedAt?: string | null;
  respondedAt?: string | null;
  responseComment?: string | null;
  role: string;
  document: {
    id: string;
    title: string;
    meetingDate?: string | null;
    meetingTime?: string | null;
    meetingLocation?: string | null;
    meetingDuration?: string | null;
    status: string;
    project?: { id: string; name: string } | null;
    createdBy?: { id: string; name: string; email: string } | null;
  };
}

type StatusTab = 'pending' | 'accepted' | 'declined' | 'all';

interface InvitationsResponse {
  items: InvitationItem[];
  summary?: {
    pendingCount: number;
    acceptedCount: number;
    declinedCount: number;
  };
}

const MeetingInvitationsPage = () => {
  const navigate = useNavigate();
  const { refresh: refreshBadgeCounts } = useBadgeCounts();
  const [items, setItems] = useState<InvitationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusTab, setStatusTab] = useState<StatusTab>('pending');
  const [busyDocumentId, setBusyDocumentId] = useState<string | null>(null);
  const [summary, setSummary] = useState({ pendingCount: 0, acceptedCount: 0, declinedCount: 0 });

  const fetchInvitations = async (status: StatusTab) => {
    try {
      setLoading(true);
      const response = await api.get<InvitationsResponse>('/documents/invitations', {
        params: { status },
      });
      setItems(response.data?.items || []);
      setSummary({
        pendingCount: response.data?.summary?.pendingCount || 0,
        acceptedCount: response.data?.summary?.acceptedCount || 0,
        declinedCount: response.data?.summary?.declinedCount || 0,
      });
    } catch (error) {
      console.error('Failed to fetch meeting invitations:', error);
      setItems([]);
      setSummary({ pendingCount: 0, acceptedCount: 0, declinedCount: 0 });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInvitations(statusTab);
  }, [statusTab]);

  const handleRespond = async (documentId: string, status: 'accepted' | 'declined') => {
    if (busyDocumentId) return;
    setBusyDocumentId(documentId);
    try {
      await api.post(`/documents/${documentId}/invitation/respond`, { status });
      await fetchInvitations(statusTab);
      refreshBadgeCounts();
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: string } } };
      alert(err.response?.data?.error || 'Failed to respond to invitation');
    } finally {
      setBusyDocumentId(null);
    }
  };

  const formatMeetingDate = (dateStr?: string | null) => {
    if (!dateStr) return 'Date TBD';
    try {
      return format(new Date(dateStr), 'PPP');
    } catch {
      return dateStr;
    }
  };

  const statusTabs = useMemo(
    () => [
      { id: 'pending' as const, label: 'Pending', count: summary.pendingCount },
      { id: 'accepted' as const, label: 'Accepted', count: summary.acceptedCount },
      { id: 'declined' as const, label: 'Declined', count: summary.declinedCount },
      {
        id: 'all' as const,
        label: 'All',
        count: summary.pendingCount + summary.acceptedCount + summary.declinedCount,
      },
    ],
    [summary]
  );

  const statusBadgeClass = (status: string) => {
    switch (status) {
      case 'accepted':
        return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300';
      case 'declined':
        return 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300';
      default:
        return 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300';
    }
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center bg-slate-50 dark:bg-slate-900">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-indigo-400 border-t-transparent" />
          <p className="text-sm text-slate-500 dark:text-slate-300">Loading meeting invites...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-slate-50 dark:bg-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-2 px-4 py-4 sm:px-6">
          <p className="text-xs uppercase tracking-wide text-slate-400 dark:text-slate-500">
            Meetings & Documents
          </p>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Meeting Invites</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Review and respond to meeting invitations sent to you.
          </p>
          <div className="mt-1 inline-flex rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-800">
            {statusTabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setStatusTab(tab.id)}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
                  statusTab === tab.id
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 overflow-y-auto px-4 py-6 sm:px-6">
        {items.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm dark:border-slate-700 dark:bg-slate-800">
            <div className="mx-auto mb-4 text-4xl">📨</div>
            <h3 className="text-sm font-medium text-slate-900 dark:text-slate-100">
              No meeting invites found
            </h3>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {statusTab === 'pending'
                ? 'You have no pending meeting invitations.'
                : 'Try changing the filter to see other invitations.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((item) => {
              const invitedAt = item.invitedAt ? new Date(item.invitedAt) : null;
              const isPending = item.invitationStatus === 'pending';
              const isBusy = busyDocumentId === item.documentId;

              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-4 shadow-sm dark:border-slate-700 dark:bg-slate-800"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <button
                        onClick={() => navigate(`/documents/${item.documentId}/invitation`)}
                        className="truncate text-left text-base font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
                      >
                        {item.document.title}
                      </button>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span
                          className={`rounded-full px-2 py-0.5 font-medium capitalize ${statusBadgeClass(item.invitationStatus)}`}
                        >
                          {item.invitationStatus}
                        </span>
                        <span>{formatMeetingDate(item.document.meetingDate)}</span>
                        {item.document.meetingTime && (
                          <>
                            <span>•</span>
                            <span>{item.document.meetingTime}</span>
                          </>
                        )}
                        {item.document.meetingLocation && (
                          <>
                            <span>•</span>
                            <span>{item.document.meetingLocation}</span>
                          </>
                        )}
                        {item.document.project?.name && (
                          <>
                            <span>•</span>
                            <span>{item.document.project.name}</span>
                          </>
                        )}
                        {item.document.createdBy?.name && (
                          <>
                            <span>•</span>
                            <span>Organizer: {item.document.createdBy.name}</span>
                          </>
                        )}
                        {invitedAt && (
                          <>
                            <span>•</span>
                            <span>Invited {formatDistanceToNow(invitedAt, { addSuffix: true })}</span>
                          </>
                        )}
                      </div>
                      {item.responseComment && (
                        <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                          Your comment: {item.responseComment}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        onClick={() => navigate(`/documents/${item.documentId}/invitation`)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                      >
                        View Details
                      </button>
                      {isPending && (
                        <>
                          <button
                            onClick={() => handleRespond(item.documentId, 'accepted')}
                            disabled={isBusy}
                            className="rounded-lg bg-green-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {isBusy ? '...' : 'Accept'}
                          </button>
                          <button
                            onClick={() => handleRespond(item.documentId, 'declined')}
                            disabled={isBusy}
                            className="rounded-lg bg-red-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {isBusy ? '...' : 'Decline'}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
};

export default MeetingInvitationsPage;
