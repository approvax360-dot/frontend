import { useEffect } from 'react';
import { useSidebarStore } from '../../stores/sidebarStore';
import { useOrganizationStore } from '../../stores/organizationStore';
import ModulesSection from './sections/ModulesSection';
import QuickAccessSection from './sections/QuickAccessSection';
import WorkspacesSection from './sections/WorkspacesSection';

const Sidebar = () => {
  const { isCollapsed, toggleCollapse } = useSidebarStore();
  const { currentOrganization, fetchOrganization, fetchFeatures } = useOrganizationStore();

  // Fetch organization + feature flags on mount
  useEffect(() => {
    if (!currentOrganization) {
      fetchOrganization();
    }
    fetchFeatures();
  }, [currentOrganization, fetchOrganization, fetchFeatures]);

  // Get organization name with fallback
  const organizationName = currentOrganization?.name || 'TaskFlow';

  return (
    <div
      className={`flex h-full flex-col border-r border-border-subtle bg-surface-raised transition-all duration-fast dark:bg-slate-900 ${
        isCollapsed ? 'w-16' : 'w-64'
      }`}
    >
      <div className="flex items-center justify-between border-b border-border-subtle p-4">
        {!isCollapsed && (
          <h2 className="truncate pr-2 text-section text-ink-primary">{organizationName}</h2>
        )}
        <button
          onClick={toggleCollapse}
          className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex-shrink-0"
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
          {/* Modules Section */}
          <ModulesSection />

          {/* Quick Access Section */}
          <QuickAccessSection />

          {/* Workspaces Section */}
          <WorkspacesSection />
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


