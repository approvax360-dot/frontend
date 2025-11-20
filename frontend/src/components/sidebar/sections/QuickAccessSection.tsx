import { useNavigate, useLocation } from 'react-router-dom';
import { useSidebarStore } from '../../../stores/sidebarStore';
import { useQuickAccessStore } from '../../../stores/quickAccessStore';
import CollapsibleSection from '../components/CollapsibleSection';

const QuickAccessSection = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { expandedSections, toggleSection } = useSidebarStore();
  const { pinnedItems, recentItems, removePinnedItem } = useQuickAccessStore();
  
  const isExpanded = expandedSections.has('quick-access');
  const hasItems = pinnedItems.length > 0 || recentItems.length > 0;

  const handleItemClick = (path: string) => {
    navigate(path);
    // Add to recent items
    useQuickAccessStore.getState().addRecentItem({
      id: path,
      type: 'navigation',
      name: path,
      path,
    });
  };

  const handleUnpin = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    removePinnedItem(id);
  };

  if (!hasItems && !isExpanded) {
    return null; // Don't show section if no items and collapsed
  }

  return (
    <div className="border-b border-slate-200 px-2 py-3 dark:border-slate-700">
      <CollapsibleSection
        id="quick-access"
        title="Quick Access"
        icon="⭐"
        isExpanded={isExpanded}
        onToggle={() => toggleSection('quick-access')}
      >
        {pinnedItems.length > 0 && (
          <div className="mb-2">
            <div className="px-2 py-1 text-xs font-medium text-slate-500 dark:text-slate-400">
              Pinned
            </div>
            {pinnedItems.map((item) => {
              const isActive = location.pathname === item.path;
              return (
                <div
                  key={item.id}
                  className="group relative"
                >
                  <button
                    onClick={() => handleItemClick(item.path)}
                    className={`flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm transition-colors ${
                      isActive
                        ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    {item.icon && (
                      <span className="text-base" aria-hidden="true">
                        {item.icon}
                      </span>
                    )}
                    <span className="flex-1 truncate">{item.name}</span>
                    <button
                      onClick={(e) => handleUnpin(e, item.id)}
                      className="opacity-0 group-hover:opacity-100 flex-shrink-0 p-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded transition-opacity"
                      title="Unpin"
                    >
                      <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                    </button>
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {recentItems.length > 0 && (
          <div>
            <div className="px-2 py-1 text-xs font-medium text-slate-500 dark:text-slate-400">
              Recent
            </div>
            {recentItems.slice(0, 5).map((item) => {
              const isActive = location.pathname === item.path;
              return (
                <button
                  key={item.id}
                  onClick={() => handleItemClick(item.path)}
                  className={`flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm transition-colors ${
                    isActive
                      ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400'
                      : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="flex-1 truncate">{item.name}</span>
                </button>
              );
            })}
          </div>
        )}

        {pinnedItems.length === 0 && recentItems.length === 0 && (
          <div className="px-3 py-4 text-center text-xs text-slate-500 dark:text-slate-400">
            No quick access items yet
          </div>
        )}
      </CollapsibleSection>
    </div>
  );
};

export default QuickAccessSection;



