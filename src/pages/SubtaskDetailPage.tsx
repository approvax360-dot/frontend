import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { format } from 'date-fns';
import subtaskAPI, { Subtask } from '../services/subtaskApi';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../hooks/useToast';
import CommentsPanel from '../components/CommentsPanel';
import TimelinePanel from '../components/TimelinePanel';
import DependencyManager from '../components/subtasks/DependencyManager';
import EditSubtaskModal from '../components/subtasks/EditSubtaskModal';

// ========== DESIGN SYSTEM CONSTANTS ==========
const statusBadgeStyles: Record<string, string> = {
  pending: 'bg-slate-100 text-slate-800 dark:bg-slate-800/60 dark:text-slate-300',
  in_progress: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
  completed: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
  blocked: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
};

const statusAccentStyles: Record<string, string> = {
  pending: 'bg-slate-400',
  in_progress: 'bg-amber-400',
  completed: 'bg-emerald-400',
  blocked: 'bg-rose-400',
};

const STATUS_PILL_COMPACT = 'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold';

const priorityBadgeStyles: Record<string, string> = {
  high: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300',
  medium: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  low: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300',
};

// ========== SECTION CARD COMPONENT ==========
const SectionCard = ({
  title,
  subtitle,
  right,
  status,
  children,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  status?: React.ReactNode;
  children: React.ReactNode;
}) => (
  <section className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
    <header className="flex items-center justify-between border-b border-slate-100 px-3 py-2 sm:px-6 sm:py-4 dark:border-slate-700">
      <div className="flex-1 min-w-0">
        <h2 className="text-lg sm:text-xl font-semibold text-slate-900 dark:text-slate-100 break-words">{title}</h2>
        {subtitle && (
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>
        )}
      </div>
      <div className="ml-4 flex items-center gap-2 flex-shrink-0">
        {status && <div className="hidden sm:block">{status}</div>}
        {right}
      </div>
    </header>
    <div className="px-3 py-2 sm:px-6 sm:py-6">{children}</div>
  </section>
);

const EditIcon = ({ className = '' }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={`h-5 w-5 ${className}`}
  >
    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
  </svg>
);

// ========== MAIN COMPONENT ==========
const SubtaskDetailPage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  
  const [subtask, setSubtask] = useState<Subtask | null>(null);
  const [availableSubtasks, setAvailableSubtasks] = useState<Subtask[]>([]);
  const [timeline, setTimeline] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [comment, setComment] = useState('');
  const [commentBusy, setCommentBusy] = useState(false);
  const [activeTab, setActiveTab] = useState<'description' | 'dependencies'>('description');
  const [isEditingDetails, setIsEditingDetails] = useState(false);

  // Mobile detection
  const isMobile = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(max-width: 768px)').matches;
  }, []);
  const [mobileTab, setMobileTab] = useState<'comments' | 'activity'>('comments');

  useEffect(() => {
    loadInitial();
  }, [id]);

  const loadInitial = async () => {
    try {
      setIsLoading(true);
      await Promise.all([loadSubtask(), loadTimeline()]);
    } finally {
      setIsLoading(false);
    }
  };

  const loadSubtask = async () => {
    if (!id) return;
    try {
      const response = await subtaskAPI.getById(id);
      setSubtask(response.data);
      if (response.data.parentTaskId) {
        loadAvailableSubtasks(response.data.parentTaskId);
      }
    } catch (error: any) {
      console.error('Failed to load subtask:', error);
      showToast(error.response?.data?.error || 'Failed to load subtask', 'error');
      navigate('/tasks');
    }
  };

  const loadAvailableSubtasks = async (parentTaskId: string) => {
    try {
      const response = await subtaskAPI.getByParent(parentTaskId);
      setAvailableSubtasks(response.data);
    } catch (error: any) {
      console.error('Failed to load available subtasks:', error);
    }
  };

  const loadTimeline = async () => {
    if (!id) return;
    try {
      const subtaskData = await subtaskAPI.getById(id);
      const combinedTimeline = [
        ...(subtaskData.data.comments || []).map((c: any) => ({ ...c, type: 'comment' })),
        ...(subtaskData.data.activities || []).map((a: any) => ({ ...a, type: 'activity' }))
      ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setTimeline(combinedTimeline);
    } catch (error) {
      console.error('Failed to load timeline:', error);
      setTimeline([]);
    }
  };

  const handleStatusChange = async (newStatus: 'pending' | 'in_progress' | 'completed') => {
    if (!subtask) return;
    try {
      setUpdating(true);
      await subtaskAPI.update(subtask.id, { status: newStatus });
      await Promise.all([loadSubtask(), loadTimeline()]);
      showToast('Status updated successfully', 'success');
    } catch (error: any) {
      console.error('Failed to update status:', error);
      showToast(error.response?.data?.error || 'Failed to update status', 'error');
    } finally {
      setUpdating(false);
    }
  };

  const handleAddComment = async (value?: string) => {
    const content = (value ?? comment).trim();
    if (!content || !id) return;
    try {
      setCommentBusy(true);
      await subtaskAPI.addComment(id, content);
      setComment('');
      await Promise.all([loadSubtask(), loadTimeline()]);
    } catch (error) {
      showToast('Failed to add comment', 'error');
    } finally {
      setCommentBusy(false);
    }
  };

  const handleEdit = () => {
    setIsEditingDetails(true);
  };

  const isViewOnly = subtask?.accessLevel === 'view-only';
  const canEdit = !isViewOnly || user?.role === 'admin';
  const isOverdue = subtask?.dueDate && 
    new Date(subtask.dueDate) < new Date() && 
    subtask.status !== 'completed';

  const getStatusLabel = (value: string) =>
    value.replace(/_/g, ' ').charAt(0).toUpperCase() + value.slice(1).replace(/_/g, ' ');

  // LOADING STATE
  if (isLoading || !subtask) {
    return (
      <div className="flex h-full items-center justify-center bg-slate-50 dark:bg-slate-900">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-indigo-400 border-t-transparent" />
          <p className="text-sm text-slate-500 dark:text-slate-300">Loading subtask…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-full flex-col bg-slate-50 dark:bg-slate-900">
      {/* FIXED HEADER */}
      <header className="fixed top-[68px] left-0 lg:left-[256px] right-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 sm:gap-3 px-3 py-2 sm:px-6 sm:py-3">
          <div className="flex-1 min-w-0">
            {/* Breadcrumb */}
            <nav className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
              <button
                onClick={() => navigate('/workspace')}
                className="hover:text-slate-900 dark:hover:text-slate-200 transition font-medium"
              >
                Tasks
              </button>
              <span className="text-slate-400 dark:text-slate-500">/</span>
              <button
                onClick={() => navigate(`/tasks/${subtask.parentTaskId}`)}
                className="hover:text-slate-900 dark:hover:text-slate-200 transition truncate max-w-[200px] font-medium"
                title={subtask.parentTask?.title}
              >
                {subtask.parentTask?.title}
              </button>
              <span className="text-slate-400 dark:text-slate-500">/</span>
              <div className="flex items-center gap-2">
                <span 
                  className="inline-flex items-center justify-center w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-slate-500 flex-shrink-0" 
                  title="Subtask" 
                />
                <span className="text-lg text-slate-900 dark:text-slate-100 font-semibold break-words" title={subtask.title}>
                  {subtask.title}
                </span>
              </div>
            </nav>
          </div>
        </div>
      </header>

      {/* MOBILE BOTTOM TAB BAR */}
      {isMobile && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 p-2 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setMobileTab('comments')}
              className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
                mobileTab === 'comments'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              Comments
            </button>
            <button
              onClick={() => setMobileTab('activity')}
              className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
                mobileTab === 'activity'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              Activity
            </button>
          </div>
        </div>
      )}

      {/* MAIN GRID LAYOUT */}
      <main className={`mx-auto grid w-full max-w-6xl flex-1 grid-cols-12 gap-3 sm:gap-6 px-3 pt-[124px] sm:pt-[104px] py-4 sm:px-6 sm:py-6 ${isMobile ? 'pb-20' : ''}`}>
        
        {/* LEFT CONTENT COLUMN */}
        {(!isMobile || mobileTab === 'comments') && (
          <div className="col-span-12 md:col-span-8 flex min-w-0 flex-col gap-3 sm:gap-6 pb-20 lg:pb-0">
            
            {/* SUBTASK DETAILS CARD */}
            <SectionCard
              title={subtask.title}
              subtitle="Subtask Details"
              status={
                <>
                  <span className={`${STATUS_PILL_COMPACT} ${statusBadgeStyles[subtask.status] ?? statusBadgeStyles.pending}`}>
                    <span 
                      aria-hidden="true"
                      className={`h-2 w-2 flex-shrink-0 rounded-full ${statusAccentStyles[subtask.status] ?? statusAccentStyles.pending}`} 
                    />
                    <span>{getStatusLabel(subtask.status)}</span>
                  </span>
                  {isOverdue && (
                    <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300">
                      ⏰ Overdue
                    </span>
                  )}
                  {isViewOnly && (
                    <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                      👁️ View Only
                    </span>
                  )}
                </>
              }
              right={
                canEdit ? (
                  <button
                    onClick={handleEdit}
                    className="inline-flex items-center justify-center rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition focus:outline-none focus:ring-2 focus:ring-indigo-400 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                    aria-label="Edit subtask"
                    title="Edit subtask"
                  >
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                  </button>
                ) : null
              }
            >
              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                <div>
                  <p className="text-xs uppercase tracking-wide text-slate-400">Created By</p>
                  <p className="mt-1 text-sm font-medium text-slate-700 dark:text-slate-200">
                    {subtask.createdBy?.name || 'Unknown'}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-slate-400">Assignee</p>
                  <p className="mt-1 text-sm font-medium text-slate-700 dark:text-slate-200">
                    {subtask.assignee?.name || 'Unassigned'}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-slate-400">Start Date</p>
                  <p className="mt-1 text-sm font-medium text-slate-700 dark:text-slate-200">
                    {subtask.startDate ? format(new Date(subtask.startDate), 'MMM dd, yyyy') : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-slate-400">Due Date</p>
                  <p className="mt-1 text-sm font-medium text-slate-700 dark:text-slate-200">
                    {subtask.dueDate ? format(new Date(subtask.dueDate), 'MMM dd, yyyy') : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-slate-400">Estimated Time</p>
                  <p className="mt-1 text-sm font-medium text-slate-700 dark:text-slate-200">
                    {subtask.estimatedHours ? `${subtask.estimatedHours} hours` : '—'}
                  </p>
                </div>
                {subtask.priority && (
                  <div>
                    <p className="text-xs uppercase tracking-wide text-slate-400">Priority</p>
                    <span className={`inline-block mt-1 px-2 py-1 rounded-full text-xs font-semibold ${priorityBadgeStyles[subtask.priority] || priorityBadgeStyles.low}`}>
                      {subtask.priority.charAt(0).toUpperCase() + subtask.priority.slice(1)}
                    </span>
                  </div>
                )}
              </div>

              {/* Status Actions */}
              {canEdit && subtask.status !== 'completed' && (
                <div className="flex gap-2 mt-4 pt-4 border-t border-slate-200 dark:border-slate-700">
                  {subtask.status === 'pending' && (
                    <button
                      onClick={() => handleStatusChange('in_progress')}
                      disabled={updating}
                      className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition font-medium"
                    >
                      {updating ? 'Updating...' : 'Start Work'}
                    </button>
                  )}
                  {subtask.status === 'in_progress' && (
                    <button
                      onClick={() => handleStatusChange('completed')}
                      disabled={updating}
                      className="px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50 transition font-medium"
                    >
                      {updating ? 'Updating...' : 'Mark Completed'}
                    </button>
                  )}
                </div>
              )}
            </SectionCard>

            {/* PARENT TASK REFERENCE */}
            <div className="rounded-2xl border-2 border-blue-200 bg-gradient-to-br from-blue-50 to-indigo-50/60 p-4 sm:p-6 shadow-sm dark:border-blue-800/50 dark:from-blue-900/20 dark:to-indigo-900/20">
              <h3 className="font-semibold text-slate-900 dark:text-slate-100 mb-2">📌 Part of Parent Task</h3>
              <button
                onClick={() => navigate(`/tasks/${subtask.parentTaskId}`)}
                className="text-blue-600 dark:text-blue-400 hover:underline text-lg font-medium"
              >
                🔗 {subtask.parentTask?.title}
              </button>
              <div className="text-sm text-slate-600 dark:text-slate-400 mt-2">
                Owner: {subtask.parentTask?.creator?.name} • Status: {subtask.parentTask?.status}
                {subtask.parentTask?.dueDate && (
                  <> • Due: {format(new Date(subtask.parentTask.dueDate), 'MMM d, yyyy')}</>
                )}
              </div>
            </div>

            {/* DESCRIPTION & DEPENDENCIES TABS */}
            <SectionCard title="Details">
              <div className="border-b border-slate-200 dark:border-slate-700 -mx-3 sm:-mx-6 px-3 sm:px-6 mb-4">
                <nav className="flex gap-4">
                  {(['description', 'dependencies'] as const).map((tab) => (
                    <button
                      key={tab}
                      onClick={() => setActiveTab(tab)}
                      className={`px-2 py-3 text-sm font-medium border-b-2 transition ${
                        activeTab === tab
                          ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400'
                          : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300'
                      }`}
                    >
                      {tab.charAt(0).toUpperCase() + tab.slice(1)}
                    </button>
                  ))}
                </nav>
              </div>

              {activeTab === 'description' && (
                <div>
                  <p className="text-xs uppercase tracking-wide text-slate-400 mb-2">Description</p>
                  <div className="text-sm leading-relaxed text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                    {subtask.description || 'No description provided'}
                  </div>
                </div>
              )}

              {activeTab === 'dependencies' && (
                <DependencyManager
                  subtask={subtask}
                  availableSubtasks={availableSubtasks}
                  onUpdate={loadSubtask}
                  readOnly={isViewOnly}
                />
              )}
            </SectionCard>
          </div>
        )}

        {/* RIGHT SIDEBAR */}
        <aside className="col-span-12 md:col-span-4">
          <div className="relative">
            <div className={`${isMobile ? '' : 'sticky top-[128px]'} z-20 space-y-3 sm:space-y-4`}>
              {(!isMobile || mobileTab === 'comments') && (
                <section>
                  <CommentsPanel
                    taskId={subtask.id}
                    comments={(timeline.filter(t => t.type === 'comment').map((c: any) => ({
                      ...c,
                      createdAt: c.timestamp || c.createdAt,
                    })) as any) || []}
                    commentValue={comment}
                    onChangeComment={setComment}
                    onSubmit={handleAddComment}
                    isSubmitting={commentBusy}
                  />
                </section>
              )}
              {(!isMobile || mobileTab === 'activity') && (
                <section>
                  <TimelinePanel items={timeline} />
                </section>
              )}
            </div>
          </div>
        </aside>
      </main>

      {/* Edit Subtask Modal */}
      {isEditingDetails && subtask && (
        <EditSubtaskModal
          subtask={subtask}
          parentTaskDueDate={subtask.parentTask?.dueDate}
          onClose={() => setIsEditingDetails(false)}
          onSuccess={() => {
            loadSubtask();
            setIsEditingDetails(false);
          }}
        />
      )}
    </div>
  );
};

export default SubtaskDetailPage;

