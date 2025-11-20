interface NotificationFiltersProps {
  filter: 'all' | 'unread';
  onFilterChange: (filter: 'all' | 'unread') => void;
}

const NotificationFilters = ({ filter, onFilterChange }: NotificationFiltersProps) => {
  return (
    <div className="flex gap-2 border-b border-slate-200 px-4 py-2 dark:border-slate-700">
      <button
        onClick={() => onFilterChange('all')}
        className={`rounded-md px-3 py-1.5 text-xs font-medium transition-all duration-200 ${
          filter === 'all'
            ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400 scale-105 shadow-sm'
            : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-700 hover:scale-105'
        }`}
      >
        All
      </button>
      <button
        onClick={() => onFilterChange('unread')}
        className={`rounded-md px-3 py-1.5 text-xs font-medium transition-all duration-200 ${
          filter === 'unread'
            ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400 scale-105 shadow-sm'
            : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-700 hover:scale-105'
        }`}
      >
        Unread
      </button>
    </div>
  );
};

export default NotificationFilters;

