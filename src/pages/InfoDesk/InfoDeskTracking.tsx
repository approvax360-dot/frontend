import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import api from '../../services/api';

interface TrackingData {
  item: {
    id: string;
    title: string;
    informationType: string;
    publishedAt?: string;
  };
  stats: {
    totalSent: number;
    acknowledged: number;
    pending: number;
    overdue: number;
  };
  tracking: Array<{
    id: string;
    userId: string;
    userName: string;
    userEmail: string;
    department: string;
    status: 'acknowledged' | 'pending' | 'overdue';
    acknowledgedAt: string | null;
    comment: string | null;
    isRead: boolean;
    readAt: string | null;
    lastSeen: string | null;
  }>;
}

const InfoDeskTracking = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [trackingData, setTrackingData] = useState<TrackingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [reminding, setReminding] = useState(false);

  useEffect(() => {
    if (id) {
      fetchTracking();
    }
  }, [id]);

  const fetchTracking = async () => {
    try {
      setLoading(true);
      const response = await api.infodesk.getTracking(id!);
      setTrackingData(response.data);
    } catch (error: any) {
      console.error('Failed to fetch tracking:', error);
      alert(error.response?.data?.error || 'Failed to fetch tracking data');
    } finally {
      setLoading(false);
    }
  };

  const handleRemindPending = async () => {
    if (!id || reminding) return;

    if (!confirm('Send reminders to all pending users?')) {
      return;
    }

    try {
      setReminding(true);
      await api.infodesk.remindPending(id);
      alert('Reminders sent successfully');
      await fetchTracking();
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to send reminders');
    } finally {
      setReminding(false);
    }
  };

  const exportAuditLog = () => {
    if (!trackingData) return;

    const csv = [
      ['Name', 'Email', 'Department', 'Status', 'Acknowledged At', 'Comment', 'Read At', 'Last Seen'],
      ...trackingData.tracking.map((t) => [
        t.userName,
        t.userEmail,
        t.department,
        t.status,
        t.acknowledgedAt ? format(new Date(t.acknowledgedAt), 'yyyy-MM-dd HH:mm:ss') : '',
        t.comment || '',
        t.readAt ? format(new Date(t.readAt), 'yyyy-MM-dd HH:mm:ss') : '',
        t.lastSeen ? format(new Date(t.lastSeen), 'yyyy-MM-dd HH:mm:ss') : '',
      ]),
    ]
      .map((row) => row.map((cell) => `"${cell}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `infodesk-audit-${id}-${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-slate-600 dark:text-slate-400">Loading...</div>
      </div>
    );
  }

  if (!trackingData) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-slate-600 dark:text-slate-400">Tracking data not found</div>
      </div>
    );
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'acknowledged':
        return (
          <span className="inline-flex items-center rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-800 dark:bg-green-900/30 dark:text-green-300">
            Acknowledged
          </span>
        );
      case 'overdue':
        return (
          <span className="inline-flex items-center rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-medium text-red-800 dark:bg-red-900/30 dark:text-red-300">
            Overdue
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
            Pending
          </span>
        );
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900">
      <div className="mx-auto max-w-7xl px-4 py-8">
        {/* Header */}
        <div className="mb-6">
          <button
            onClick={() => navigate(`/infodesk/${id}`)}
            className="mb-4 text-sm text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
          >
            ← Back to Item
          </button>

          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">
                📊 Acknowledgement Tracker
              </h1>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                {trackingData.item.title}
              </p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={handleRemindPending}
                disabled={reminding || trackingData.stats.pending === 0}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                {reminding ? 'Sending...' : '🔔 Remind Pending Users'}
              </button>
              <button
                onClick={exportAuditLog}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
              >
                📄 Export Audit Log
              </button>
            </div>
          </div>
        </div>

        {/* Statistics Cards */}
        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-800">
            <div className="text-sm font-medium text-slate-600 dark:text-slate-400">
              Total Sent
            </div>
            <div className="mt-2 text-3xl font-bold text-slate-900 dark:text-slate-100">
              {trackingData.stats.totalSent}
            </div>
          </div>
          <div className="rounded-lg border border-green-200 bg-green-50 p-6 dark:border-green-800 dark:bg-green-900/20">
            <div className="text-sm font-medium text-green-600 dark:text-green-400">
              Acknowledged
            </div>
            <div className="mt-2 text-3xl font-bold text-green-700 dark:text-green-300">
              {trackingData.stats.acknowledged}
            </div>
          </div>
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-6 dark:border-amber-800 dark:bg-amber-900/20">
            <div className="text-sm font-medium text-amber-600 dark:text-amber-400">
              Pending
            </div>
            <div className="mt-2 text-3xl font-bold text-amber-700 dark:text-amber-300">
              {trackingData.stats.pending}
            </div>
          </div>
          <div className="rounded-lg border border-red-200 bg-red-50 p-6 dark:border-red-800 dark:bg-red-900/20">
            <div className="text-sm font-medium text-red-600 dark:text-red-400">Overdue</div>
            <div className="mt-2 text-3xl font-bold text-red-700 dark:text-red-300">
              {trackingData.stats.overdue}
            </div>
          </div>
        </div>

        {/* Drill-Down Table */}
        <div className="rounded-lg border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-900">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    Name
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    Department
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    Acknowledged At
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    Last Seen
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    Comment
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white dark:divide-slate-700 dark:bg-slate-800">
                {trackingData.tracking.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-8 text-center text-slate-500">
                      No recipients found
                    </td>
                  </tr>
                ) : (
                  trackingData.tracking.map((track) => (
                    <tr
                      key={track.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-700/50"
                    >
                      <td className="whitespace-nowrap px-6 py-4">
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          {track.userName}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {track.userEmail}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-sm text-slate-600 dark:text-slate-400">
                        {track.department}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4">{getStatusBadge(track.status)}</td>
                      <td className="whitespace-nowrap px-6 py-4 text-sm text-slate-600 dark:text-slate-400">
                        {track.acknowledgedAt
                          ? format(new Date(track.acknowledgedAt), 'MMM d, yyyy, h:mm a')
                          : '—'}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-sm text-slate-600 dark:text-slate-400">
                        {track.lastSeen
                          ? format(new Date(track.lastSeen), 'MMM d, yyyy, h:mm a')
                          : '—'}
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">
                        {track.comment || '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default InfoDeskTracking;

