import api from './api';

export interface SubtaskReviewHistory {
  action: string;
  userId: string;
  userName: string;
  comments?: string;
  revisionNumber?: number;
  timestamp: string;
}

export interface SubtaskWithReview {
  id: string;
  title: string;
  description?: string;
  status: string;
  reviewStatus: string;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewComments?: string;
  revisionCount: number;
  submittedForReviewAt?: string;
  reviewHistory: SubtaskReviewHistory[];
  assignee?: {
    id: string;
    name: string;
    email: string;
  };
  reviewedByUser?: {
    id: string;
    name: string;
    email: string;
  };
  parentTask?: {
    id: string;
    title: string;
  };
}

/**
 * Submit a completed subtask for review
 */
export const submitSubtaskForReview = async (subtaskId: string) => {
  const response = await api.post(`/subtasks/${subtaskId}/submit-for-review`);
  return response.data;
};

/**
 * Approve a subtask (task owner only)
 */
export const approveSubtask = async (subtaskId: string, comments?: string) => {
  const response = await api.post(`/subtasks/${subtaskId}/approve`, { comments });
  return response.data;
};

/**
 * Request changes on a subtask (task owner only)
 */
export const requestSubtaskChanges = async (subtaskId: string, comments: string) => {
  if (!comments || comments.trim() === '') {
    throw new Error('Comments are required when requesting changes');
  }
  const response = await api.post(`/subtasks/${subtaskId}/request-changes`, { comments });
  return response.data;
};

/**
 * Get all subtasks pending review for current user's tasks
 */
export const getPendingReviewSubtasks = async (): Promise<SubtaskWithReview[]> => {
  const response = await api.get('/subtasks/pending-review');
  return response.data;
};

/**
 * Get review status badge info
 */
export const getReviewStatusBadge = (reviewStatus: string) => {
  const badges = {
    not_submitted: {
      label: 'Not Submitted',
      color: 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300',
      icon: '○',
    },
    pending_review: {
      label: 'Pending Review',
      color: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400',
      icon: '⏳',
    },
    approved: {
      label: 'Approved',
      color: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
      icon: '✓',
    },
    revision_needed: {
      label: 'Revision Needed',
      color: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
      icon: '⚠',
    },
  };

  return badges[reviewStatus as keyof typeof badges] || badges.not_submitted;
};
