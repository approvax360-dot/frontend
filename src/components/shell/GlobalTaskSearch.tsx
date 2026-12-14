import { useLocation } from 'react-router-dom';
import { useFilterStore } from '../../stores/filterStore';

/** Workspace-scoped search in the global navbar (filterStore.searchQuery). */
export default function GlobalTaskSearch() {
  const location = useLocation();
  const { searchQuery, setSearchQuery } = useFilterStore();

  const onWorkspace =
    location.pathname === '/workspace' || location.pathname.startsWith('/workspace/');

  if (!onWorkspace) {
    return null;
  }

  return (
    <div className="relative w-full min-w-0 flex-1 sm:mx-2 sm:max-w-xl lg:mx-4">
      <input
        type="search"
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        placeholder="Search tasks…"
        aria-label="Search tasks"
        enterKeyHint="search"
        className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-base text-slate-900 placeholder:text-slate-400 shadow-sm focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-400/30 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 sm:h-9 sm:text-sm"
      />
      <svg
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        aria-hidden
      >
        <circle cx="11" cy="11" r="7" />
        <line x1="20" y1="20" x2="16.65" y2="16.65" />
      </svg>
    </div>
  );
}
