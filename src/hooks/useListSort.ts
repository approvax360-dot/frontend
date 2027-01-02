import { useCallback, useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from 'react-query';
import api from '../services/api';
import { normalizeListOrder, type ListOrder } from '../utils/listSort';

const DEFAULT_KEY = ['list-sort-default'];
const OVERRIDE_EVENT = 'approvax-list-sort';

function overrideKey(tabId: string) {
  return `approvax.listSort.${tabId}`;
}

function readOverride(tabId: string): ListOrder | null {
  try {
    const raw = localStorage.getItem(overrideKey(tabId));
    return raw === 'oldest' || raw === 'default' ? raw : null;
  } catch {
    return null;
  }
}

export function useListSortDefault() {
  const queryClient = useQueryClient();
  const query = useQuery<ListOrder>(
    DEFAULT_KEY,
    async () => {
      try {
        const { data } = await api.get<{ order?: string; listOrder?: string }>('/settings/preferences');
        return normalizeListOrder(data.listOrder ?? data.order);
      } catch {
        const { data } = await api.get<{ order?: string; listOrder?: string }>('/tasks/preferences');
        return normalizeListOrder(data.listOrder ?? data.order);
      }
    },
    { staleTime: 5 * 60 * 1000, retry: 1 },
  );

  const mutation = useMutation(
    async (order: ListOrder) => {
      const { data } = await api.put<{ order?: string; listOrder?: string }>('/settings/preferences', {
        listOrder: order,
        order,
      });
      return normalizeListOrder(data.listOrder ?? data.order);
    },
    {
      onSuccess: (order) => {
        queryClient.setQueryData(DEFAULT_KEY, order);
        queryClient.setQueryData(['task-list-order'], order);
        queryClient.invalidateQueries(['tasks']);
        queryClient.invalidateQueries(['task-summary']);
        window.dispatchEvent(new Event(OVERRIDE_EVENT));
      },
    },
  );

  return {
    order: query.data ?? 'default',
    ready: query.isSuccess || query.isError,
    saving: mutation.isLoading,
    setDefaultOrder: (order: ListOrder) => mutation.mutateAsync(order),
  };
}

/** Tab order: local override when set, otherwise the Settings default. */
export function useListSort(tabId: string) {
  const defaults = useListSortDefault();
  const [override, setOverride] = useState<ListOrder | null>(() => readOverride(tabId));

  useEffect(() => {
    const sync = () => setOverride(readOverride(tabId));
    window.addEventListener(OVERRIDE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(OVERRIDE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, [tabId]);

  const setTabOrder = useCallback(
    (next: ListOrder | 'inherit') => {
      try {
        if (next === 'inherit') localStorage.removeItem(overrideKey(tabId));
        else localStorage.setItem(overrideKey(tabId), next);
      } catch {
        /* ignore quota */
      }
      setOverride(next === 'inherit' ? null : next);
      window.dispatchEvent(new Event(OVERRIDE_EVENT));
    },
    [tabId],
  );

  return {
    order: override ?? defaults.order,
    defaultOrder: defaults.order,
    usingDefault: override == null,
    ready: defaults.ready,
    setTabOrder,
    clearTabOrder: () => setTabOrder('inherit'),
  };
}
