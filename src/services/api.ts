import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { requestQueue } from '../utils/requestQueue';
import { perfTracker, shortApiLabel } from '../utils/perfTracker';

// Use hosted backend URL in production, local proxy in development
const API_BASE_URL = import.meta.env.VITE_API_URL || 
  (import.meta.env.MODE === 'development' 
    ? 'http://localhost:3001/api' 
    : 'https://api.approvax360.cloud/api');

const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Retry configuration
const MAX_RETRIES = 3;
const INITIAL_RETRY_DELAY = 1000; // 1 second

// Helper function to wait
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

type TimedConfig = InternalAxiosRequestConfig & {
  _retryCount?: number;
  _queryRetry?: number;
  _perfStartedAt?: number;
};

// Add token to requests if available + start latency timer
axiosInstance.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  (config as TimedConfig)._perfStartedAt = perfTracker.begin();
  return config;
});

// Handle 401 errors (unauthorized) and 429 errors (rate limit) with retry logic
axiosInstance.interceptors.response.use(
  (response) => {
    const cfg = response.config as TimedConfig;
    if (cfg._perfStartedAt != null) {
      perfTracker.end(
        cfg._perfStartedAt,
        shortApiLabel(cfg.method, cfg.url),
        true,
      );
    }
    return response;
  },
  async (error: AxiosError) => {
    const config = error.config as TimedConfig | undefined;
    const finishPerf = (ok: boolean) => {
      if (config?._perfStartedAt == null) return;
      perfTracker.end(
        config._perfStartedAt,
        shortApiLabel(config.method, config.url),
        ok,
      );
      config._perfStartedAt = undefined;
    };

    // Handle 401 Unauthorized - only redirect if not already on login page
    if (error.response?.status === 401) {
      finishPerf(false);
      const path = window.location.pathname;
      const isLoginPage =
        path === '/login' ||
        path === '/signup' ||
        path === '/signup/organization' ||
        path === '/contact';
      const reqUrl = error.config?.url || '';
      const isVerifyRequest = reqUrl.includes('/auth/verify');
      // Wrong current password (etc.) should not wipe an otherwise valid session
      const isAuthAttempt =
        reqUrl.includes('/auth/login') ||
        reqUrl.includes('/auth/signup') ||
        reqUrl.includes('/auth/change-password');

      if (!isLoginPage && !isVerifyRequest && !isAuthAttempt) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');

        setTimeout(() => {
          window.location.href = '/login';
        }, 100);
      }

      return Promise.reject(error);
    }
    
    // A stopped or queued database read comes back as 503. Retry GET once so the
    // page recovers after the long query has been killed, instead of sitting on
    // the original hung request.
    const guardCode = (error.response?.data as { code?: string } | undefined)?.code;
    if (
      error.response?.status === 503 &&
      (guardCode === 'QUERY_TIMEOUT' || guardCode === 'QUERY_BUSY') &&
      config &&
      (config.method || 'get').toLowerCase() === 'get'
    ) {
      const queryRetry = config._queryRetry || 0;
      if (queryRetry < 1) {
        config._queryRetry = queryRetry + 1;
        if (config._perfStartedAt != null) {
          perfTracker.cancel();
          config._perfStartedAt = undefined;
        }
        const retryAfterHeader = error.response.headers['retry-after'];
        const retryAfterBody = (error.response.data as { retryAfter?: number } | undefined)?.retryAfter;
        const retryAfterSec = Number(retryAfterHeader || retryAfterBody || 1);
        const delayMs = Math.min(Math.max(retryAfterSec, 1), 3) * 1000;
        await wait(delayMs);
        return axiosInstance.request(config);
      }
    }

    // Handle 429 Rate Limit with exponential backoff
    if (error.response?.status === 429 && config) {
      const retryCount = config._retryCount || 0;
      
      // Get retry-after from header or response body
      const retryAfterHeader = error.response.headers['retry-after'];
      const retryAfterBody = error.response.data?.retryAfter;
      const retryAfter = retryAfterHeader || retryAfterBody || 5; // Default 5 seconds
      
      if (retryCount < MAX_RETRIES) {
        config._retryCount = retryCount + 1;
        if (config._perfStartedAt != null) {
          perfTracker.cancel();
          config._perfStartedAt = undefined;
        }

        // Use server-provided retry-after or exponential backoff
        const delay = retryAfterHeader ? parseInt(retryAfterHeader) * 1000 : 
                     retryAfterBody ? retryAfterBody * 1000 :
                     INITIAL_RETRY_DELAY * Math.pow(2, retryCount);
        
        console.log(`[API] Rate limited (${error.response.data?.code || 'RATE_LIMIT'}). Retrying in ${delay}ms (attempt ${retryCount + 1}/${MAX_RETRIES})`);
        
        await wait(delay);
        
        return axiosInstance.request(config);
      } else {
        finishPerf(false);
        console.error('[API] Max retries reached for rate limit');
        // Create a more user-friendly error with server message
        const serverMessage = error.response.data?.error || 'Server is busy. Please wait a moment and try again.';
        const friendlyError = new Error(serverMessage) as AxiosError;
        friendlyError.response = error.response;
        return Promise.reject(friendlyError);
      }
    }

    finishPerf(false);
    return Promise.reject(error);
  }
);

// Wrap axios instance with request queue to prevent too many concurrent requests
const api = {
  get: <T = any>(url: string, config?: any) =>
    requestQueue.add(() => axiosInstance.get<T>(url, config)),
  
  post: <T = any>(url: string, data?: any, config?: any) =>
    requestQueue.add(() => axiosInstance.post<T>(url, data, config)),
  
  put: <T = any>(url: string, data?: any, config?: any) =>
    requestQueue.add(() => axiosInstance.put<T>(url, data, config)),
  
  patch: <T = any>(url: string, data?: any, config?: any) =>
    requestQueue.add(() => axiosInstance.patch<T>(url, data, config)),
  
  delete: <T = any>(url: string, config?: any) =>
    requestQueue.add(() => axiosInstance.delete<T>(url, config)),
  
  request: <T = any>(config: any) =>
    requestQueue.add(() => axiosInstance.request<T>(config)),
  
  // Export tasks to Excel
  exportTasks: async (params?: Record<string, unknown>): Promise<Blob> => {
    const response = await axiosInstance.get('/tasks/export', {
      params,
      responseType: 'blob',
    });
    return response.data;
  },
  
  // Import tasks from Excel
  importTasks: async (file: File): Promise<any> => {
    const formData = new FormData();
    formData.append('file', file);
    
    const response = await axiosInstance.post('/tasks/import', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },
  
  // Download task import template
  downloadTaskTemplate: async (): Promise<Blob> => {
    const response = await axiosInstance.get('/tasks/import/template', {
      responseType: 'blob',
    });
    return response.data;
  },

  // Executive Dashboard APIs
  executive: {
    getSnapshot: () => api.get('/executive/snapshot'),
    getSlaSummary: () => api.get('/executive/sla-summary'),
    getOrgHealthSummary: () => api.get('/executive/org-health-summary'),
    getExecutionFlow: (params?: { scope?: string; departmentId?: string; period?: number }) =>
      api.get('/executive/execution-flow', { params }),
    getDecisionVelocity: (params?: { scope?: string; departmentId?: string; period?: number }) =>
      api.get('/executive/decision-velocity', { params }),
    getCongestion: () => api.get('/executive/congestion'),
    getOpenBeyondSla: () => api.get('/executive/open-beyond-sla'),
    getOverdue: () => api.get('/executive/overdue'),
    getPendingApprovals: () => api.get('/executive/pending-approvals'),
    getPendingDocs: () => api.get('/executive/pending-docs'),
    getPendingWithWhom: () => api.get('/executive/pending-with-whom'),
    getDepartmentHealth: () => api.get('/executive/department-health'),
    getDepartmentPendingApprovals: (departmentId: string) => api.get(`/executive/department/${departmentId}/pending-approvals`),
    getDepartmentOpenBeyondSla: (departmentId: string) => api.get(`/executive/department/${departmentId}/open-beyond-sla`),
    getDepartmentOverdue: (departmentId: string) => api.get(`/executive/department/${departmentId}/overdue`),
    getResubmissionTasks: () => api.get('/executive/resubmission'),
    getUnacknowledgedReminders: () => api.get('/executive/unacknowledged-reminders'),
    getTasksNotTouched: () => api.get('/executive/tasks-not-touched'),
  },

  // User Dashboard APIs (user-specific performance tracking)
  userDashboard: {
    getSlaSummary: () => api.get('/user-dashboard/sla-summary'),
    getOpenBeyondSla: () => api.get('/user-dashboard/open-beyond-sla'),
    getOverdue: () => api.get('/user-dashboard/overdue'),
    getPendingApprovals: () => api.get('/user-dashboard/pending-approvals'),
    getPendingDocs: () => api.get('/user-dashboard/pending-docs'),
    getResubmissionTasks: () => api.get('/user-dashboard/resubmission'),
    getUnacknowledgedReminders: () => api.get('/user-dashboard/unacknowledged-reminders'),
    getTasksNotTouched: () => api.get('/user-dashboard/tasks-not-touched'),
  },

  momentum: {
    getSummary: () => api.get('/momentum/me'),
    getActivity: (params: {
      from?: string;
      to?: string;
      scope?: 'me' | 'org' | 'user';
      userId?: string;
    }) =>
      api.get('/momentum/activity', { params }),
    getConfig: () => api.get('/momentum/config'),
    updateConfig: (data: Record<string, unknown>) => api.put('/momentum/config', data),
    resetConfig: (note?: string) => api.post('/momentum/config/reset', note ? { note } : {}),
    getConfigHistory: (limit = 20) => api.get(`/momentum/config/history?limit=${limit}`),
    reconcileAwards: () => api.post('/momentum/awards/reconcile'),
  },

  myRhythm: {
    getDashboard: () => api.get('/my-rhythm/dashboard'),
  },

  // InfoDesk APIs
  infodesk: {
    create: (data: any) => api.post('/infodesk', data),
    update: (id: string, data: any) => api.put(`/infodesk/${id}`, data),
    publish: (id: string) => api.post(`/infodesk/${id}/publish`),
    getInbox: (tab?: string) => api.get(`/infodesk/inbox${tab ? `?tab=${tab}` : ''}`),
    getMyDrafts: () => api.get('/infodesk/my-drafts'),
    getItem: (id: string) => api.get(`/infodesk/${id}`),
    acknowledge: (id: string, comment?: string) => api.post(`/infodesk/${id}/acknowledge`, { comment }),
    getTracking: (id: string) => api.get(`/infodesk/${id}/tracking`),
    remindPending: (id: string) => api.post(`/infodesk/${id}/remind`),
  },

  notes: {
    list: () => api.get('/notes'),
    get: (id: string) => api.get(`/notes/${id}`),
    create: (title?: string) => api.post('/notes', { title: title ?? '' }),
    update: (id: string, data: { title?: string; items?: unknown[] }) => api.patch(`/notes/${id}`, data),
    delete: (id: string) => api.delete(`/notes/${id}`),
    updateItem: (noteId: string, itemId: string, data: Record<string, unknown>) =>
      api.patch(`/notes/${noteId}/items/${itemId}`, data),
    listShares: (id: string) => api.get(`/notes/${id}/shares`),
    share: (id: string, data: { userIds: string[]; role: 'viewer' | 'editor' }) =>
      api.post(`/notes/${id}/shares`, data),
    revokeShare: (id: string, userId: string) => api.delete(`/notes/${id}/shares/${userId}`),
  },

  // ERNE APIs
  erne: {
    // Original single-shot endpoints
    parse: (input: string, selectedProjectId?: string | null, selectedFolderId?: string | null) =>
      api.post('/erne/parse', { input, selectedProjectId, selectedFolderId }),
    create: (slots: any) => api.post('/erne/create', { slots }),
    
    // Conversational endpoints (session-based)
    processConversational: (
      userInput: string,
      sessionId: string | null,
      projectId?: string | null,
      folderId?: string | null
    ) => api.post('/erne/process-conversational', { userInput, sessionId, projectId, folderId }),
    
    confirmConversational: (sessionId: string, checklistItems: Array<{ title: string; assigneeId?: string }>) =>
      api.post('/erne/confirm-conversational', { sessionId, checklistItems }),

    tts: (text: string) =>
      api.post('/erne/tts', { text }, { responseType: 'arraybuffer' }),
  },

  // Tasks APIs
  tasks: {
    duplicate: (
      taskId: string,
      options?: {
        projectId?: string;
        folderId?: string;
        includeSubtasks?: boolean;
        resetDates?: boolean;
        resetStatus?: boolean;
      }
    ) => api.post(`/tasks/${taskId}/duplicate`, options || {}),
  },
};

export default api;