import { useQuery, UseQueryResult } from 'react-query';
import api from '../services/api';

interface Task {
  id: string;
  title: string;
  description?: string;
  status: string;
  approvalStatus?: string;
  approvalType?: string;
  flag?: string;
  startDate?: string;
  dueDate?: string;
  updatedAt: string;
  assignee?: {
    id: string;
    name: string;
    email: string;
  };
  creator?: {
    id: string;
    name: string;
    email: string;
  };
  project?: {
    id: string;
    name: string;
  };
  latestComment?: {
    id: string;
    content: string;
    createdAt: string;
    user: {
      id: string;
      name: string;
      email: string;
    };
  } | null;
}

interface User {
  id: string;
  name: string;
  email: string;
}

interface TasksQueryParams {
  page?: number;
  pageSize?: number;
  projectId?: string | null;
  folderId?: string | null;
  status?: string[];
  assigneeId?: string | string[] | null;
  creatorId?: string | string[] | null;
  departmentId?: string | string[] | null;
  showOverdueOnly?: boolean;
  showParentRecurringOnly?: boolean;
  showChildTasksOnly?: boolean;
  showPendingRemindersOnly?: boolean;
  showNeedsAttentionOnly?: boolean;
  showCompletedThisMonthOnly?: boolean;
  dueDateFrom?: string | null;
  dueDateTo?: string | null;
  search?: string;
  meMode?: boolean;
  order?: 'default' | 'oldest';
}

interface TasksQueryResult {
  tasks: Task[];
  pagination?: {
    total: number;
    totalPages: number;
    currentPage: number;
    pageSize: number;
  };
}

interface UseTasksQueryOptions {
  enabled?: boolean;
  staleTime?: number;
  cacheTime?: number;
}

/**
 * Custom hook for fetching tasks with React Query caching
 * 
 * @param params Query parameters (filters, pagination, etc.)
 * @param options React Query options
 * @returns Query result with tasks, pagination, and loading states
 */
export const useTasksQuery = (
  params: TasksQueryParams = {},
  options: UseTasksQueryOptions = {}
): UseQueryResult<TasksQueryResult, Error> => {
  const {
    page = 1,
    pageSize = 50,
    projectId,
    folderId,
    status = [],
    assigneeId,
    creatorId,
    departmentId,
    showOverdueOnly = false,
    showParentRecurringOnly = false,
    showChildTasksOnly = false,
    showPendingRemindersOnly = false,
    showNeedsAttentionOnly = false,
    showCompletedThisMonthOnly = false,
    dueDateFrom,
    dueDateTo,
    search,
    meMode = false,
    order = 'default',
  } = params;

  const {
    enabled = true,
    staleTime = 30 * 1000, // 30 seconds - data is fresh for 30s
    cacheTime = 5 * 60 * 1000, // 5 minutes - keep in cache for 5min
  } = options;

  // Build query key - includes all parameters that affect the result
  const queryKey = [
    'tasks',
    {
      page,
      pageSize,
      projectId: projectId || null,
      folderId: folderId || null,
      status: status.length > 0 ? status : null,
      assigneeId: assigneeId || null,
      creatorId: creatorId || null,
      departmentId: departmentId || null,
      showOverdueOnly,
      showParentRecurringOnly,
      showChildTasksOnly,
      showPendingRemindersOnly,
      showNeedsAttentionOnly,
      showCompletedThisMonthOnly,
      dueDateFrom: dueDateFrom || null,
      dueDateTo: dueDateTo || null,
      search: search || null,
      meMode,
      order,
    },
  ];

  return useQuery<TasksQueryResult, Error>(
    queryKey,
    async () => {
      // Build query params
      const queryParams: any = {
        page,
        pageSize,
      };

      if (folderId) {
        queryParams.folderId = folderId;
      } else if (projectId && projectId !== 'all') {
        queryParams.projectId = projectId;
      }

      if (status.length > 0) {
        queryParams.status = status;
      }

      if (assigneeId) {
        queryParams.assigneeId = assigneeId;
      }

      if (creatorId) {
        queryParams.creatorId = creatorId;
      }

      if (departmentId) {
        queryParams.departmentId = departmentId;
      }

      if (showOverdueOnly) {
        queryParams.showOverdueOnly = 'true';
      }

      if (showParentRecurringOnly) {
        queryParams.showParentRecurringOnly = 'true';
      }

      if (showChildTasksOnly) {
        queryParams.showChildTasksOnly = 'true';
      }

      if (showPendingRemindersOnly) {
        queryParams.showPendingRemindersOnly = 'true';
      }

      if (showNeedsAttentionOnly) {
        queryParams.showNeedsAttentionOnly = 'true';
      }

      if (showCompletedThisMonthOnly) {
        queryParams.showCompletedThisMonthOnly = 'true';
      }

      if (dueDateFrom) {
        queryParams.dueDateFrom = dueDateFrom;
      }

      if (dueDateTo) {
        queryParams.dueDateTo = dueDateTo;
      }

      if (search && search.trim().length > 0) {
        queryParams.search = search.trim();
      }

      if (meMode) {
        queryParams.meMode = 'true';
      }
      queryParams.order = order;

      const response = await api.get('/tasks', { params: queryParams });

      // Handle paginated response
      const tasksData = response.data?.tasks || (Array.isArray(response.data) ? response.data : []);
      const pagination = response.data?.pagination;

      return {
        tasks: tasksData,
        pagination: pagination
          ? {
              total: pagination.total,
              totalPages: pagination.totalPages,
              currentPage: pagination.currentPage || page,
              pageSize: pagination.pageSize || pageSize,
            }
          : undefined,
      };
    },
    {
      enabled,
      staleTime,
      cacheTime,
      refetchOnWindowFocus: false, // Already set globally, but explicit here
      refetchOnMount: true, // Refetch when component mounts (but use cache if fresh)
      keepPreviousData: true, // Keep previous data while fetching new page
      retry: 1,
    }
  );
};

/**
 * Custom hook for fetching users (can be cached longer as users change less frequently)
 */
export const useUsersQuery = (
  options: UseTasksQueryOptions = {}
): UseQueryResult<User[], Error> => {
  const {
    enabled = true,
    staleTime = 5 * 60 * 1000, // 5 minutes - users change less frequently
    cacheTime = 10 * 60 * 1000, // 10 minutes - keep in cache longer
  } = options;

  return useQuery<User[], Error>(
    ['users'],
    async () => {
      const response = await api.get('/users');
      const usersData = Array.isArray(response.data)
        ? response.data
        : response.data?.users || response.data || [];
      return usersData;
    },
    {
      enabled,
      staleTime,
      cacheTime,
      refetchOnWindowFocus: false,
      retry: 1,
    }
  );
};




