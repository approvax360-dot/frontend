import { useListSort } from './useListSort';
import type { ListOrder } from '../utils/listSort';

export type TaskListOrder = ListOrder;

/** Task table/list order: tab override, else the Settings default. Newest first by default. */
export function useTaskListOrder() {
  const sort = useListSort('tasks');
  return {
    order: sort.order,
    ready: sort.ready,
    saving: false,
    setOrder: async (order: TaskListOrder) => {
      sort.setTabOrder(order);
    },
  };
}
