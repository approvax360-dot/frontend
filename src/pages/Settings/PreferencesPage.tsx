import { useListSortDefault } from '../../hooks/useListSort';
import type { ListOrder } from '../../utils/listSort';

export default function PreferencesPage() {
  const { order, ready, saving, setDefaultOrder } = useListSortDefault();

  const options: { value: ListOrder; label: string; hint: string }[] = [
    { value: 'default', label: 'Newest first', hint: 'Most recently created records at the top' },
    { value: 'oldest', label: 'Oldest first', hint: 'Earliest created records at the top' },
  ];

  const save = async (next: ListOrder) => {
    if (!ready || saving || next === order) return;
    await setDefaultOrder(next);
  };

  return (
    <div className="h-full overflow-auto bg-slate-50 p-4 dark:bg-slate-900 sm:p-6">
      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-800">
        <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Preferences</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          This default applies to every list of records for your account. Each tab can still change its own order.
        </p>

        <h2 className="mt-6 text-lg font-semibold text-slate-900 dark:text-slate-100">Default list order</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {options.map((option) => (
            <label
              key={option.value}
              className={`flex cursor-pointer items-start gap-2 rounded-lg border p-3 text-sm transition ${
                order === option.value
                  ? 'border-indigo-500 bg-indigo-50 dark:border-indigo-400 dark:bg-indigo-950/40'
                  : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-900/40'
              }`}
            >
              <input
                type="radio"
                name="list-order"
                className="mt-0.5"
                checked={order === option.value}
                disabled={!ready || saving}
                onChange={() => void save(option.value)}
              />
              <span>
                <span className="block font-medium text-slate-900 dark:text-slate-100">{option.label}</span>
                <span className="text-xs text-slate-500 dark:text-slate-400">{option.hint}</span>
              </span>
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}
