import { useNavigate, useLocation } from 'react-router-dom';
import { useSidebarStore } from '../../../stores/sidebarStore';
import { useProjectStore } from '../../../stores/projectStore';
import { useAuth } from '../../../contexts/AuthContext';
import { getModulesForUser, getModuleItemsForUser, type Module } from '../config/sidebarConfig';
import CollapsibleSection from '../components/CollapsibleSection';
import { useBadgeCounts } from '../../../hooks/useBadgeCounts';

const ModulesSection = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const { expandedSections, toggleSection } = useSidebarStore();
  const { selectProject } = useProjectStore();
  const { counts } = useBadgeCounts();
  
  const modules = getModulesForUser(user?.role);

  const handleItemClick = (path: string) => {
    // When clicking "All Tasks", also select 'all' project
    if (path === '/workspace') {
      selectProject('all');
    }
    navigate(path);
  };

  const getBadgeCount = (badge: string | number | undefined): number | undefined => {
    if (typeof badge === 'number') return badge;
    if (typeof badge === 'string') {
      // Map badge keys to counts
      switch (badge) {
        case 'approvalBucket':
          return counts.approvalBucket > 0 ? counts.approvalBucket : undefined;
        case 'waitingOn':
          return counts.waitingOn > 0 ? counts.waitingOn : undefined;
        case 'resubmission':
          return counts.resubmission > 0 ? counts.resubmission : undefined;
        case 'reminders':
          return counts.reminders > 0 ? counts.reminders : undefined;
        case 'meetingInvites':
          return counts.meetingInvites > 0 ? counts.meetingInvites : undefined;
        default:
          return undefined;
      }
    }
    return undefined;
  };

  return (
    <div className="border-b border-slate-200 px-2 py-3 dark:border-slate-700">
      <div className="px-3 pb-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Modules
        </h3>
      </div>
      
      <div className="space-y-1">
        {modules.map((module: Module) => {
          const isExpanded = expandedSections.has(module.id);
          const moduleItems = getModuleItemsForUser(module, user?.role);
          
          return (
            <CollapsibleSection
              key={module.id}
              id={module.id}
              title={module.name}
              icon={module.icon}
              isExpanded={isExpanded}
              onToggle={() => toggleSection(module.id)}
            >
              {moduleItems.map((item) => {
                // Check if current path matches item path exactly
                let isActive = location.pathname === item.path || 
                  (item.path.includes('?') && location.pathname === item.path.split('?')[0]);
                
                // Special handling for InfoDesk: highlight "Inbox" when on any InfoDesk route
                if (item.path === '/infodesk' && location.pathname.startsWith('/infodesk')) {
                  isActive = true;
                }

                // Meeting Invites: exact path only (not /documents/:id/invitation)
                if (item.path === '/documents/invitations') {
                  isActive = location.pathname === '/documents/invitations';
                }
                
                return (
                  <button
                    key={item.path}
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
                    {item.badge && getBadgeCount(item.badge) !== undefined && (
                      <span className="flex-shrink-0 rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400">
                        {getBadgeCount(item.badge)}
                      </span>
                    )}
                  </button>
                );
              })}
            </CollapsibleSection>
          );
        })}
      </div>
    </div>
  );
};

export default ModulesSection;


