import { useListSort } from '../../hooks/useListSort';
import type { ListOrder } from '../../utils/listSort';

export default function ListSortControl({ tabId }: { tabId: string }) {
  const { order, usingDefault, setTabOrder } = useListSort(tabId);

  return (
    <label className="flex items-center gap-1.5 text-sm text-slate-700 dark:text-slate-300">
      <span className="sr-only">List order</span>
      <select
        value={usingDefault ? 'inherit' : order}
        onChange={(event) => {
          const value = event.target.value;
          if (value === 'inherit') setTabOrder('inherit');
          else setTabOrder(value as ListOrder);
        }}
        className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm font-medium text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
        title="Newest first or oldest first. Default follows Settings."
      >
        <option value="inherit">Default order</option>
        <option value="default">Newest first</option>
        <option value="oldest">Oldest first</option>
      </select>
    </label>
  );
}
