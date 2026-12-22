import type { QueryClient } from 'react-query';
import { persistQueryClient } from 'react-query/persistQueryClient-experimental';
import { createWebStoragePersistor } from 'react-query/createWebStoragePersistor-experimental';

/**
 * First paint from the last session (like the mobile app's Hive mirror): the
 * workspace lists render instantly from browser storage, then refetch in the background.
 */
const STORAGE_KEY = 'apx-query-cache';
const MAX_AGE_MS = 24 * 60 * 60 * 1000;
const PERSISTED_ROOTS = new Set(['tasks', 'task-summary', 'workspace-focus', 'users', 'approvals']);

function currentUserId(): string {
  try {
    return JSON.parse(localStorage.getItem('user') || 'null')?.id || '';
  } catch {
    return '';
  }
}

/** localStorage that never throws — a full quota just drops the saved copy. */
const safeStorage: Storage = {
  get length() {
    return window.localStorage.length;
  },
  clear: () => window.localStorage.clear(),
  key: (i) => window.localStorage.key(i),
  getItem: (k) => window.localStorage.getItem(k),
  removeItem: (k) => window.localStorage.removeItem(k),
  setItem: (k, v) => {
    try {
      window.localStorage.setItem(k, v);
    } catch {
      window.localStorage.removeItem(k);
    }
  },
};

export function enableQueryPersistence(queryClient: QueryClient): void {
  if (typeof window === 'undefined') return;
  const userId = currentUserId();
  if (!userId) return;
  void persistQueryClient({
    queryClient,
    persistor: createWebStoragePersistor({ storage: safeStorage, key: STORAGE_KEY, throttleTime: 2000 }),
    maxAge: MAX_AGE_MS,
    // A different signed-in user discards the saved copy.
    buster: userId,
    dehydrateOptions: {
      shouldDehydrateQuery: (query) =>
        query.state.status === 'success' && PERSISTED_ROOTS.has(String(query.queryKey[0])),
    },
  });
}

export function clearPersistedQueries(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
