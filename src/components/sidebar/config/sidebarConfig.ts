import { isMeetingsV2Enabled } from '../../../utils/meetingsV2';

export interface ModuleItem {
  name: string;
  path: string;
  icon?: string;
  badge?: string | number;
  roles?: string[];
}

export type ModuleGroup = 'work' | 'operations';

export interface Module {
  id: string;
  name: string;
  icon: string;
  defaultPath: string;
  items: ModuleItem[];
  roles?: string[];
  defaultExpanded?: boolean;
  group: ModuleGroup;
}

export const MODULE_GROUP_LABELS: Record<ModuleGroup, string> = {
  work: 'Work',
  operations: 'Operations',
};

export const sidebarConfig = {
  modules: [
    {
      id: 'personal',
      name: 'Personal Planner',
      icon: 'pin',
      defaultPath: '/my-tasks',
      defaultExpanded: false,
      group: 'work',
      items: [
        { name: 'Personal Planner', path: '/my-tasks', icon: 'pin' },
        { name: 'My Rhythm', path: '/my-performance', icon: 'chart' },
      ],
    },
    {
      id: 'attendance',
      name: 'Attendance',
      icon: 'location',
      defaultPath: '/attendance',
      defaultExpanded: false,
      group: 'work',
      items: [
        { name: 'Daily attendance', path: '/attendance', icon: 'location' },
        { name: 'Locations', path: '/attendance/locations', icon: 'location', roles: ['admin'] },
        { name: 'Groups', path: '/attendance/groups', icon: 'users', roles: ['admin'] },
        { name: 'Visit plans', path: '/attendance/plans', icon: 'clock', roles: ['admin'] },
      ],
    },
    {
      id: 'notes',
      name: 'Notes',
      icon: 'notes',
      defaultPath: '/notes',
      defaultExpanded: true,
      group: 'work',
      items: [
        { name: 'All Notes', path: '/notes', icon: 'notes' },
      ],
    },
    {
      id: 'tasks',
      name: 'Tasks',
      icon: 'tasks',
      defaultPath: '/workspace',
      defaultExpanded: true,
      group: 'work',
      items: [
        { name: 'All Tasks', path: '/workspace', icon: 'tasks' },
        { name: 'Approval Bucket', path: '/approval-bucket', icon: 'check', badge: 'approvalBucket' },
        { name: 'Reminders', path: '/reminders', icon: 'bell', badge: 'reminders' },
        { name: 'Resubmission', path: '/resubmission', icon: 'refresh', badge: 'resubmission' },
        { name: 'Waiting On', path: '/waiting-on', icon: 'clock', badge: 'waitingOn' },
      ],
    },
    isMeetingsV2Enabled()
      ? {
          id: 'documents',
          name: 'Meetings & Decisions',
          icon: 'document',
          defaultPath: '/meetings',
          defaultExpanded: false,
          group: 'work',
          items: [
            { name: 'Home', path: '/meetings', icon: 'document', badge: 'meetingInvites' },
            { name: 'Calendar', path: '/meetings/calendar', icon: 'clock' },
            { name: 'All Meetings', path: '/meetings/all', icon: 'tasks' },
          ],
        }
      : {
          id: 'documents',
          name: 'Meetings & Documents',
          icon: 'document',
          defaultPath: '/documents',
          defaultExpanded: false,
          group: 'work',
          items: [
            { name: 'All Documents', path: '/documents', icon: 'document' },
            { name: 'Meeting Invites', path: '/documents/invitations', icon: 'mail', badge: 'meetingInvites' },
            { name: 'Drafts', path: '/documents?status=draft', icon: 'edit' },
            { name: 'Submitted for Approval', path: '/documents?status=submitted', icon: 'upload' },
            { name: 'Changes Requested', path: '/documents?status=changes_requested', icon: 'undo' },
            { name: 'Approved', path: '/documents?status=approved', icon: 'check-circle' },
          ],
        },
    {
      id: 'recruitment',
      name: 'Recruitment',
      icon: 'users',
      defaultPath: '/recruitment',
      defaultExpanded: false,
      group: 'operations',
      items: [
        { name: 'Recruitment home', path: '/recruitment', icon: 'users' },
        { name: 'New requisition', path: '/recruitment/requisitions/new', icon: 'plus', roles: ['admin', 'hod', 'director', 'cfo'] },
        { name: 'Candidates', path: '/recruitment/candidates', icon: 'users' },
        { name: 'Consultancies', path: '/recruitment/consultancies', icon: 'document' },
        { name: 'Offer template', path: '/recruitment/offer-template', icon: 'template' },
        { name: 'Evaluation templates', path: '/recruitment/evaluation-templates', icon: 'template' },
      ],
    },
    {
      id: 'infodesk',
      name: 'InfoDesk',
      icon: 'megaphone',
      defaultPath: '/infodesk',
      defaultExpanded: false,
      group: 'work',
      items: [
        { name: 'Inbox', path: '/infodesk', icon: 'inbox' },
        { name: 'Create Info', path: '/infodesk/create', icon: 'plus' },
      ],
    },
    {
      id: 'finance',
      name: 'Finance',
      icon: 'finance',
      defaultPath: '/finance',
      defaultExpanded: false,
      group: 'operations',
      items: [
        { name: 'Cheques', path: '/reception/cheques', roles: ['reception', 'admin'] },
        { name: 'Create Cheque', path: '/cheques/new', roles: ['accounts', 'director', 'admin'] },
      ],
      roles: ['accounts', 'director', 'reception', 'admin'],
    },
    {
      id: 'executive',
      name: 'Executive View',
      icon: 'executive',
      defaultPath: '/workspace/executive',
      defaultExpanded: true,
      group: 'operations',
      items: [
        {
          name: 'Control Tower',
          path: '/workspace/executive',
          icon: 'executive',
          roles: ['admin', 'director', 'cfo', 'hod'],
        },
      ],
      roles: ['admin', 'director', 'cfo', 'hod'],
    },
    {
      id: 'admin',
      name: 'Admin',
      icon: 'settings',
      defaultPath: '/admin/momentum',
      defaultExpanded: false,
      group: 'operations',
      items: [
        { name: 'Momentum OS', path: '/admin/momentum', icon: 'chart', roles: ['admin'] },
        { name: 'Admin Panel', path: '/admin/panel', icon: 'users', roles: ['admin'] },
        { name: 'Load test', path: '/admin/load-test', icon: 'chart', roles: ['admin'] },
        { name: 'Mail packages', path: '/admin/mail-packages', icon: 'mail', roles: ['admin'] },
        { name: 'Templates', path: '/admin/templates', icon: 'template', roles: ['admin'] },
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
      { id: 'profile', name: 'Profile Settings', icon: 'users', path: '/settings/profile' },
      { id: 'preferences', name: 'Preferences', icon: 'settings', path: '/settings/preferences' },
    ],
  },
};

export const getModulesForUser = (userRole?: string): Module[] => {
  return sidebarConfig.modules.filter((module) => {
    if (!module.roles || module.roles.length === 0) return true;
    if (!userRole) return false;
    return module.roles.includes(userRole);
  });
};

export const getModuleItemsForUser = (module: Module, userRole?: string): ModuleItem[] => {
  return module.items.filter((item) => {
    if (!item.roles || item.roles.length === 0) return true;
    if (!userRole) return false;
    return item.roles.includes(userRole);
  });
};
