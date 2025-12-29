import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';

interface InfoDeskItem {
  id: string;
  title: string;
  informationType: string;
  content: string;
  status: string;
  isRead: boolean;
  isAcknowledged: boolean;
  isExpired: boolean;
  isOverdue: boolean;
  acknowledgeBy?: string;
  acknowledgmentRequired: string;
  creator: {
    id: string;
    name: string;
    email: string;
  };
  publishedBy?: {
    id: string;
    name: string;
    email: string;
  };
  publishedAt?: string;
  contactUser?: {
    id: string;
    name: string;
    email: string;
  } | null;
  contactDepartment?: {
    id: string;
    name: string;
  } | null;
  contactNote?: string;
  attachments: Array<{
    id: string;
    filename: string;
    filepath: string;
    fileSize: number;
    mimeType?: string;
  }>;
  acknowledgment?: {
    acknowledgedAt: string;
    comment?: string;
  } | null;
  _count?: {
    recipients: number;
    acknowledgments: number;
  };
}

const InfoDeskDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [item, setItem] = useState<InfoDeskItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [showAcknowledgeModal, setShowAcknowledgeModal] = useState(false);
  const [acknowledgeComment, setAcknowledgeComment] = useState('');
  const [acknowledgeBusy, setAcknowledgeBusy] = useState(false);

  useEffect(() => {
    if (id) {
      fetchItem();
    }
  }, [id]);

  const fetchItem = async () => {
    try {
      setLoading(true);
      const response = await api.infodesk.getItem(id!);
      setItem(response.data);
    } catch (error) {
      console.error('Failed to fetch item:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAcknowledge = async () => {
    if (!id || acknowledgeBusy) return;

    setAcknowledgeBusy(true);
    try {
      await api.infodesk.acknowledge(id, acknowledgeComment.trim() || undefined);
      await fetchItem();
      setShowAcknowledgeModal(false);
      setAcknowledgeComment('');
      alert('Acknowledged successfully');
    } catch (error: any) {
      alert(error.response?.data?.error || 'Failed to acknowledge');
    } finally {
      setAcknowledgeBusy(false);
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
        className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-medium ${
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

  const resolveAttachmentUrl = (filepath: string) => {
    if (!filepath) return '#';
    if (filepath.startsWith('http')) return filepath;
    const apiBase = import.meta.env.VITE_API_URL || 
      (import.meta.env.MODE === 'development' 
        ? 'http://localhost:3001/api' 
        : 'https://api.approvax360.cloud/api');
    const base = apiBase.replace(/\/$/, '');
    const baseWithoutApi = base.replace(/\/api$/, '');
    const normalizedPath = filepath.startsWith('/') ? filepath : `/${filepath}`;
    return `${baseWithoutApi}${normalizedPath}`;
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-slate-600 dark:text-slate-400">Loading...</div>
      </div>
    );
  }

  if (!item) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-slate-600 dark:text-slate-400">Item not found</div>
      </div>
    );
  }

  const isCreator = item.creator.id === user?.id;
  const canViewTracking = isCreator || user?.role === 'admin';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900">
      <div className="mx-auto max-w-5xl px-4 py-8">
        {/* Top Header */}
        <div className="mb-6">
          <button
            onClick={() => navigate('/infodesk')}
            className="mb-4 text-sm text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
          >
            ← Back to Inbox
          </button>

          <div className="flex items-start justify-between">
            <div className="flex-1">
              <div className="flex items-center gap-3">
                {/* Priority Color Strip */}
                <div
                  className={`h-16 w-1 rounded-full ${getPriorityColor(item.informationType)}`}
                />
                <div className="flex-1">
                  <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">
                    {item.title}
                  </h1>
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    {getInformationTypeBadge(item.informationType)}
                    <span className="text-sm text-slate-600 dark:text-slate-400">
                      By {item.creator.name}
                    </span>
                    {item.publishedAt && (
                      <span className="text-sm text-slate-600 dark:text-slate-400">
                        Published {format(new Date(item.publishedAt), 'MMM d, yyyy, h:mm a')}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {canViewTracking && (
              <button
                onClick={() => navigate(`/infodesk/${id}/tracking`)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                View Tracking
              </button>
            )}
          </div>
        </div>

        {/* Content Section */}
        <div className="mb-6 rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-800">
          <div
            className="prose prose-slate max-w-none dark:prose-invert"
            dangerouslySetInnerHTML={{ __html: item.content }}
          />

          {/* Attachments */}
          {item.attachments && item.attachments.length > 0 && (
            <div className="mt-6 border-t border-slate-200 pt-6 dark:border-slate-700">
              <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
                Attachments
              </h3>
              <div className="space-y-2">
                {item.attachments.map((attachment) => (
                  <a
                    key={attachment.id}
                    href={resolveAttachmentUrl(attachment.filepath)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
                  >
                    <svg
                      className="h-5 w-5 text-slate-600 dark:text-slate-400"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"
                      />
                    </svg>
                    <span className="text-sm text-slate-900 dark:text-slate-100">
                      {attachment.filename}
                    </span>
                    <span className="ml-auto text-xs text-slate-500 dark:text-slate-400">
                      {(attachment.fileSize / 1024).toFixed(1)} KB
                    </span>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Acknowledge Section */}
        {item.acknowledgmentRequired !== 'none' && (
          <div className="mb-6 rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-800">
            <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-slate-100">
              Acknowledgment
            </h2>

            {item.isAcknowledged ? (
              <div className="rounded-lg border border-green-200 bg-green-50 p-4 dark:border-green-800 dark:bg-green-900/20">
                <div className="flex items-center gap-2">
                  <svg
                    className="h-5 w-5 text-green-600 dark:text-green-400"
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
                  <span className="font-medium text-green-800 dark:text-green-300">
                    Acknowledged on {format(new Date(item.acknowledgment!.acknowledgedAt), 'MMM d, yyyy, h:mm a')}
                  </span>
                </div>
                {item.acknowledgment?.comment && (
                  <p className="mt-2 text-sm text-green-700 dark:text-green-400">
                    {item.acknowledgment.comment}
                  </p>
                )}
              </div>
            ) : (
              <div
                className={`rounded-lg border-2 p-6 ${
                  item.isOverdue
                    ? 'border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-900/20'
                    : 'border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-900/20'
                }`}
              >
                <div className="text-center">
                  {item.isOverdue && (
                    <p className="mb-3 text-sm font-medium text-red-600 dark:text-red-400">
                      ⚠️ Overdue: Acknowledgment was due by{' '}
                      {item.acknowledgeBy &&
                        format(new Date(item.acknowledgeBy), 'MMM d, yyyy, h:mm a')}
                    </p>
                  )}
                  <p className="mb-4 text-sm text-slate-700 dark:text-slate-300">
                    {item.acknowledgmentRequired === 'mandatory'
                      ? 'Please acknowledge that you have read and understood this information.'
                      : 'You can acknowledge this information if you have read and understood it.'}
                  </p>
                  <button
                    onClick={() => setShowAcknowledgeModal(true)}
                    className={`inline-flex items-center gap-2 rounded-lg px-6 py-3 text-sm font-semibold text-white shadow-sm transition ${
                      item.isOverdue
                        ? 'bg-red-600 hover:bg-red-700 dark:bg-red-500 dark:hover:bg-red-600'
                        : 'bg-amber-600 hover:bg-amber-700 dark:bg-amber-500 dark:hover:bg-amber-600'
                    }`}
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
                        d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                    I Acknowledge
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Contact Me Panel */}
        {(item.contactUser || item.contactDepartment) && (
          <div className="mb-6 rounded-lg border border-indigo-200 bg-indigo-50 p-6 dark:border-indigo-800 dark:bg-indigo-900/20">
            <h2 className="mb-4 text-lg font-semibold text-indigo-900 dark:text-indigo-100">
              📞 Contact for Clarification
            </h2>
            <div className="space-y-2">
              <p className="text-sm font-medium text-indigo-800 dark:text-indigo-300">
                {item.contactUser
                  ? `${item.contactUser.name} (${item.contactUser.email})`
                  : item.contactDepartment
                  ? item.contactDepartment.name
                  : 'Contact information not available'}
              </p>
              {item.contactNote && (
                <p className="text-sm text-indigo-700 dark:text-indigo-400">
                  {item.contactNote}
                </p>
              )}
              <div className="mt-4 flex gap-2">
                {item.contactUser && (
                  <button
                    onClick={() => {
                      // Navigate to chat or create task
                      alert('Chat/Task creation will be implemented');
                    }}
                    className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
                  >
                    Chat
                  </button>
                )}
                <button
                  onClick={() => {
                    // Create task
                    alert('Task creation will be implemented');
                  }}
                  className="rounded-lg border border-indigo-600 bg-white px-4 py-2 text-sm font-semibold text-indigo-600 transition hover:bg-indigo-50 dark:border-indigo-400 dark:bg-slate-800 dark:text-indigo-400 dark:hover:bg-slate-700"
                >
                  Create Task
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Metadata */}
        <div className="rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-800">
          <h3 className="mb-4 text-sm font-semibold text-slate-900 dark:text-slate-100">
            Information Details
          </h3>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-slate-600 dark:text-slate-400">Issued by:</span>
              <span className="ml-2 font-medium text-slate-900 dark:text-slate-100">
                {item.creator.name}
              </span>
            </div>
            {item.publishedAt && (
              <div>
                <span className="text-slate-600 dark:text-slate-400">Published:</span>
                <span className="ml-2 font-medium text-slate-900 dark:text-slate-100">
                  {format(new Date(item.publishedAt), 'MMM d, yyyy, h:mm a')}
                </span>
              </div>
            )}
            {item._count && (
              <>
                <div>
                  <span className="text-slate-600 dark:text-slate-400">Recipients:</span>
                  <span className="ml-2 font-medium text-slate-900 dark:text-slate-100">
                    {item._count.recipients}
                  </span>
                </div>
                <div>
                  <span className="text-slate-600 dark:text-slate-400">Acknowledged:</span>
                  <span className="ml-2 font-medium text-slate-900 dark:text-slate-100">
                    {item._count.acknowledgments} / {item._count.recipients}
                  </span>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Acknowledge Modal (Reuse Reminder Modal Pattern) */}
      {showAcknowledgeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-800 p-6 shadow-xl">
            <h3 className="mb-4 text-lg font-semibold text-slate-100">
              Acknowledge Information
            </h3>
            <p className="mb-4 text-sm text-slate-300">
              You confirm that you have read and understood this information.
            </p>
            <div className="mb-4">
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Comment (Optional)
              </label>
              <textarea
                value={acknowledgeComment}
                onChange={(e) => setAcknowledgeComment(e.target.value)}
                rows={3}
                placeholder="Add any comments or notes..."
                className="w-full rounded-md border border-slate-600 bg-slate-900 px-3 py-2 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => {
                  setShowAcknowledgeModal(false);
                  setAcknowledgeComment('');
                }}
                className="rounded-md border border-slate-600 px-4 py-2 text-sm text-slate-200 transition-colors hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                onClick={handleAcknowledge}
                disabled={acknowledgeBusy}
                className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 disabled:opacity-50"
              >
                {acknowledgeBusy ? 'Acknowledging...' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default InfoDeskDetail;

