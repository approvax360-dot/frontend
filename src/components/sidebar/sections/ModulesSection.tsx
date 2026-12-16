import { useNavigate, useLocation } from 'react-router-dom';
import { useSidebarStore } from '../../../stores/sidebarStore';
import { useProjectStore } from '../../../stores/projectStore';
import { useAuth } from '../../../contexts/AuthContext';
import { useOrganizationStore } from '../../../stores/organizationStore';
import { PCS_FEATURE_KEY } from '../../../pcs/types';
import {
  getModulesForUser,
  getModuleItemsForUser,
  MODULE_GROUP_LABELS,
  type Module,
  type ModuleGroup,
} from '../config/sidebarConfig';
import CollapsibleSection from '../components/CollapsibleSection';
import NavItem from '../../ui/NavItem';
import NavIcon from '../icons/navIcons';
import { useBadgeCounts } from '../../../hooks/useBadgeCounts';

const ATTENTION_BADGES = new Set(['approvalBucket', 'resubmission', 'waitingOn', 'reminders']);

const ModulesSection = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const { expandedSections, toggleSection } = useSidebarStore();
  const { selectProject } = useProjectStore();
  const { counts } = useBadgeCounts();
  const { isFeatureEnabled } = useOrganizationStore();

  let modules = getModulesForUser(user?.role);

  if (isFeatureEnabled(PCS_FEATURE_KEY)) {
    modules = [
      ...modules,
      {
        id: 'project-control',
        name: 'Project Control',
        icon: 'control',
        defaultPath: '/pcs',
        defaultExpanded: false,
        group: 'operations' as ModuleGroup,
        items: [{ name: 'Open setup', path: '/pcs', icon: 'control' }],
      },
    ];
  }

  const GROUP_ORDER: ModuleGroup[] = ['work', 'operations'];
  const groupedModules = GROUP_ORDER.map((group) => ({
    group,
    modules: modules.filter((module) => module.group === group),
  })).filter((entry) => entry.modules.length > 0);

  const handleItemClick = (path: string) => {
    if (path === '/workspace') {
      selectProject('all');
    }
    navigate(path);
  };

  const getBadgeCount = (badge: string | number | undefined): number | undefined => {
    if (typeof badge === 'number') return badge;
    if (typeof badge === 'string') {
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
    <div className="px-2 py-4">
      {groupedModules.map(({ group, modules: groupModules }, groupIndex) => (
        <div key={group} className={groupIndex > 0 ? 'mt-3 border-t border-border-subtle pt-3' : ''}>
          <div className="px-3 pb-2">
            <h3 className="text-caption text-ink-caption">{MODULE_GROUP_LABELS[group]}</h3>
          </div>

          <div className="space-y-0.5">
            {groupModules.map((module: Module) => {
              const isExpanded = expandedSections.has(module.id);
              const moduleItems = getModuleItemsForUser(module, user?.role);

              return (
                <CollapsibleSection
                  key={module.id}
                  id={module.id}
                  title={module.name}
                  icon={<NavIcon name={module.icon} />}
                  isExpanded={isExpanded}
                  onToggle={() => toggleSection(module.id)}
                >
                  {moduleItems.map((item) => {
                    let isActive =
                      location.pathname === item.path ||
                      (item.path.includes('?') && location.pathname === item.path.split('?')[0]);

                    if (item.path === '/infodesk' && location.pathname.startsWith('/infodesk')) {
                      isActive = true;
                    }

                    if (item.path === '/notes' && location.pathname.startsWith('/notes')) {
                      isActive = true;
                    }

                    if (item.path === '/snag' && location.pathname.startsWith('/snag')) {
                      isActive = true;
                    }

                    if (item.path === '/documents/invitations') {
                      isActive = location.pathname === '/documents/invitations';
                    }

                    if (item.path === '/pcs') {
                      isActive = location.pathname.startsWith('/pcs');
                    }

                    const badgeKey = typeof item.badge === 'string' ? item.badge : undefined;

                    return (
                      <NavItem
                        key={item.path}
                        active={isActive}
                        icon={item.icon ? <NavIcon name={item.icon} /> : undefined}
                        badge={item.badge ? getBadgeCount(item.badge) : undefined}
                        attentionBadge={badgeKey ? ATTENTION_BADGES.has(badgeKey) : false}
                        onClick={() => handleItemClick(item.path)}
                      >
                        {item.name}
                      </NavItem>
                    );
                  })}
                </CollapsibleSection>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
};

export default ModulesSection;
