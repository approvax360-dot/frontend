import { useNavigate, useLocation } from 'react-router-dom';
import { useSidebarStore } from '../../../stores/sidebarStore';
import { useAuth } from '../../../contexts/AuthContext';
import { sidebarConfig } from '../config/sidebarConfig';
import CollapsibleSection from '../components/CollapsibleSection';

const SettingsSection = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const { expandedSections, toggleSection } = useSidebarStore();
  
  const isExpanded = expandedSections.has('settings');
  const isAdmin = user?.role === 'admin';

  const handleItemClick = (path: string) => {
    navigate(path);
  };

  const settingsItems = [
    ...sidebarConfig.settings.items,
    ...(isAdmin
      ? [{ id: 'admin', name: 'Admin Panel', icon: '⚙️', path: '/admin' }]
      : []),
  ];

  if (settingsItems.length === 0) {
    return null;
  }

  return (
    <div className="border-b border-slate-200 px-2 py-3 dark:border-slate-700">
      <CollapsibleSection
        id="settings"
        title="Settings"
        icon="⚙️"
        isExpanded={isExpanded}
        onToggle={() => toggleSection('settings')}
      >
        {settingsItems.map((item) => {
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
              {item.icon && (
                <span className="text-base" aria-hidden="true">
                  {item.icon}
                </span>
              )}
              <span className="flex-1 truncate">{item.name}</span>
            </button>
          );
        })}
      </CollapsibleSection>
    </div>
  );
};

export default SettingsSection;



