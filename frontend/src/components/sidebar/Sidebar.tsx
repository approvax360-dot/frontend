import { useSidebarStore } from '../../stores/sidebarStore';
import TopSection from './sections/TopSection';
import ModulesSection from './sections/ModulesSection';
import QuickAccessSection from './sections/QuickAccessSection';
import WorkspacesSection from './sections/WorkspacesSection';
import SettingsSection from './sections/SettingsSection';

const Sidebar = () => {
  const { isCollapsed, toggleCollapse } = useSidebarStore();

  return (
    <div
      className={`flex h-full flex-col border-r border-slate-200 bg-white transition-all duration-300 dark:border-slate-700 dark:bg-slate-900 ${
        isCollapsed ? 'w-16' : 'w-64'
      }`}
    >
      {/* Header with collapse button */}
      <div className="flex items-center justify-between border-b border-slate-200 p-4 dark:border-slate-700">
        {!isCollapsed && (
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            TaskFlow
          </h2>
        )}
        <button
          onClick={toggleCollapse}
          className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          <svg
            className="h-4 w-4 text-slate-600 dark:text-slate-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            {isCollapsed ? (
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 5l7 7-7 7"
              />
            ) : (
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 19l-7-7 7-7"
              />
            )}
          </svg>
        </button>
      </div>

      {!isCollapsed && (
        <div className="flex-1 overflow-y-auto">
          {/* Top Section - User Profile */}
          <TopSection />

          {/* Modules Section */}
          <ModulesSection />

          {/* Quick Access Section */}
          <QuickAccessSection />

          {/* Workspaces Section */}
          <WorkspacesSection />

          {/* Settings Section */}
          <SettingsSection />
        </div>
      )}

      {isCollapsed && (
        <div className="flex flex-1 flex-col items-center gap-2 py-4">
          {/* Collapsed view - show icons only */}
          <div className="text-xs text-slate-500 dark:text-slate-400">Collapsed</div>
        </div>
      )}
    </div>
  );
};

export default Sidebar;


