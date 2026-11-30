import api from './api';

// ============================================
// TYPE DEFINITIONS
// ============================================

export interface Subtask {
  id: string;
  parentTaskId: string;
  title: string;
  description?: string;
  status: 'pending' | 'in_progress' | 'completed' | 'blocked';
  priority: 'low' | 'medium' | 'high';
  assigneeId?: string;
  assignee?: {
    id: string;
    name: string;
    email: string;
  };
  createdById: string;
  createdBy?: {
    id: string;
    name: string;
    email: string;
  };
  dueDate?: string;
  startDate?: string;
  baselineStartDate?: string;
  baselineDueDate?: string;
  forecastStartDate?: string;
  forecastDueDate?: string;
  scheduleMode?: 'auto' | 'manual';
  completedAt?: string;
  estimatedHours?: number;
  actualHours?: number;
  orderIndex: number;
  createdAt: string;
  updatedAt: string;
  dependencies?: SubtaskDependency[];
  dependents?: SubtaskDependency[];
  blockedBy?: SubtaskDependency[];
  blocks?: SubtaskDependency[];
  comments?: SubtaskComment[];
  activities?: SubtaskActivity[];
  parentTask?: {
    id: string;
    title: string;
    dueDate?: string;
    assigneeId?: string;
    creatorId?: string;
    approvalType?: string;
    amount?: number;
    assignee?: { id: string; name: string };
    creator?: { id: string; name: string };
    department?: { id: string; name: string };
    project?: {
      id: string;
      name: string;
    };
    folder?: {
      id: string;
      name: string;
    };
  };
  accessLevel?: 'full' | 'view-only' | 'none';
  _count?: {
    comments: number;
  };
  // Review fields (populated via raw MongoDB workaround)
  reviewStatus?: 'not_submitted' | 'pending_review' | 'approved' | 'revision_needed';
  reviewedBy?: string;
  reviewedByUser?: {
    id: string;
    name: string;
    email: string;
  };
  reviewedAt?: string;
  reviewComments?: string;
  revisionCount?: number;
  submittedForReviewAt?: string;
  reviewHistory?: Array<{
    action: string;
    userId: string;
    userName: string;
    comments?: string;
    timestamp: string;
  }>;
}

export interface SubtaskDependency {
  id: string;
  subtaskId: string;
  dependsOnId: string;
  type: 'finish_to_start' | 'start_to_start';
  createdById: string;
  createdAt: string;
  dependsOn?: Subtask & {
    startDate?: string;
    dueDate?: string;
    baselineStartDate?: string;
    baselineDueDate?: string;
    forecastStartDate?: string;
    forecastDueDate?: string;
    completedAt?: string;
    estimatedHours?: number;
    activities?: Array<{
      id?: string;
      action?: string;
      createdAt?: string;
      details?: any;
    }>;
  };
  subtask?: Subtask;
}

export interface SubtaskComment {
  id: string;
  subtaskId: string;
  userId: string;
  user?: {
    id: string;
    name: string;
    email: string;
  };
  content: string;
  parentCommentId?: string;
  mentions?: string[];
  createdAt: string;
  updatedAt: string;
  replies?: SubtaskComment[];
}

export interface SubtaskActivity {
  id: string;
  subtaskId: string;
  userId: string;
  user?: {
    id: string;
    name: string;
    email: string;
  };
  action: string;
  details?: any;
  createdAt: string;
}

export interface CreateSubtaskData {
  title: string;
  description?: string;
  assigneeId?: string;
  priority: 'low' | 'medium' | 'high';
  startDate?: string;
  dueDate?: string;
  estimatedHours?: number;
  // Optional dependency-first scheduling fields
  dependsOnId?: string;
  dependencyType?: 'finish_to_start' | 'start_to_start';
  requiredDays?: number;
}

export interface UpdateSubtaskData {
  title?: string;
  description?: string;
  status?: 'pending' | 'in_progress' | 'completed' | 'blocked';
  priority?: 'low' | 'medium' | 'high';
  assigneeId?: string;
  startDate?: string;
  dueDate?: string;
  estimatedHours?: number;
  actualHours?: number;
}

export interface AddDependencyData {
  dependsOnId: string;
  type: 'finish_to_start' | 'start_to_start';
}

// ============================================
// API METHODS
// ============================================

const subtaskAPI = {
  /**
   * Create a new subtask
   */
  create: async (parentTaskId: string, data: CreateSubtaskData) => {
    return api.post(`/subtasks/tasks/${parentTaskId}/subtasks`, data);
  },

  /**
   * Get all subtasks for a parent task
   */
  getByParent: async (parentTaskId: string) => {
    return api.get(`/subtasks/tasks/${parentTaskId}/subtasks`);
  },

  /**
   * Get a single subtask by ID
   */
  getById: async (subtaskId: string) => {
    return api.get(`/subtasks/${subtaskId}`);
  },

  /**
   * Update a subtask
   */
  update: async (subtaskId: string, data: UpdateSubtaskData) => {
    return api.put(`/subtasks/${subtaskId}`, data);
  },

  /**
   * Delete a subtask
   */
  delete: async (subtaskId: string) => {
    return api.delete(`/subtasks/${subtaskId}`);
  },

  /**
   * Add a dependency to a subtask
   */
  addDependency: async (subtaskId: string, data: AddDependencyData) => {
    return api.post(`/subtasks/${subtaskId}/dependencies`, data);
  },

  /**
   * Remove a dependency from a subtask
   */
  removeDependency: async (subtaskId: string, dependencyId: string) => {
    return api.delete(`/subtasks/${subtaskId}/dependencies/${dependencyId}`);
  },

  /**
   * Add a comment to a subtask
   */
  addComment: async (subtaskId: string, content: string, mentions?: string[]) => {
    return api.post(`/subtasks/${subtaskId}/comments`, { content, mentions });
  },

  /**
   * Edit own comment on a subtask
   */
  updateComment: async (subtaskId: string, commentId: string, content: string) => {
    return api.put(`/subtasks/${subtaskId}/comments/${commentId}`, { content });
  },

  /**
   * Delete own comment on a subtask
   */
  deleteComment: async (subtaskId: string, commentId: string) => {
    return api.delete(`/subtasks/${subtaskId}/comments/${commentId}`);
  },

  /**
   * Get subtasks assigned to current user
   */
  getMy: async (filters?: { status?: string; overdue?: boolean; blocked?: boolean }) => {
    const params = new URLSearchParams();
    if (filters?.status) params.append('status', filters.status);
    if (filters?.overdue) params.append('overdue', 'true');
    if (filters?.blocked) params.append('blocked', 'true');
    
    const queryString = params.toString();
    return api.get(`/subtasks/my-subtasks${queryString ? `?${queryString}` : ''}`);
  },

  /**
   * Reorder subtasks
   */
  reorder: async (parentTaskId: string, subtaskIds: string[]) => {
    return api.put(`/subtasks/tasks/${parentTaskId}/reorder`, { subtaskIds });
  },

  /**
   * Get checklist items for a subtask
   */
  getChecklistItems: async (subtaskId: string) => {
    return api.get(`/subtasks/${subtaskId}/checklist`);
  },

  /**
   * Add a checklist item to a subtask
   */
  addChecklistItem: async (subtaskId: string, data: { title: string; description?: string; assigneeId?: string }) => {
    return api.post(`/subtasks/${subtaskId}/checklist`, data);
  },

  /**
   * Update a checklist item
   */
  updateChecklistItem: async (subtaskId: string, itemId: string, data: { title?: string; description?: string; completed?: boolean; assigneeId?: string }) => {
    return api.patch(`/subtasks/${subtaskId}/checklist/${itemId}`, data);
  },

  /**
   * Delete a checklist item
   */
  deleteChecklistItem: async (subtaskId: string, itemId: string) => {
    return api.delete(`/subtasks/${subtaskId}/checklist/${itemId}`);
  },

  /**
   * Reorder checklist items
   */
  reorderChecklistItems: async (subtaskId: string, itemIds: string[]) => {
    return api.put(`/subtasks/${subtaskId}/checklist/reorder`, { itemIds });
  },

  /**
   * Bulk update checklist items
   */
  bulkUpdateChecklistItems: async (subtaskId: string, data: { itemIds: string[]; description?: string | null; completed: boolean }) => {
    return api.patch(`/subtasks/${subtaskId}/checklist/bulk`, data);
  },

  /**
   * Get attachments for a subtask
   */
  getAttachments: async (subtaskId: string) => {
    return api.get(`/subtasks/${subtaskId}/attachments`);
  },

  /**
   * Upload an attachment to a subtask
   */
  uploadAttachment: async (subtaskId: string, file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post(`/subtasks/${subtaskId}/attachments`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  /**
   * Delete an attachment from a subtask
   */
  deleteAttachment: async (subtaskId: string, attachmentId: string) => {
    return api.delete(`/subtasks/${subtaskId}/attachments/${attachmentId}`);
  },

  /**
   * Re-baseline a subtask. Records the previous baseline in audit history and
   * recomputes the forecast cascade. If startDate/dueDate are omitted, the
   * current forecast is promoted to baseline.
   */
  rebaseline: async (
    subtaskId: string,
    data: { startDate?: string; dueDate?: string; reason?: string } = {}
  ) => {
    return api.post(`/subtasks/${subtaskId}/rebaseline`, data);
  },

  /**
   * Switch a subtask between auto-forecast and manual-schedule modes.
   * In manual mode the dependency relations are preserved but the subtask's
   * forecast does not auto-shift.
   */
  setScheduleMode: async (subtaskId: string, mode: 'auto' | 'manual') => {
    return api.post(`/subtasks/${subtaskId}/schedule-mode`, { mode });
  }
};

export default subtaskAPI;
