import api from './api';

export interface Subtask {
  id: string;
  parentTaskId: string;
  title: string;
  description?: string;
  status: 'pending' | 'in_progress' | 'completed' | 'blocked';
  priority?: string;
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
  };
  dueDate?: string;
  startDate?: string;
  completedAt?: string;
  estimatedHours?: number;
  actualHours?: number;
  orderIndex: number;
  parentTask?: {
    id: string;
    title: string;
    description?: string;
    status: string;
    dueDate?: string;
    creatorId: string;
    assigneeId?: string;
    assignee?: { id: string; name: string };
    creator?: { id: string; name: string };
  };
  blockedBy?: SubtaskDependency[];
  blocking?: SubtaskDependency[];
  comments?: SubtaskComment[];
  activities?: SubtaskActivity[];
  createdAt: string;
  updatedAt: string;
  accessLevel?: 'full' | 'view-only';
  _count?: {
    comments: number;
  };
}

export interface SubtaskDependency {
  id: string;
  subtaskId: string;
  dependsOnId: string;
  type: 'finish_to_start' | 'start_to_start';
  dependsOn?: {
    id: string;
    title: string;
    status: string;
    assignee?: { name: string };
  };
  subtask?: {
    id: string;
    title: string;
    assignee?: { name: string };
  };
  createdAt: string;
}

export interface SubtaskComment {
  id: string;
  subtaskId: string;
  userId: string;
  user: {
    id: string;
    name: string;
  };
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface SubtaskActivity {
  id: string;
  subtaskId: string;
  userId: string;
  user: {
    id: string;
    name: string;
  };
  action: string;
  details?: any;
  createdAt: string;
}

export interface CreateSubtaskData {
  title: string;
  description?: string;
  assigneeId?: string;
  startDate?: string;
  dueDate?: string;
  estimatedHours?: number;
  priority?: string;
}

export interface UpdateSubtaskData {
  title?: string;
  description?: string;
  assigneeId?: string;
  startDate?: string;
  dueDate?: string;
  status?: 'pending' | 'in_progress' | 'completed' | 'blocked';
  estimatedHours?: number;
  priority?: string;
}

export interface AddDependencyData {
  dependsOnId: string;
  type: 'finish_to_start' | 'start_to_start';
}

export const subtaskAPI = {
  // Create subtask
  create: (parentTaskId: string, data: CreateSubtaskData) =>
    api.post(`/subtasks/tasks/${parentTaskId}/subtasks`, data),
  
  // Get all subtasks for a parent task
  getByParent: (parentTaskId: string) =>
    api.get<Subtask[]>(`/subtasks/tasks/${parentTaskId}/subtasks`),
  
  // Get single subtask detail
  getById: (id: string) =>
    api.get<Subtask>(`/subtasks/${id}`),
  
  // Update subtask
  update: (id: string, data: UpdateSubtaskData) =>
    api.put<Subtask>(`/subtasks/${id}`, data),
  
  // Delete subtask
  delete: (id: string) =>
    api.delete(`/subtasks/${id}`),
  
  // Add dependency
  addDependency: (subtaskId: string, data: AddDependencyData) =>
    api.post<{ dependency: SubtaskDependency; warning?: string }>(
      `/subtasks/${subtaskId}/dependencies`,
      data
    ),
  
  // Remove dependency
  removeDependency: (subtaskId: string, dependencyId: string) =>
    api.delete(`/subtasks/${subtaskId}/dependencies/${dependencyId}`),
  
  // Add comment
  addComment: (subtaskId: string, content: string) =>
    api.post<SubtaskComment>(`/subtasks/${subtaskId}/comments`, { content }),
  
  // Get my subtasks
  getMy: (filters?: { status?: string; overdue?: boolean }) =>
    api.get<Subtask[]>('/subtasks/my-subtasks', { params: filters }),
  
  // Reorder subtasks
  reorder: (parentTaskId: string, subtaskOrders: Array<{ id: string; orderIndex: number }>) =>
    api.put(`/subtasks/tasks/${parentTaskId}/reorder`, { subtaskOrders })
};

export default subtaskAPI;

