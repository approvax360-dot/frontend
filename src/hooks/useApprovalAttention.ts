import { useQuery, useInfiniteQuery, UseQueryResult } from 'react-query';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useEventStream } from '../contexts/EventStreamContext';

export interface ApprovalAttentionItem {
  id: string;
  type: 'task' | 'document' | 'due_date_change';
  status: string;
  title: string;
  requesterName: string;
  submittedAt: string;
  approvalStep: string | null;
  canActNow: boolean;
  levelOrder: number | null;
  actionAt: string | null;
  dueDate: string | null;
  targetUrl: string;
  targetId: string;
  requestId?: string;
  entityStatus?: string | null;
  currentDueDate?: string | null;
  newDueDate?: string | null;
  reason?: string | null;
}

export interface ApprovalAttentionPage {
  items: ApprovalAttentionItem[];
  total: number;
  nextCursor: string | null;
  needsAttention: number;
}

export interface ApprovalHistoryPage {
  items: ApprovalAttentionItem[];
  total: number;
  nextCursor: string | null;
}

const STALE_MS = 30_000;
const PAGE_SIZE = 20;

export function useApprovalCount(): UseQueryResult<{ count: number }, Error> {
  const { user, isAuthenticated } = useAuth();
  const { isConnected: sseConnected } = useEventStream();

  return useQuery(
    ['approvals', 'count', user?.id],
    async () => {
      const res = await api.get('/approvals/count');
      return res.data as { count: number };
    },
    {
      enabled: isAuthenticated && !!user?.id,
      staleTime: STALE_MS,
      // Driven live by SSE; slow 5m safety fallback only if SSE is disconnected
      refetchInterval: sseConnected ? false : 300_000,
    },
  );
}

export function useApprovalPending(types?: string) {
  const { user, isAuthenticated } = useAuth();

  return useInfiniteQuery(
    ['approvals', 'pending', user?.id, types],
    async ({ pageParam }) => {
      const res = await api.get('/approvals/pending', {
        params: {
          limit: PAGE_SIZE,
          cursor: pageParam ?? undefined,
          types,
        },
      });
      return res.data as ApprovalAttentionPage;
    },
    {
      enabled: isAuthenticated && !!user?.id,
      staleTime: STALE_MS,
      getNextPageParam: (last) => last.nextCursor ?? undefined,
    },
  );
}

export function useApprovalHistory(status: string, enabled: boolean) {
  const { user, isAuthenticated } = useAuth();

  return useInfiniteQuery(
    ['approvals', 'history', user?.id, status],
    async ({ pageParam }) => {
      const res = await api.get('/approvals/history', {
        params: {
          limit: PAGE_SIZE,
          cursor: pageParam ?? undefined,
          status: status === 'all' ? undefined : status,
        },
      });
      return res.data as ApprovalHistoryPage;
    },
    {
      enabled: enabled && isAuthenticated && !!user?.id,
      staleTime: 60_000,
      getNextPageParam: (last) => last.nextCursor ?? undefined,
    },
  );
}

export { PAGE_SIZE as APPROVAL_PAGE_SIZE };
