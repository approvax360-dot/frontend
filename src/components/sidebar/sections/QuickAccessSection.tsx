import { useNavigate, useLocation } from 'react-router-dom';
import { useSidebarStore } from '../../../stores/sidebarStore';
import { useQuickAccessStore } from '../../../stores/quickAccessStore';
import CollapsibleSection from '../components/CollapsibleSection';
import NavItem from '../../ui/NavItem';
import NavIcon from '../icons/navIcons';

const QuickAccessSection = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { expandedSections, toggleSection } = useSidebarStore();
  const { pinnedItems, recentItems, removePinnedItem } = useQuickAccessStore();

  const isExpanded = expandedSections.has('quick-access');
  const hasItems = pinnedItems.length > 0 || recentItems.length > 0;

  const handleItemClick = (path: string) => {
    navigate(path);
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
    return null;
  }

  return (
    <div className="px-2 py-4">
      <CollapsibleSection
        id="quick-access"
        title="Quick Access"
        icon={<NavIcon name="star" />}
        isExpanded={isExpanded}
        onToggle={() => toggleSection('quick-access')}
      >
        {pinnedItems.length > 0 && (
          <div className="mb-2">
            <div className="px-3 py-1 text-caption text-ink-caption">Pinned</div>
            {pinnedItems.map((item) => {
              const isActive = location.pathname === item.path;
              return (
                <div key={item.id} className="group relative">
                  <NavItem
                    active={isActive}
                    icon={item.icon ? <NavIcon name="pin" /> : undefined}
                    onClick={() => handleItemClick(item.path)}
                  >
                    {item.name}
                  </NavItem>
                  <button
                    type="button"
                    onClick={(e) => handleUnpin(e, item.id)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 rounded p-1 text-ink-caption transition-opacity duration-fast hover:bg-surface-raised"
                    title="Unpin"
                  >
                    <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {recentItems.length > 0 && (
          <div>
            <div className="px-3 py-1 text-caption text-ink-caption">Recent</div>
            {recentItems.slice(0, 5).map((item) => (
              <NavItem
                key={item.id}
                active={location.pathname === item.path}
                onClick={() => handleItemClick(item.path)}
              >
                {item.name}
              </NavItem>
            ))}
          </div>
        )}

        {pinnedItems.length === 0 && recentItems.length === 0 && (
          <div className="px-3 py-4 text-center text-caption text-ink-caption">
            No quick access items yet
          </div>
        )}
      </CollapsibleSection>
    </div>
  );
};

export default QuickAccessSection;
