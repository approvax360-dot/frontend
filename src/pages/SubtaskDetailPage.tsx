import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { format } from 'date-fns';
import subtaskAPI, { Subtask } from '../services/subtaskApi';
import SubtaskBadge from '../components/subtasks/SubtaskBadge';
import DependencyManager from '../components/subtasks/DependencyManager';
import SubtaskChecklistCard from '../components/subtasks/SubtaskChecklistCard';
import SubtaskActionButtons from '../components/subtasks/SubtaskActionButtons';
import CommentsPanel from '../components/CommentsPanel';
import TimelinePanel from '../components/TimelinePanel';
import { useToast } from '../hooks/useToast';
import SectionCard from '../components/mom/SectionCard';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { SubtaskReviewBadge } from '../components/subtasks/SubtaskReviewBadge';
import { SubtaskReviewActions } from '../components/subtasks/SubtaskReviewActions';
import { SubtaskReviewHistory } from '../components/subtasks/SubtaskReviewHistory';
import { submitSubtaskForReview } from '../services/subtaskReviewApi';
import { DEFAULT_WORKING_DAYS_SETTINGS, OrganizationWorkingDaysSettings } from '../utils/workingDaysCalculator';
import { buildSubtaskPlanningMetrics, delayAttributionLabel } from '../utils/subtaskPlanningMetrics';
import {
  canPreviewAttachment,
  getAttachmentDownloadUrl,
  getAttachmentViewUrl,
} from '../utils/attachmentUrl';
import { confirmDelete } from '../components/Common/confirmDelete';

interface Attachment {
  id: string;
  fileName: string;
  fileUrl: string;
  fileSize: number;
  mimeType: string;
  uploadedBy: { id: string; name: string; email: string };
  createdAt: string;
}

const SubtaskDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { user } = useAuth();
  
  const [subtask, setSubtask] = useState<Subtask | null>(null);
  const [availableSubtasks, setAvailableSubtasks] = useState<Subtask[]>([]);
  const [loading, setLoading] = useState(true);
  const [comment, setComment] = useState('');
  const [commentBusy, setCommentBusy] = useState(false);
  const [users, setUsers] = useState<Array<{ id: string; name: string; email: string }>>([]);
  const [mobileTab, setMobileTab] = useState<'comments' | 'activity'>('comments');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [workingDaysSettings, setWorkingDaysSettings] = useState<OrganizationWorkingDaysSettings>(DEFAULT_WORKING_DAYS_SETTINGS);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [startBusy, setStartBusy] = useState(false);
  const [completeBusy, setCompleteBusy] = useState(false);
  const [resubmitBusy, setResubmitBusy] = useState(false);

  const isMobile = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(max-width: 768px)').matches;
  }, []);

  // Fetch subtask details
  // isRefresh: when true, skip loading overlay and don't navigate away on error (user is already on page)
  const fetchSubtask = async (isRefresh = false) => {
    if (!id) return;
    
    try {
      if (!isRefresh) setLoading(true);
      const response = await subtaskAPI.getById(id);
      setSubtask(response.data);
      
      // Fetch available subtasks for dependency management
      if (response.data.parentTaskId) {
        const subtasksResponse = await subtaskAPI.getByParent(response.data.parentTaskId);
        setAvailableSubtasks(subtasksResponse.data || []);
      }
    } catch (error: any) {
      console.error('Failed to load subtask:', error);
      showToast(error.response?.data?.error || 'Failed to load subtask', 'error');
      if (!isRefresh) navigate('/tasks');
    } finally {
      if (!isRefresh) setLoading(false);
    }
  };

  // Fetch users for checklist assignee selection
  const fetchUsers = async () => {
    try {
      const response = await api.get('/users');
      setUsers(response.data || []);
    } catch (error) {
      console.error('Failed to fetch users:', error);
    }
  };

  // Fetch attachments
  const fetchAttachments = async () => {
    if (!id) return;
    try {
      const response = await subtaskAPI.getAttachments(id);
      setAttachments(response.data || []);
    } catch (error) {
      console.error('Failed to fetch attachments:', error);
    }
  };

  const resolveWorkingDays = (saturdayWorking: 'none' | 'all' | 'alternate' | '2nd_4th'): number[] => {
    // Current calculator supports fixed weekdays; treat non-"none" modes as Saturday non-working.
    if (saturdayWorking === 'none') return [1, 2, 3, 4, 5, 6];
    return [1, 2, 3, 4, 5];
  };

  const fetchWorkingDaysSettings = async () => {
    try {
      const [holidaysResponse, saturdayConfigResponse] = await Promise.all([
        api.get('/bank-holidays'),
        api.get('/bank-holidays/saturday-config')
      ]);
      const holidayDates = (holidaysResponse.data || []).map((h: any) => h.date).filter(Boolean);
      const saturdayWorking = (saturdayConfigResponse.data?.saturdayWorking || 'all') as
        'none' | 'all' | 'alternate' | '2nd_4th';
      setWorkingDaysSettings({
        workingDays: resolveWorkingDays(saturdayWorking),
        holidays: holidayDates
      });
    } catch (error) {
      console.error('Failed to fetch working days settings:', error);
      setWorkingDaysSettings(DEFAULT_WORKING_DAYS_SETTINGS);
    }
  };

  useEffect(() => {
    fetchSubtask();
    fetchUsers();
    fetchAttachments();
    fetchWorkingDaysSettings();
  }, [id]);

  const handleEdit = () => {
    if (id) {
      navigate(`/subtasks/${id}/edit`);
    }
  };

  const handleAddComment = async (content: string) => {
    if (!id) return;
    
    setCommentBusy(true);
    try {
      await subtaskAPI.addComment(id, content);
      await fetchSubtask(true);
      setComment('');
      showToast('Comment added successfully!', 'success');
    } catch (error: any) {
      console.error('Failed to add comment:', error);
      showToast(error.response?.data?.error || 'Failed to add comment', 'error');
    } finally {
      setCommentBusy(false);
    }
  };

  const handleEditComment = async (commentId: string, content: string) => {
    if (!id) return;
    try {
      await subtaskAPI.updateComment(id, commentId, content);
      await fetchSubtask(true);
      showToast('Comment updated', 'success');
    } catch (error: any) {
      console.error('Failed to update comment:', error);
      showToast(error.response?.data?.error || 'Failed to update comment', 'error');
      throw error; // keep the editor open
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!id) return;
    try {
      await subtaskAPI.deleteComment(id, commentId);
      await fetchSubtask(true);
      showToast('Comment deleted', 'success');
    } catch (error: any) {
      console.error('Failed to delete comment:', error);
      showToast(error.response?.data?.error || 'Failed to delete comment', 'error');
      throw error;
    }
  };

  // Handle status changes
  const handleStart = async () => {
    if (!id || !subtask) return;
    
    setStartBusy(true);
    try {
      await subtaskAPI.update(id, { status: 'in_progress' });
      await fetchSubtask(true);
      showToast('Subtask started successfully!', 'success');
    } catch (error: any) {
      console.error('Failed to start subtask:', error);
      // Show detailed error message from backend (includes blocking details)
      const errorData = error.response?.data || {};
      let errorMessage = errorData.message || errorData.error || 'Failed to start subtask';
      
      // If there's a reason and blockedBy info, include it
      if (errorData.reason) {
        errorMessage = `${errorMessage}: ${errorData.reason}`;
        if (errorData.blockedBy && errorData.blockedBy.length > 0) {
          errorMessage += `\nBlocked by: ${errorData.blockedBy.join(', ')}`;
        }
      }
      
      // Use alert for detailed messages (toast might truncate)
      if (errorData.blockedBy || errorData.reason) {
        alert(errorMessage);
      } else {
        showToast(errorMessage, 'error');
      }
    } finally {
      setStartBusy(false);
    }
  };

  const handleComplete = async () => {
    if (!id || !subtask) return;
    if (!(subtask.assigneeId === user?.id || user?.role === 'admin')) {
      showToast('Only assignee or admin can complete this subtask', 'error');
      return;
    }
    const confirmed = window.confirm(
      `Mark subtask "${subtask.title}" as completed?`
    );
    if (!confirmed) return;
    
    setCompleteBusy(true);
    try {
      await subtaskAPI.update(id, { status: 'completed' });
      await fetchSubtask(true);
      showToast('Subtask completed successfully!', 'success');
    } catch (error: any) {
      console.error('Failed to complete subtask:', error);
      // Show detailed error message from backend (includes blocking details)
      const errorData = error.response?.data || {};
      let errorMessage = errorData.message || errorData.error || 'Failed to complete subtask';
      
      // If there's a reason and blockedBy info, include it
      if (errorData.reason) {
        errorMessage = `${errorMessage}: ${errorData.reason}`;
        if (errorData.blockedBy && errorData.blockedBy.length > 0) {
          errorMessage += `\nBlocked by: ${errorData.blockedBy.join(', ')}`;
        }
      }
      
      // Use alert for detailed messages (toast might truncate)
      if (errorData.blockedBy || errorData.reason) {
        alert(errorMessage);
      } else {
        showToast(errorMessage, 'error');
      }
    } finally {
      setCompleteBusy(false);
    }
  };

  const handleResubmit = async () => {
    if (!id || !subtask) return;
    
    setResubmitBusy(true);
    try {
      await submitSubtaskForReview(id);
      await fetchSubtask(true);
      showToast('Subtask resubmitted for review successfully!', 'success');
    } catch (error: any) {
      console.error('Failed to resubmit subtask:', error);
      const errorMessage = error.response?.data?.error || error.response?.data?.message || 'Failed to resubmit subtask';
      showToast(errorMessage, 'error');
    } finally {
      setResubmitBusy(false);
    }
  };

  // Handle attachments

  const handleAttachmentUpload = async (files: FileList | null) => {
    if (!id || !files || files.length === 0) return;

    setUploadBusy(true);
    try {
      // 2MB is PER FILE (not a combined total for the subtask).
      let uploaded = 0;
      const failures: string[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (file.size > 2 * 1024 * 1024) {
          failures.push(`${file.name}: exceeds 2MB per-file limit`);
          continue;
        }
        try {
          await subtaskAPI.uploadAttachment(id, file);
          uploaded += 1;
        } catch (error: any) {
          failures.push(
            `${file.name}: ${error.response?.data?.error || error.message || 'upload failed'}`,
          );
        }
      }
      await Promise.all([fetchAttachments(), fetchSubtask(true)]);
      if (failures.length > 0) {
        showToast(
          uploaded > 0
            ? `Uploaded ${uploaded}; ${failures.length} failed`
            : failures[0],
          uploaded > 0 ? 'warning' : 'error',
        );
      } else {
        showToast('Attachment(s) uploaded successfully!', 'success');
      }
    } catch (error: any) {
      console.error('Failed to upload attachment:', error);
      const errorMsg = error.response?.data?.error || 'Failed to upload attachment';
      showToast(errorMsg, 'error');
    } finally {
      setUploadBusy(false);
    }
  };

  const handleAttachmentDelete = async (attachmentId: string) => {
    if (!id) return;
    if (!(await confirmDelete({ title: 'Remove attachment', mode: 'hold', actionLabel: 'Remove' }))) return;

    try {
      await subtaskAPI.deleteAttachment(id, attachmentId);
      await Promise.all([fetchAttachments(), fetchSubtask(true)]);
      showToast('Attachment removed successfully!', 'success');
    } catch (error: any) {
      console.error('Failed to delete attachment:', error);
      showToast(error.response?.data?.error || 'Failed to remove attachment', 'error');
    }
  };

  // Check if user can manage this subtask
  const canManage = useMemo(() => {
    if (!subtask || !user) return false;
    // User can manage if they are:
    // 1. The assignee
    // 2. The creator
    // 3. An admin
    // 4. The parent task creator or assignee
    return (
      subtask.assigneeId === user.id ||
      subtask.createdById === user.id ||
      user.role === 'admin' ||
      subtask.parentTask?.creatorId === user.id ||
      subtask.parentTask?.assigneeId === user.id
    );
  }, [subtask, user]);

  const canCompleteSubtask = useMemo(() => {
    if (!subtask || !user) return false;
    return subtask.assigneeId === user.id || user.role === 'admin';
  }, [subtask, user]);

  // Build timeline from comments and activities (consistent with TaskDetailNew)
  const timeline = useMemo(() => {
    if (!subtask) return [];
    
    const items: any[] = [];
    
    // Add activities
    if (subtask.activities) {
      subtask.activities.forEach((activity: any) => {
        items.push({
          id: `activity-${activity.id}`,
          type: 'activity',
          action: activity.action,
          description: activity.details?.description || activity.action,
          user: activity.user,
          timestamp: activity.createdAt,
          createdAt: activity.createdAt,
        });
      });
    }
    
    // Add comments
    if (subtask.comments) {
      subtask.comments.forEach((comment: any) => {
        items.push({
          id: `comment-${comment.id}`,
          commentId: comment.id,
          editedAt: comment.editedAt ?? null,
          type: 'comment',
          action: 'commented',
          description: `${comment.user?.name || 'Someone'} commented`,
          content: comment.content,
          user: comment.user,
          timestamp: comment.createdAt,
          createdAt: comment.createdAt,
        });
      });
    }
    
    // Add attachments
    attachments.forEach((attachment) => {
      items.push({
        id: `attachment-${attachment.id}`,
        type: 'activity',
        action: 'attachment_added',
        description: `${attachment.uploadedBy.name} added attachment: ${attachment.fileName}`,
        user: attachment.uploadedBy,
        timestamp: attachment.createdAt,
        createdAt: attachment.createdAt,
        filename: attachment.fileName,
      });
    });
    
    // Sort by timestamp (newest first)
    return items.sort((a, b) => {
      const timeA = new Date(a.timestamp || a.createdAt || 0).getTime();
      const timeB = new Date(b.timestamp || b.createdAt || 0).getTime();
      return timeB - timeA;
    });
  }, [subtask, attachments]);

  // Extract comments for CommentsPanel (consistent with TaskDetailNew)
  const timelineComments = useMemo(() => {
    return timeline
      .filter((item) => item.type === 'comment')
      .map((item) => ({
        id: item.id,
        commentId: item.commentId,
        editedAt: item.editedAt,
        content: item.content,
        createdAt: item.timestamp || item.createdAt,
        user: item.user,
      }));
  }, [timeline]);

  const isOverdue = useMemo(() => {
    if (!subtask?.dueDate || subtask.status === 'completed') return false;
    return new Date(subtask.dueDate) < new Date();
  }, [subtask]);

  const planningInsights = useMemo(() => {
    if (!subtask) return null;
    const metrics = buildSubtaskPlanningMetrics(subtask as any, workingDaysSettings);
    return {
      ...metrics,
      scheduleVarianceDays: metrics.forecastVarianceDays,
    };
  }, [subtask, workingDaysSettings]);

  const statusBadgeStyles: Record<string, string> = {
    pending: 'bg-slate-100 text-slate-800 dark:bg-slate-700/70 dark:text-slate-200',
    in_progress: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
    completed: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
    blocked: 'bg-rose-100 text-rose-800 dark:bg-rose-900/30 dark:text-rose-300',
  };

  const statusAccentStyles: Record<string, string> = {
    pending: 'bg-slate-400',
    in_progress: 'bg-amber-400',
    completed: 'bg-emerald-400',
    blocked: 'bg-rose-400',
  };

  const STATUS_PILL_COMPACT = 'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold';

  const getStatusLabel = (status: string) => {
    return status.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase());
  };

  const priorityColors = {
    low: 'bg-slate-100 text-slate-700',
    medium: 'bg-amber-100 text-amber-700',
    high: 'bg-rose-100 text-rose-700',
  };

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

  const formatDate = (value?: string | null, withTime = false) => {
    if (!value) return '—';
    try {
      const date = new Date(value);
      if (isNaN(date.getTime())) return '—';
      return format(date, withTime ? 'MMM dd, yyyy • HH:mm' : 'MMM dd, yyyy');
    } catch (error) {
      return '—';
    }
  };

  if (loading || !subtask) {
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
              {subtask.parentTask?.project && (
                <>
                  <span className="text-slate-400 dark:text-slate-500">/</span>
                  <button
                    onClick={() => navigate(`/workspace?project=${subtask.parentTask?.project?.id}`)}
                    className="hover:text-slate-900 dark:hover:text-slate-200 transition truncate max-w-[150px] font-medium"
                    title={subtask.parentTask.project.name}
                  >
                    {subtask.parentTask.project.name}
                  </button>
                </>
              )}
              <span className="text-slate-400 dark:text-slate-500">/</span>
              <button
                onClick={() => navigate(`/tasks/${subtask.parentTaskId}`)}
                className="hover:text-slate-900 dark:hover:text-slate-200 transition truncate max-w-[150px] font-medium"
                title={subtask.parentTask?.title}
              >
                {subtask.parentTask?.title || 'Parent Task'}
              </button>
              <span className="text-slate-400 dark:text-slate-500">/</span>
              <div className="flex items-center gap-2">
                <span className="text-lg text-slate-900 dark:text-slate-100 font-semibold break-words" title={subtask.title}>
                  {subtask.title}
                </span>
              </div>
            </nav>
            <div className="mt-1 flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 dark:bg-indigo-500" />
                Subtask
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2" />
        </div>
      </header>

      {/* Mobile bottom tab bar */}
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

      <main className={`mx-auto grid w-full max-w-6xl flex-1 grid-cols-12 gap-3 sm:gap-6 px-3 pt-[124px] sm:pt-[104px] py-4 sm:px-6 sm:py-6 ${isMobile ? 'pb-20' : ''}`}>
        {(!isMobile || mobileTab === 'comments') && (
          <div className="col-span-12 md:col-span-8 flex min-w-0 flex-col gap-3 sm:gap-6 pb-20 lg:pb-0">
            <SectionCard
              title={subtask.title || 'Loading subtask...'}
              status={
                <>
                  <span
                    className={`${STATUS_PILL_COMPACT} ${
                      statusBadgeStyles[subtask.status] ?? 'bg-slate-200 text-slate-800 dark:bg-slate-700/70 dark:text-slate-200'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`h-2 w-2 flex-shrink-0 rounded-full ${
                        statusAccentStyles[subtask.status] ?? 'bg-slate-400'
                      }`}
                    />
                    <span>{getStatusLabel(subtask.status)}</span>
                  </span>
                  <span className={`${STATUS_PILL_COMPACT} ${priorityColors[subtask.priority || 'medium'] || priorityColors.medium}`}>
                    {(subtask.priority || 'medium').toUpperCase()}
                  </span>
                  {isOverdue && (
                    <span className={`${STATUS_PILL_COMPACT} bg-rose-100 text-rose-700`}>
                      OVERDUE
                    </span>
                  )}
                </>
              }
              right={
                canManage ? (
                  <button
                    onClick={handleEdit}
                    className="inline-flex items-center justify-center rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition focus:outline-none focus:ring-2 focus:ring-cyan-400 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                    aria-label="Edit subtask"
                  >
                    <EditIcon />
                  </button>
                ) : null
              }
            >
              {/* Status tag below title on mobile only */}
              {isMobile && (
                <div className="mb-3 flex items-center gap-2 flex-wrap">
                  <span
                    className={`${STATUS_PILL_COMPACT} ${
                      statusBadgeStyles[subtask.status] ?? 'bg-slate-200 text-slate-800 dark:bg-slate-700/70 dark:text-slate-200'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`h-2 w-2 flex-shrink-0 rounded-full ${
                        statusAccentStyles[subtask.status] ?? 'bg-slate-400'
                      }`}
                    />
                    <span>{getStatusLabel(subtask.status)}</span>
                  </span>
                  <span className={`${STATUS_PILL_COMPACT} ${priorityColors[subtask.priority || 'medium'] || priorityColors.medium}`}>
                    {(subtask.priority || 'medium').toUpperCase()}
                  </span>
                  {isOverdue && (
                    <span className={`${STATUS_PILL_COMPACT} bg-rose-100 text-rose-700`}>
                      OVERDUE
                    </span>
                  )}
                </div>
              )}
              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                <div>
                  <p className="text-xs uppercase tracking-wide text-slate-400">Assignee</p>
                  <p className="mt-1 text-sm font-medium text-slate-700 dark:text-slate-200">
                    {subtask.assignee?.name || 'Unassigned'}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-slate-400">Created By</p>
                  <p className="mt-1 text-sm font-medium text-slate-700 dark:text-slate-200">
                    {subtask.createdBy?.name || 'Unknown'}
                  </p>
                </div>
                {subtask.startDate && (
                  <div>
                    <p className="text-xs uppercase tracking-wide text-slate-400">Start Date</p>
                    <p className="mt-1 text-sm font-medium text-slate-700 dark:text-slate-200">
                      {formatDate(subtask.startDate)}
                    </p>
                  </div>
                )}
                {subtask.dueDate && (
                  <div>
                    <p className="text-xs uppercase tracking-wide text-slate-400">Due Date</p>
                    <p className={`mt-1 text-sm font-medium ${isOverdue ? 'text-rose-600' : 'text-slate-700 dark:text-slate-200'}`}>
                      {formatDate(subtask.dueDate)}
                    </p>
                  </div>
                )}
                {subtask.estimatedHours !== undefined && subtask.estimatedHours !== null && (
                  <div>
                    <p className="text-xs uppercase tracking-wide text-slate-400">Estimated Days</p>
                    <p className="mt-1 text-sm font-medium text-slate-700 dark:text-slate-200">
                      {Math.round((subtask.estimatedHours / 8) * 10) / 10}d
                    </p>
                  </div>
                )}
                {subtask.actualHours !== undefined && subtask.actualHours !== null && (
                  <div>
                    <p className="text-xs uppercase tracking-wide text-slate-400">Actual Hours</p>
                    <p className="mt-1 text-sm font-medium text-slate-700 dark:text-slate-200">
                      {subtask.actualHours}h
                    </p>
                  </div>
                )}
                {subtask.parentTask?.department && (
                  <div>
                    <p className="text-xs uppercase tracking-wide text-slate-400">Department</p>
                    <p className="mt-1 text-sm font-medium text-slate-700 dark:text-slate-200">
                      {subtask.parentTask.department.name || '—'}
                    </p>
                  </div>
                )}
                {subtask.parentTask?.project && (
                  <div>
                    <p className="text-xs uppercase tracking-wide text-slate-400">Project</p>
                    <p className="mt-1 text-sm font-medium text-slate-700 dark:text-slate-200">
                      {subtask.parentTask.project.name || '—'}
                    </p>
                  </div>
                )}
                {subtask.parentTask?.folder && (
                  <div>
                    <p className="text-xs uppercase tracking-wide text-slate-400">Folder</p>
                    <p className="mt-1 text-sm font-medium text-slate-700 dark:text-slate-200">
                      {subtask.parentTask.folder.name || '—'}
                    </p>
                  </div>
                )}
                {subtask.parentTask?.amount !== undefined && subtask.parentTask?.amount !== null && (
                  <div>
                    <p className="text-xs uppercase tracking-wide text-slate-400">Budget</p>
                    <p className="mt-1 text-sm font-medium text-slate-700 dark:text-slate-200">
                      {new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(subtask.parentTask.amount)}
                    </p>
                  </div>
                )}
              </div>
              {subtask.description && (
                <div className="mt-4 sm:mt-6">
                  <p className="text-xs uppercase tracking-wide text-slate-400">Description</p>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {subtask.description}
                  </p>
                </div>
              )}

              {/* Review Status Section — show when subtask has been submitted for review or needs revision */}
              {(subtask.status === 'completed' || (subtask.reviewStatus && subtask.reviewStatus !== 'not_submitted')) && (
                <div className="mt-4 sm:mt-6 pt-4 sm:pt-6 border-t border-slate-200 dark:border-slate-700">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-xs uppercase tracking-wide text-slate-400">Review Status</p>
                    <SubtaskReviewBadge reviewStatus={subtask.reviewStatus || 'not_submitted'} />
                  </div>

                  {/* Show review actions for task owner/creator/admin if pending review */}
                  {subtask.reviewStatus === 'pending_review' && 
                   (subtask.parentTask?.assigneeId === user?.id || 
                    subtask.parentTask?.creatorId === user?.id || 
                    user?.role === 'admin') && (
                    <div className="mt-4">
                      <SubtaskReviewActions
                        subtaskId={subtask.id}
                        subtaskTitle={subtask.title}
                        onReviewComplete={() => {
                          fetchSubtask(true);
                          showToast('Review action completed', 'success');
                        }}
                      />
                    </div>
                  )}

                  {/* Show reviewer info if approved */}
                  {subtask.reviewStatus === 'approved' && subtask.reviewedByUser && (
                    <div className="mt-3 rounded-md bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 p-3">
                      <div className="flex items-start gap-2">
                        <svg className="w-5 h-5 text-green-600 dark:text-green-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <div className="flex-1">
                          <p className="text-sm font-medium text-green-900 dark:text-green-100">
                            Approved by {subtask.reviewedByUser.name}
                          </p>
                          {subtask.reviewedAt && (
                            <p className="text-xs text-green-700 dark:text-green-300 mt-1">
                              {format(new Date(subtask.reviewedAt), 'MMM d, yyyy h:mm a')}
                            </p>
                          )}
                          {subtask.reviewComments && (
                            <p className="text-sm text-green-800 dark:text-green-200 mt-2">
                              "{subtask.reviewComments}"
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Show feedback if revision needed */}
                  {subtask.reviewStatus === 'revision_needed' && (
                    <div className="mt-3 rounded-md bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 p-3">
                      <div className="flex items-start gap-2">
                        <svg className="w-5 h-5 text-orange-600 dark:text-orange-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                        <div className="flex-1">
                          <p className="text-sm font-medium text-orange-900 dark:text-orange-100">
                            Changes Requested
                            {(subtask.revisionCount ?? 0) > 0 && (
                              <span className="ml-2 text-xs">
                                (Revision {subtask.revisionCount})
                              </span>
                            )}
                          </p>
                          {subtask.reviewedByUser && (
                            <p className="text-xs text-orange-700 dark:text-orange-300 mt-1">
                              by {subtask.reviewedByUser.name}
                            </p>
                          )}
                          {subtask.reviewComments ? (
                            <div className="mt-2 text-sm text-orange-800 dark:text-orange-200 bg-white dark:bg-orange-950/30 rounded p-2 border border-orange-200 dark:border-orange-800">
                              {subtask.reviewComments}
                            </div>
                          ) : (
                            <p className="mt-2 text-sm text-orange-700 dark:text-orange-300 italic">
                              No specific feedback provided. Please review and make necessary changes.
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Review History */}
                  {subtask.reviewHistory && subtask.reviewHistory.length > 0 && (
                    <div className="mt-4">
                      <SubtaskReviewHistory reviewHistory={subtask.reviewHistory} />
                    </div>
                  )}
                </div>
              )}
            </SectionCard>

            {/* Planning Visibility */}
            <SectionCard title="Planning Visibility" subtitle="Baseline vs forecast vs actual — with today-aware delay">
              {planningInsights && (
                <div
                  className={`mb-3 rounded-xl border p-3 sm:p-4 ${
                    (planningInsights.currentDelayDays || 0) > 0
                      ? 'border-rose-200 bg-rose-50 dark:border-rose-800/60 dark:bg-rose-900/20'
                      : 'border-emerald-200 bg-emerald-50 dark:border-emerald-800/60 dark:bg-emerald-900/20'
                  }`}
                >
                  <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">Current Delay</p>
                  <p className={`mt-1 text-lg font-semibold ${
                    (planningInsights.currentDelayDays || 0) > 0
                      ? 'text-rose-700 dark:text-rose-200'
                      : 'text-emerald-700 dark:text-emerald-200'
                  }`}>
                    {(planningInsights.currentDelayDays || 0) > 0
                      ? `${planningInsights.currentDelayDays}d late`
                      : 'On track'}
                  </p>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    {planningInsights.delayHeadline}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-900/50">
                  <p className="text-xs uppercase tracking-wide text-slate-500">Baseline</p>
                  <p className="mt-1 text-sm text-slate-700 dark:text-slate-200">
                    Start: <span className="font-semibold">{formatDate(planningInsights?.baselineStart?.toISOString())}</span>
                  </p>
                  <p className="text-sm text-slate-700 dark:text-slate-200">
                    Finish: <span className="font-semibold">{formatDate(planningInsights?.baselineDue?.toISOString())}</span>
                  </p>
                </div>
                <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-3 dark:border-indigo-800 dark:bg-indigo-900/20">
                  <p className="text-xs uppercase tracking-wide text-indigo-600 dark:text-indigo-300">Probable / Forecast</p>
                  <p className="mt-1 text-sm text-indigo-900 dark:text-indigo-100">
                    Start: <span className="font-semibold">{formatDate(planningInsights?.forecastStart?.toISOString())}</span>
                  </p>
                  <p className="text-sm text-indigo-900 dark:text-indigo-100">
                    Finish: <span className="font-semibold">{formatDate(planningInsights?.forecastDue?.toISOString())}</span>
                  </p>
                </div>
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-800 dark:bg-emerald-900/20">
                  <p className="text-xs uppercase tracking-wide text-emerald-600 dark:text-emerald-300">Actual</p>
                  <p className="mt-1 text-sm text-emerald-900 dark:text-emerald-100">
                    Start: <span className="font-semibold">{formatDate(planningInsights?.actualStart?.toISOString())}</span>
                  </p>
                  <p className="text-sm text-emerald-900 dark:text-emerald-100">
                    Finish: <span className="font-semibold">{formatDate(planningInsights?.actualEnd?.toISOString())}</span>
                  </p>
                </div>
              </div>

              <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900/60">
                <p className="text-xs uppercase tracking-wide text-slate-500">Delay Attribution</p>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4 text-sm">
                  <p className="text-slate-700 dark:text-slate-200" title="Days today is past baseline finish (only while task is not completed)">
                    Live slippage: <span className="font-semibold">{planningInsights?.liveSlippageDays || 0}d</span>
                  </p>
                  <p className="text-slate-700 dark:text-slate-200" title="Days dependencies pushed the planned start beyond baseline">
                    Dependency delay: <span className="font-semibold">{planningInsights?.dependencyDelayDays || 0}d</span>
                  </p>
                  <p className="text-slate-700 dark:text-slate-200" title="Forecast finish vs baseline finish (signed)">
                    Forecast variance: <span className={`font-semibold ${(planningInsights?.scheduleVarianceDays || 0) > 0 ? 'text-rose-600 dark:text-rose-300' : 'text-emerald-600 dark:text-emerald-300'}`}>
                      {planningInsights?.scheduleVarianceDays && planningInsights.scheduleVarianceDays > 0 ? '+' : ''}{planningInsights?.scheduleVarianceDays || 0}d
                    </span>
                  </p>
                  <p className="text-slate-700 dark:text-slate-200" title="Days actual finish overshot forecast finish (only when completed)">
                    Execution delay: <span className="font-semibold">{planningInsights?.executionDelayDays || 0}d</span>
                  </p>
                </div>
                {planningInsights && (planningInsights.currentDelayDays || 0) > 0 && (
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    Driver: <span className="font-medium">{delayAttributionLabel(planningInsights.delayAttribution)}</span>
                  </p>
                )}
                {planningInsights?.drivingDependency && (
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    Driving dependency: <span className="font-medium">{planningInsights.drivingDependency.dependsOnTitle}</span> (
                    {planningInsights.drivingDependency.type === 'finish_to_start' ? 'FS' : 'SS'}) on{' '}
                    {format(planningInsights.drivingDependency.anchorDate, 'MMM dd, yyyy')}
                  </p>
                )}
              </div>
            </SectionCard>

            {/* Action Buttons - Show if user can manage OR is the assignee */}
            {(canManage || subtask.assigneeId === user?.id) && (
              <SubtaskActionButtons
                subtask={subtask}
                onStart={handleStart}
                onComplete={handleComplete}
                onResubmit={handleResubmit}
                canComplete={canCompleteSubtask}
                startBusy={startBusy}
                completeBusy={completeBusy}
                resubmitBusy={resubmitBusy}
              />
            )}

            {/* Attachments Section */}
            <SectionCard title="Attachments" subtitle="Share invoices, briefs, or other context.">
              <div className="space-y-3 sm:space-y-4">
                {canManage && (
                  <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-white px-3 py-6 sm:px-4 sm:py-10 text-center text-sm text-slate-500 transition hover:border-indigo-400 hover:text-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:border-indigo-400/70">
                    <span className="font-medium text-indigo-600 dark:text-indigo-300">
                      {uploadBusy ? 'Uploading…' : 'Drag & drop or click to upload'}
                    </span>
                    <span className="mt-1 text-xs">PDF, DOCX, XLSX, PNG up to 2MB</span>
                    <input
                      type="file"
                      multiple
                      onChange={(event) => handleAttachmentUpload(event.target.files)}
                      className="hidden"
                      disabled={uploadBusy}
                    />
                  </label>
                )}

                {attachments.length === 0 && (
                  <p className="rounded-lg border border-dashed border-slate-200 px-3 py-4 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
                    No attachments yet
                  </p>
                )}

                <ul className="space-y-3">
                  {attachments.map((attachment) => {
                    const canPreview = canPreviewAttachment(attachment.mimeType, attachment.fileName);
                    const viewUrl = getAttachmentViewUrl(attachment.fileUrl, attachment.fileName);
                    const downloadUrl = getAttachmentDownloadUrl(attachment.fileUrl, attachment.fileName);
                    return (
                    <li
                      key={attachment.id}
                      className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm shadow-sm dark:border-slate-700 dark:bg-slate-900"
                    >
                      <div>
                        <p className="font-medium text-slate-700 dark:text-slate-200">
                          {attachment.fileName}
                        </p>
                        <p className="text-xs text-slate-400">
                          Uploaded by {attachment.uploadedBy.name} on {formatDate(attachment.createdAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        {canPreview && (
                          <a
                            href={viewUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded-full border border-slate-200 px-3 py-1 text-xs font-medium text-slate-600 transition hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700 dark:text-slate-300 dark:hover:border-indigo-400 dark:hover:text-indigo-300"
                          >
                            Preview
                          </a>
                        )}
                        <a
                          href={downloadUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-full border border-slate-200 px-3 py-1 text-xs font-medium text-slate-600 transition hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700 dark:text-slate-300 dark:hover:border-indigo-400 dark:hover:text-indigo-300"
                        >
                          Download
                        </a>
                        {canManage && (user?.id === attachment.uploadedBy.id || user?.role === 'admin') && (
                          <button
                            type="button"
                            onClick={() => handleAttachmentDelete(attachment.id)}
                            className="rounded-full border border-slate-200 px-3 py-1 text-xs font-medium text-slate-500 transition hover:border-rose-300 hover:text-rose-600 dark:border-slate-700 dark:text-slate-300 dark:hover:border-rose-400 dark:hover:text-rose-300"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </li>
                    );
                  })}
                </ul>
              </div>
            </SectionCard>

            {/* Parent Task Reference */}
            <SectionCard title="Parent Task">
              <Link
                to={`/tasks/${subtask.parentTaskId}`}
                className="flex items-center justify-between p-4 bg-slate-50 rounded-lg hover:bg-slate-100 transition-colors group dark:bg-slate-900/50 dark:hover:bg-slate-800"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-indigo-100 rounded-lg flex items-center justify-center group-hover:bg-indigo-200 transition-colors dark:bg-indigo-900/30 dark:group-hover:bg-indigo-900/50">
                    <svg className="w-5 h-5 text-indigo-600 dark:text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  </div>
                  <div>
                    <p className="font-medium text-slate-900 dark:text-slate-100">{subtask.parentTask?.title}</p>
                    {subtask.parentTask?.project && (
                      <p className="text-sm text-slate-500 dark:text-slate-400">{subtask.parentTask.project.name}</p>
                    )}
                  </div>
                </div>
                <svg className="w-5 h-5 text-slate-400 group-hover:text-indigo-600 transition-colors dark:text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </Link>
            </SectionCard>

            {/* Dependencies Section */}
            <SectionCard title="Dependencies">
              <DependencyManager
                subtask={subtask}
                availableSubtasks={availableSubtasks}
                onUpdate={() => fetchSubtask(true)}
                readOnly={!canManage}
              />
            </SectionCard>

            {/* Checklist Section */}
            <SubtaskChecklistCard
              subtaskId={subtask.id}
              canEdit={canManage}
              users={users}
              subtaskCreatorId={subtask.createdById}
              onItemsChange={() => fetchSubtask(true)}
            />
          </div>
        )}

        <aside className="col-span-12 md:col-span-4">
          <div className="relative">
            <div className={`${isMobile ? '' : 'sticky top-[128px]'} z-20 space-y-3 sm:space-y-4`}>
              {(!isMobile || mobileTab === 'comments') && (
                <section>
                  <CommentsPanel
                    taskId={subtask.id}
                    comments={timelineComments}
                    commentValue={comment}
                    onChangeComment={setComment}
                    onSubmit={handleAddComment}
                    isSubmitting={commentBusy}
                    currentUserId={user?.id}
                    onEditComment={handleEditComment}
                    onDeleteComment={handleDeleteComment}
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

    </div>
  );
};

export default SubtaskDetailPage;
