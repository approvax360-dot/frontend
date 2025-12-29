import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import api from '../../services/api';

interface InfoDeskItem {
  id: string;
  title: string;
  informationType: string;
  status: string;
  isRead: boolean;
  isAcknowledged: boolean;
  isExpired: boolean;
  isOverdue: boolean;
  acknowledgeBy?: string;
  creator: {
    id: string;
    name: string;
    email: string;
  };
  publishedAt?: string;
  acknowledgment?: {
    acknowledgedAt: string;
    comment?: string;
  } | null;
  _count?: {
    recipients: number;
    acknowledgments: number;
  };
}

const InfoDeskInbox = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<
    'all' | 'unread' | 'pending_acknowledgment' | 'acknowledged' | 'expired'
  >('all');
  const [items, setItems] = useState<InfoDeskItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchInbox();
  }, [activeTab]);

  const fetchInbox = async () => {
    try {
      setLoading(true);
      const response = await api.infodesk.getInbox(activeTab);
      setItems(response.data || []);
    } catch (error) {
      console.error('Failed to fetch inbox:', error);
    } finally {
      setLoading(false);
    }
  };

  const getInformationTypeBadge = (type: string) => {
    const typeMap: Record<string, { label: string; color: string }> = {
      announcement: { label: '📢 Announcement', color: 'blue' },
      policy_update: { label: '⚠️ Policy Update', color: 'amber' },
      operational_instruction: { label: '🛠 Operational Instruction', color: 'indigo' },
      urgent_notice: { label: '🚨 Urgent Notice', color: 'red' },
      reference_fyi: { label: '📄 Reference / FYI', color: 'slate' },
    };

    const typeInfo = typeMap[type] || { label: type, color: 'slate' };

    return (
      <span
        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
          typeInfo.color === 'blue'
            ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300'
            : typeInfo.color === 'amber'
            ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300'
            : typeInfo.color === 'indigo'
            ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-300'
            : typeInfo.color === 'red'
            ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'
            : 'bg-slate-100 text-slate-800 dark:bg-slate-700 dark:text-slate-300'
        }`}
      >
        {typeInfo.label}
      </span>
    );
  };

  const getPriorityColor = (type: string) => {
    if (type === 'urgent_notice') return 'bg-red-500';
    if (type === 'policy_update') return 'bg-amber-500';
    return 'bg-slate-300 dark:bg-slate-600';
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-slate-600 dark:text-slate-400">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900">
      <div className="mx-auto max-w-7xl px-4 py-8">
        {/* Header */}
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">
              InfoDesk Inbox
            </h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              All information shared with you
            </p>
          </div>
          <button
            onClick={() => navigate('/infodesk/create')}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
          >
            + Create Info
          </button>
        </div>

        {/* Tabs */}
        <div className="mb-6 border-b border-slate-200 dark:border-slate-700">
          <nav className="-mb-px flex space-x-8">
            {[
              { id: 'all', label: 'All' },
              { id: 'unread', label: 'Unread' },
              { id: 'pending_acknowledgment', label: 'Pending Acknowledgement' },
              { id: 'acknowledged', label: 'Acknowledged' },
              { id: 'expired', label: 'Expired' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`whitespace-nowrap border-b-2 px-1 py-4 text-sm font-medium transition ${
                  activeTab === tab.id
                    ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400'
                    : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        </div>

        {/* Items List */}
        {items.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-white p-12 text-center dark:border-slate-700 dark:bg-slate-800">
            <p className="text-slate-600 dark:text-slate-400">
              No items found in this tab
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {items.map((item) => (
              <div
                key={item.id}
                onClick={() => navigate(`/infodesk/${item.id}`)}
                className={`cursor-pointer rounded-lg border bg-white p-6 transition hover:shadow-md dark:bg-slate-800 ${
                  !item.isRead
                    ? 'border-indigo-300 dark:border-indigo-700'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3">
                      {/* Priority Color Strip */}
                      <div
                        className={`h-full w-1 rounded-full ${getPriorityColor(item.informationType)}`}
                      />

                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <h3
                            className={`text-lg font-semibold ${
                              !item.isRead
                                ? 'text-slate-900 dark:text-slate-100'
                                : 'text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {item.title}
                          </h3>
                          {!item.isRead && (
                            <span className="h-2 w-2 rounded-full bg-indigo-600"></span>
                          )}
                        </div>

                        <div className="mt-2 flex flex-wrap items-center gap-3">
                          {getInformationTypeBadge(item.informationType)}
                          <span className="text-sm text-slate-600 dark:text-slate-400">
                            By {item.creator.name}
                          </span>
                          {item.publishedAt && (
                            <span className="text-sm text-slate-600 dark:text-slate-400">
                              {format(new Date(item.publishedAt), 'MMM d, yyyy')}
                            </span>
                          )}
                        </div>

                        {/* Acknowledgement Status */}
                        <div className="mt-3 flex items-center gap-4">
                          {item.acknowledgmentRequired === 'mandatory' && (
                            <div className="flex items-center gap-2">
                              {item.isAcknowledged ? (
                                <span className="flex items-center gap-1 text-sm text-green-600 dark:text-green-400">
                                  <svg
                                    className="h-4 w-4"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    stroke="currentColor"
                                  >
                                    <path
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      strokeWidth={2}
                                      d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                                    />
                                  </svg>
                                  Acknowledged
                                  {item.acknowledgment?.acknowledgedAt &&
                                    ` on ${format(new Date(item.acknowledgment.acknowledgedAt), 'MMM d, yyyy')}`}
                                </span>
                              ) : (
                                <span
                                  className={`flex items-center gap-1 text-sm ${
                                    item.isOverdue
                                      ? 'text-red-600 dark:text-red-400'
                                      : 'text-amber-600 dark:text-amber-400'
                                  }`}
                                >
                                  <svg
                                    className="h-4 w-4"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    stroke="currentColor"
                                  >
                                    <path
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      strokeWidth={2}
                                      d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                                    />
                                  </svg>
                                  {item.isOverdue ? 'Overdue' : 'Pending Acknowledgement'}
                                  {item.acknowledgeBy &&
                                    ` (Due: ${format(new Date(item.acknowledgeBy), 'MMM d, yyyy')})`}
                                </span>
                              )}
                            </div>
                          )}

                          {item.isExpired && (
                            <span className="text-sm text-slate-500 dark:text-slate-400">
                              Expired
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default InfoDeskInbox;

