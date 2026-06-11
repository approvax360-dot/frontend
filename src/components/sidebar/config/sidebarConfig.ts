export interface ModuleItem {
  name: string;
  path: string;
  icon?: string;
  badge?: string | number; // 'pending' for dynamic count, or number
  roles?: string[];
}

export interface Module {
  id: string;
  name: string;
  icon: string;
  defaultPath: string;
  items: ModuleItem[];
  roles?: string[];
  defaultExpanded?: boolean;
}

export const sidebarConfig = {
  modules: [
    {
      id: 'personal',
      name: 'Personal Planner',
      icon: '📌',
      defaultPath: '/my-tasks',
      defaultExpanded: false,
      items: [
        { name: 'Personal Planner', path: '/my-tasks', icon: '📌' },
        { name: 'My Rhythm', path: '/my-performance', icon: '📈' },
      ],
    },
    {
      id: 'tasks',
      name: 'Tasks',
      icon: '📋',
      defaultPath: '/workspace',
      defaultExpanded: true,
      items: [
        { name: 'All Tasks', path: '/workspace', icon: '📋' },
        { name: 'Approval Bucket', path: '/approval-bucket', icon: '✓', badge: 'approvalBucket' },
        { name: 'Reminders', path: '/reminders', icon: '🔔', badge: 'reminders' },
        { name: 'Resubmission', path: '/resubmission', icon: '🔄', badge: 'resubmission' },
        { name: 'Waiting On', path: '/waiting-on', icon: '⏳', badge: 'waitingOn' },
      ],
    },
    {
      id: 'documents',
      name: 'Meetings & Documents',
      icon: '📄',
      defaultPath: '/documents',
      defaultExpanded: false,
      items: [
        { name: 'All Documents', path: '/documents', icon: '📄' },
        { name: 'Meeting Invites', path: '/documents/invitations', icon: '📨', badge: 'meetingInvites' },
        { name: 'Drafts', path: '/documents?status=draft', icon: '✏️' },
        { name: 'Submitted for Approval', path: '/documents?status=submitted', icon: '📤' },
        { name: 'Changes Requested', path: '/documents?status=changes_requested', icon: '↩️' },
        { name: 'Approved', path: '/documents?status=approved', icon: '✅' },
      ],
    },
    {
      id: 'infodesk',
      name: 'InfoDesk',
      icon: '📢',
      defaultPath: '/infodesk',
      defaultExpanded: false,
      items: [
        { name: 'Inbox', path: '/infodesk', icon: '📥' },
        { name: 'Create Info', path: '/infodesk/create', icon: '➕' },
      ],
    },
    {
      id: 'finance',
      name: 'Finance',
      icon: '💰',
      defaultPath: '/finance',
      defaultExpanded: false,
      items: [
        { name: 'Cheques', path: '/reception/cheques', roles: ['reception', 'admin'] },
        { name: 'Create Cheque', path: '/cheques/new', roles: ['accounts', 'director', 'admin'] },
      ],
      roles: ['accounts', 'director', 'reception', 'admin'],
    },
    {
      id: 'executive',
      name: 'Executive View',
      icon: '📊',
      defaultPath: '/workspace/executive',
      defaultExpanded: true,
      items: [
        { 
          name: 'Control Tower', 
          path: '/workspace/executive', 
          icon: '📊',
          roles: ['admin', 'director', 'cfo', 'hod']
        },
      ],
      roles: ['admin', 'director', 'cfo', 'hod'],
    },
    {
      id: 'admin',
      name: 'Admin',
      icon: '⚙️',
      defaultPath: '/admin/dashboard',
      defaultExpanded: false,
      items: [
        { name: 'Dashboard', path: '/admin/dashboard', icon: '📊', roles: ['admin'] },
        { name: 'Admin Panel', path: '/admin/panel', icon: '👥', roles: ['admin'] },
        { name: 'Templates', path: '/admin/templates', icon: '📝', roles: ['admin'] },
      ],
      roles: ['admin'],
    },
  ] as Module[],
  
  quickAccess: {
    enabled: true,
    maxItems: 10,
    showRecent: true,
  },
  
  workspaces: {
    enabled: true,
    showFolders: true,
    maxProjects: 50,
  },
  
  settings: {
    items: [
      { id: 'profile', name: 'Profile Settings', icon: '👤', path: '/settings/profile' },
      { id: 'preferences', name: 'Preferences', icon: '⚙️', path: '/settings/preferences' },
    ],
  },
};

// Helper function to filter modules by user role
export const getModulesForUser = (userRole?: string): Module[] => {
  return sidebarConfig.modules.filter((module) => {
    // If module has no role restriction, show to all
    if (!module.roles || module.roles.length === 0) return true;
    // If user has no role, don't show restricted modules
    if (!userRole) return false;
    // Check if user role matches
    return module.roles.includes(userRole);
  });
};

// Helper function to filter module items by user role
export const getModuleItemsForUser = (module: Module, userRole?: string): ModuleItem[] => {
  return module.items.filter((item) => {
    // If item has no role restriction, show to all
    if (!item.roles || item.roles.length === 0) return true;
    // If user has no role, don't show restricted items
    if (!userRole) return false;
    // Check if user role matches
    return item.roles.includes(userRole);
  });
};


