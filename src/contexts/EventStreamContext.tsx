import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
  ReactNode,
} from 'react';
import { useQueryClient } from 'react-query';
import { useAuth } from './AuthContext';
import api from '../services/api';
import { useNotificationStore } from '../stores/notificationStore';

export interface SseEventEnvelope {
  eventId: string;
  type: string;
  entity: string;
  entityId?: string;
  orgId?: string;
  actorId?: string;
  timestamp: string;
  meta?: Record<string, unknown>;
}

type EventListener = (event: SseEventEnvelope) => void;

interface EventStreamContextValue {
  isConnected: boolean;
  lastEvent: SseEventEnvelope | null;
  subscribe: (listener: EventListener) => () => void;
}

const EventStreamContext = createContext<EventStreamContextValue>({
  isConnected: false,
  lastEvent: null,
  subscribe: () => () => undefined,
});

export const useEventStream = () => useContext(EventStreamContext);

const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.MODE === 'development'
    ? 'http://localhost:3001/api'
    : 'https://api.approvax360.cloud/api');

const EVENT_TYPES = [
  'task.created',
  'task.updated',
  'task.deleted',
  'task.commented',
  'approval.created',
  'approval.updated',
  'notification.created',
  'notification.read',
  'badge.updated',
  'broadcast.published',
  'meeting.updated',
  'cheque.updated',
  'reminder.updated',
  'infodesk.updated',
  'note.updated',
  'personal_task.updated',
  'dashboard.refresh',
] as const;

export const EventStreamProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  const { isAuthenticated, user } = useAuth();
  const queryClient = useQueryClient();
  const [isConnected, setIsConnected] = useState(false);
  const [lastEvent, setLastEvent] = useState<SseEventEnvelope | null>(null);

  const listenersRef = useRef<Set<EventListener>>(new Set());
  const dashboardTimerRef = useRef<number | null>(null);
  const taskTimerRef = useRef<number | null>(null);
  const unreadTimerRef = useRef<number | null>(null);
  const backgroundQueueRef = useRef<Map<string, SseEventEnvelope>>(new Map());
  const backgroundTimerRef = useRef<number | null>(null);

  const subscribe = useCallback((listener: EventListener) => {
    listenersRef.current.add(listener);
    return () => {
      listenersRef.current.delete(listener);
    };
  }, []);

  const handleEvent = useCallback(
    (evt: SseEventEnvelope) => {
      setLastEvent(evt);

      // Targeted React Query cache invalidation (Event -> Targeted Refetch)
      if (evt.type.startsWith('task.')) {
        if (evt.entityId) {
          queryClient.invalidateQueries(['task', evt.entityId]);
          queryClient.invalidateQueries(['task-workspace', evt.entityId]);
        }
        if (taskTimerRef.current) window.clearTimeout(taskTimerRef.current);
        taskTimerRef.current = window.setTimeout(() => {
          queryClient.invalidateQueries('tasks');
          queryClient.invalidateQueries(['tasks']);
          queryClient.invalidateQueries(['task-summary']);
          queryClient.invalidateQueries(['workspace-focus']);
        }, 250);
      } else if (evt.type.startsWith('approval.')) {
        queryClient.invalidateQueries(['approvals']);
        queryClient.invalidateQueries(['approval-attention']);
      } else if (evt.type === 'badge.updated') {
        queryClient.invalidateQueries(['badge-counts']);
        queryClient.invalidateQueries(['approvals', 'count']);
      } else if (evt.type === 'broadcast.published') {
        queryClient.invalidateQueries(['broadcasts']);
      } else if (evt.type === 'meeting.updated') {
        queryClient.invalidateQueries(['meetings']);
        queryClient.invalidateQueries(['documents']);
        if (evt.entityId) {
          queryClient.invalidateQueries(['meeting', evt.entityId]);
        }
      } else if (evt.type === 'cheque.updated') {
        queryClient.invalidateQueries(['cheques']);
        if (evt.entityId) {
          queryClient.invalidateQueries(['cheque', evt.entityId]);
        }
      } else if (evt.type === 'infodesk.updated') {
        queryClient.invalidateQueries(['infodesk']);
      } else if (evt.type === 'reminder.updated') {
        queryClient.invalidateQueries(['reminders']);
      } else if (evt.type === 'note.updated') {
        queryClient.invalidateQueries(['notes']);
      } else if (evt.type === 'personal_task.updated') {
        queryClient.invalidateQueries(['personal-tasks']);
      } else if (evt.type === 'notification.created' || evt.type === 'notification.read') {
        queryClient.invalidateQueries(['notifications']);
        if (!unreadTimerRef.current) {
          unreadTimerRef.current = window.setTimeout(() => {
            unreadTimerRef.current = null;
            void useNotificationStore.getState().fetchUnreadCount();
          }, 1_000);
        }
      } else if (evt.type === 'dashboard.refresh') {
        // Debounce dashboard invalidation to 10s so bursts don't hammer analytics endpoints
        if (!dashboardTimerRef.current) {
          dashboardTimerRef.current = window.setTimeout(() => {
            dashboardTimerRef.current = null;
            queryClient.invalidateQueries(['dashboard']);
            queryClient.invalidateQueries(['user-dashboard']);
            queryClient.invalidateQueries(['executive-dashboard']);
          }, 10_000);
        }
      }

      // Notify imperative subscribers (e.g. useBadgeCounts, BroadcastBanner, UserDashboard)
      listenersRef.current.forEach((fn) => {
        try {
          fn(evt);
        } catch (err) {
          console.error('[SSE] Listener error:', err);
        }
      });
    },
    [queryClient],
  );

  // Org-wide "someone else changed something" events: each client waits a random
  // 2–8s and applies them as one batch, so the whole org doesn't refetch at once.
  const dispatchEvent = useCallback(
    (evt: SseEventEnvelope) => {
      if (!evt.meta?.background) {
        handleEvent(evt);
        return;
      }
      backgroundQueueRef.current.set(`${evt.type}:${evt.entityId ?? ''}`, evt);
      if (backgroundTimerRef.current) return;
      const delay = 2_000 + Math.floor(Math.random() * 6_000);
      backgroundTimerRef.current = window.setTimeout(() => {
        backgroundTimerRef.current = null;
        const batch = [...backgroundQueueRef.current.values()];
        backgroundQueueRef.current.clear();
        batch.forEach(handleEvent);
      }, delay);
    },
    [handleEvent],
  );

  useEffect(() => {
    if (!isAuthenticated || !user?.id) {
      setIsConnected(false);
      return;
    }

    let cancelled = false;
    let source: EventSource | null = null;
    let reconnectTimer: number | null = null;
    let attempt = 0;

    const closeSource = () => {
      if (source) {
        source.close();
        source = null;
      }
    };

    const scheduleReconnect = () => {
      if (cancelled) return;
      setIsConnected(false);
      closeSource();
      const delay = Math.min(30_000, 1_000 * Math.pow(2, attempt));
      attempt = Math.min(attempt + 1, 5);
      reconnectTimer = window.setTimeout(connect, delay);
    };

    const connect = async () => {
      if (cancelled) return;
      try {
        const { data } = await api.post<{ ticket: string }>('/events/ticket');
        if (cancelled || !data?.ticket) return;

        const streamUrl = `${API_BASE_URL}/events/stream?ticket=${encodeURIComponent(
          data.ticket,
        )}`;
        source = new EventSource(streamUrl, { withCredentials: true });

        source.addEventListener('connected', () => {
          attempt = 0;
          setIsConnected(true);
        });

        source.onopen = () => {
          attempt = 0;
          setIsConnected(true);
        };

        for (const eventName of EVENT_TYPES) {
          source.addEventListener(eventName, (raw) => {
            const msg = raw as MessageEvent<string>;
            if (!msg.data) return;
            try {
              const parsed = JSON.parse(msg.data) as SseEventEnvelope;
              dispatchEvent(parsed);
            } catch {
              // ignore malformed event payload
            }
          });
        }

        source.onerror = () => {
          // Browser native EventSource auto-retries the same single-use ticket URL,
          // which will 401; close and fetch a fresh ticket with backoff.
          scheduleReconnect();
        };
      } catch {
        scheduleReconnect();
      }
    };

    connect();

    return () => {
      cancelled = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (dashboardTimerRef.current) window.clearTimeout(dashboardTimerRef.current);
      if (taskTimerRef.current) window.clearTimeout(taskTimerRef.current);
      if (unreadTimerRef.current) window.clearTimeout(unreadTimerRef.current);
      unreadTimerRef.current = null;
      if (backgroundTimerRef.current) window.clearTimeout(backgroundTimerRef.current);
      backgroundTimerRef.current = null;
      backgroundQueueRef.current.clear();
      closeSource();
      setIsConnected(false);
    };
  }, [isAuthenticated, user?.id, dispatchEvent]);

  return (
    <EventStreamContext.Provider value={{ isConnected, lastEvent, subscribe }}>
      {children}
    </EventStreamContext.Provider>
  );
};
