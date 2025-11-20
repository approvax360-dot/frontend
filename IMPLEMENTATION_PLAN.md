# Implementation Plan: Sidebar Restructure + 3-Dot Menu + Notifications

## 📋 Summary of Features

### 1. **Modular Sidebar Structure** ✅ (Completed)
- ✅ Collapsible sections (Modules, Quick Access, Workspaces, Settings)
- ✅ Configuration-driven modules
- ✅ Role-based visibility
- ✅ State persistence

### 2. **3-Dot Context Menu for Projects & Folders** (To Implement)
- Edit project/folder (name, description, color)
- Delete with confirmation
- Archive/Unarchive
- Grant Access (permission management)
- View Permissions
- Duplicate
- Export (for projects)
- Move (for folders)

### 3. **Grant Access UI** (To Implement)
- Beautiful, easy-to-use permission granting interface
- Visual user selection with avatars
- Permission levels: Viewer, Editor, Admin
- Department grouping
- Search and filter
- Bulk selection

### 4. **Notification Panel** (To Implement)
- Bell icon with unread badge
- Dropdown notification panel
- Real-time updates
- Multiple notification types
- Filtering and grouping
- Mark as read/unread

---

## 🎯 Step-by-Step Implementation Plan

### **PHASE 1: Backend Foundation**

#### Step 1.1: Notification System Backend
**Priority: High | Estimated Time: 2-3 hours**

1. **Create Notification Model** (`backend/prisma/schema.prisma`)
   ```prisma
   model Notification {
     id          String   @id @default(uuid()) @map("_id")
     userId      String
     type        String   // 'task_assigned', 'approval_required', etc.
     title       String
     message     String
     read        Boolean  @default(false)
     link        String?
     metadata    Json?
     createdAt   DateTime @default(now())
     readAt      DateTime?
   }
   ```

2. **Create Notification Controller** (`backend/src/controllers/notificationController.ts`)
   - `getNotifications` - Get all notifications for user
   - `getUnreadCount` - Get unread count
   - `markAsRead` - Mark notification as read
   - `markAllAsRead` - Mark all as read
   - `deleteNotification` - Delete notification

3. **Create Notification Routes** (`backend/src/routes/notifications.ts`)
   - `GET /api/notifications`
   - `GET /api/notifications/unread`
   - `PUT /api/notifications/:id/read`
   - `PUT /api/notifications/read-all`
   - `DELETE /api/notifications/:id`

4. **Register Routes** (`backend/src/server.ts`)
   - Add notification routes

5. **Create Notification Service** (`backend/src/services/notificationService.ts`)
   - Helper functions to create notifications
   - Integration with task/document events

#### Step 1.2: Project/Folder Permissions Backend
**Priority: High | Estimated Time: 3-4 hours**

1. **Create Permission Models** (`backend/prisma/schema.prisma`)
   ```prisma
   model ProjectPermission {
     id          String   @id @default(uuid()) @map("_id")
     projectId   String
     userId      String
     role        String   // 'viewer', 'editor', 'admin'
     grantedBy   String
     grantedAt   DateTime @default(now())
   }

   model FolderPermission {
     id          String   @id @default(uuid()) @map("_id")
     folderId    String
     userId      String
     role        String
     grantedBy   String
     grantedAt   DateTime @default(now())
   }
   ```

2. **Update Project & Folder Models**
   - Add relations to permissions

3. **Create Permission Controllers**
   - `grantProjectAccess` - Grant access to project
   - `grantFolderAccess` - Grant access to folder
   - `getProjectPermissions` - Get all permissions for project
   - `getFolderPermissions` - Get all permissions for folder
   - `revokeAccess` - Remove access

4. **Create Permission Routes**
   - `POST /api/projects/:id/permissions`
   - `GET /api/projects/:id/permissions`
   - `DELETE /api/projects/:id/permissions/:permissionId`
   - Similar for folders

#### Step 1.3: Archive & Duplicate Endpoints
**Priority: Medium | Estimated Time: 2 hours**

1. **Update Project Controller**
   - Add archive/unarchive functionality
   - Add duplicate endpoint: `POST /api/projects/:id/duplicate`

2. **Update Folder Controller**
   - Add archive/unarchive functionality
   - Add duplicate endpoint: `POST /api/task-folders/:id/duplicate`
   - Add move endpoint: `PUT /api/task-folders/:id/move`

3. **Run Prisma Migration**
   ```bash
   npx prisma migrate dev --name add_notifications_and_permissions
   ```

---

### **PHASE 2: Frontend Components - Context Menu**

#### Step 2.1: Create ContextMenu Component
**Priority: High | Estimated Time: 1 hour**

1. **Create** `frontend/src/components/sidebar/components/ContextMenu.tsx`
   - Dropdown menu component
   - Position calculation
   - Click outside to close
   - Keyboard navigation

#### Step 2.2: Create Edit Modals
**Priority: High | Estimated Time: 2 hours**

1. **Create** `frontend/src/components/sidebar/modals/EditProjectModal.tsx`
   - Similar to NewProjectModal but for editing
   - Pre-populate with existing data

2. **Create** `frontend/src/components/sidebar/modals/EditFolderModal.tsx`
   - Edit folder name, description, color

#### Step 2.3: Integrate 3-Dot Menu in WorkspacesSection
**Priority: High | Estimated Time: 2 hours**

1. **Update** `frontend/src/components/sidebar/sections/WorkspacesSection.tsx`
   - Add 3-dot button next to each project
   - Add 3-dot button next to each folder
   - Show menu on click
   - Handle menu actions (Edit, Delete, Archive, etc.)

2. **Add Delete Confirmation Modal**
   - Confirm before deleting
   - Show impact (tasks count, etc.)

---

### **PHASE 3: Grant Access UI**

#### Step 3.1: Create GrantAccessModal Component
**Priority: High | Estimated Time: 4-5 hours**

1. **Create** `frontend/src/components/sidebar/modals/GrantAccessModal.tsx`
   - Main modal component
   - Permission level selector (Viewer/Editor/Admin)
   - User search and filter
   - Department grouping
   - Bulk selection

2. **Create** `frontend/src/components/sidebar/modals/components/PermissionLevelSelector.tsx`
   - Visual radio buttons
   - Icons and descriptions
   - Color-coded

3. **Create** `frontend/src/components/sidebar/modals/components/UserCard.tsx`
   - Avatar with initials
   - Name and email
   - Role badge
   - Department tag
   - Checkbox

4. **Create** `frontend/src/components/sidebar/modals/components/DepartmentGroup.tsx`
   - Collapsible department sections
   - User list per department
   - Bulk select per department

#### Step 3.2: Create ViewPermissionsModal
**Priority: Medium | Estimated Time: 2 hours**

1. **Create** `frontend/src/components/sidebar/modals/ViewPermissionsModal.tsx`
   - List all users with access
   - Show permission levels
   - Allow revoking access
   - Show granted by and date

#### Step 3.3: Integrate with Context Menu
**Priority: High | Estimated Time: 1 hour**

1. **Update ContextMenu**
   - Add "Grant Access" option
   - Add "View Permissions" option
   - Open respective modals

---

### **PHASE 4: Notification System Frontend**

#### Step 4.1: Create Notification Store
**Priority: High | Estimated Time: 1 hour**

1. **Create** `frontend/src/stores/notificationStore.ts`
   - State management for notifications
   - Unread count
   - Fetch notifications
   - Mark as read
   - Real-time updates

#### Step 4.2: Create Notification Components
**Priority: High | Estimated Time: 4-5 hours**

1. **Create** `frontend/src/components/notifications/NotificationBell.tsx`
   - Bell icon with badge
   - Badge shows unread count
   - Click to open panel
   - Pulsing animation for new

2. **Create** `frontend/src/components/notifications/NotificationPanel.tsx`
   - Main panel component
   - Filter tabs
   - Notification list
   - Empty states
   - Footer actions

3. **Create** `frontend/src/components/notifications/NotificationItem.tsx`
   - Individual notification card
   - Type-specific icons and colors
   - Avatar of sender
   - Time ago
   - Action buttons
   - Unread indicator

4. **Create** `frontend/src/components/notifications/NotificationFilters.tsx`
   - Filter tabs (All, Unread, Tasks, Approvals)
   - Active state
   - Count badges

#### Step 4.3: Create Notification Hooks
**Priority: Medium | Estimated Time: 2 hours**

1. **Create** `frontend/src/hooks/useNotifications.ts`
   - Fetch notifications
   - Mark as read
   - Delete notification
   - Polling for updates

2. **Create** `frontend/src/hooks/useNotificationSocket.ts` (Optional)
   - WebSocket connection
   - Real-time updates
   - Fallback to polling

#### Step 4.4: Integrate Notification Bell
**Priority: High | Estimated Time: 1 hour**

1. **Update** `frontend/src/components/sidebar/sections/TopSection.tsx`
   - Add NotificationBell component
   - Or add to AppShell header

2. **Update** `frontend/src/components/shell/AppShell.tsx`
   - Add NotificationBell to header (recommended)

---

### **PHASE 5: Integration & Polish**

#### Step 5.1: Connect Notifications to Events
**Priority: Medium | Estimated Time: 3-4 hours**

1. **Update Task Controller** (Backend)
   - Create notification on task assignment
   - Create notification on approval required
   - Create notification on comment

2. **Update Document Controller** (Backend)
   - Create notification on document submission
   - Create notification on approval

3. **Update Permission Controllers** (Backend)
   - Create notification on access granted

#### Step 5.2: Add Archive Functionality
**Priority: Medium | Estimated Time: 2 hours**

1. **Update Project/Folder UI**
   - Show archive option in menu
   - Filter archived items
   - Unarchive option

#### Step 5.3: Add Duplicate Functionality
**Priority: Low | Estimated Time: 2 hours**

1. **Frontend Implementation**
   - Add duplicate option in menu
   - Confirmation dialog
   - Show progress

#### Step 5.4: Testing & Bug Fixes
**Priority: High | Estimated Time: 3-4 hours**

1. **Test all features**
   - Context menu actions
   - Grant access flow
   - Notification system
   - Permission management

2. **Fix bugs**
   - Edge cases
   - Error handling
   - Loading states

---

## 📁 File Structure

```
backend/
├── prisma/
│   └── schema.prisma (update)
├── src/
│   ├── controllers/
│   │   ├── notificationController.ts (new)
│   │   ├── projectPermissionController.ts (new)
│   │   ├── folderPermissionController.ts (new)
│   │   ├── projectController.ts (update)
│   │   └── taskFolderController.ts (update)
│   ├── services/
│   │   ├── notificationService.ts (new)
│   │   └── permissionService.ts (new)
│   └── routes/
│       ├── notifications.ts (new)
│       ├── projectPermissions.ts (new)
│       └── folderPermissions.ts (new)

frontend/
├── src/
│   ├── components/
│   │   ├── sidebar/
│   │   │   ├── components/
│   │   │   │   └── ContextMenu.tsx (new)
│   │   │   ├── modals/
│   │   │   │   ├── EditProjectModal.tsx (new)
│   │   │   │   ├── EditFolderModal.tsx (new)
│   │   │   │   ├── GrantAccessModal.tsx (new)
│   │   │   │   ├── ViewPermissionsModal.tsx (new)
│   │   │   │   └── components/
│   │   │   │       ├── PermissionLevelSelector.tsx (new)
│   │   │   │       ├── UserCard.tsx (new)
│   │   │   │       └── DepartmentGroup.tsx (new)
│   │   │   └── sections/
│   │   │       └── WorkspacesSection.tsx (update)
│   │   └── notifications/
│   │       ├── NotificationBell.tsx (new)
│   │       ├── NotificationPanel.tsx (new)
│   │       ├── NotificationItem.tsx (new)
│   │       └── NotificationFilters.tsx (new)
│   ├── stores/
│   │   ├── notificationStore.ts (new)
│   │   └── permissionStore.ts (new)
│   └── hooks/
│       ├── useNotifications.ts (new)
│       └── useNotificationSocket.ts (new, optional)
```

---

## 🔄 Implementation Order

### **Week 1: Backend Foundation**
1. Day 1-2: Notification system backend
2. Day 3-4: Permission system backend
3. Day 5: Archive & duplicate endpoints

### **Week 2: Frontend - Context Menu & Grant Access**
1. Day 1: Context menu component
2. Day 2: Edit modals
3. Day 3-4: Grant access UI
4. Day 5: View permissions & integration

### **Week 3: Frontend - Notifications**
1. Day 1-2: Notification components
2. Day 3: Notification hooks & store
3. Day 4: Integration with events
4. Day 5: Polish & testing

### **Week 4: Polish & Testing**
1. Day 1-2: Archive & duplicate UI
2. Day 3-4: Testing & bug fixes
3. Day 5: Documentation & final polish

---

## 🎨 Design Principles

### **Grant Access UI**
- ✅ Visual-first (avatars, colors)
- ✅ Easy selection (checkboxes, bulk)
- ✅ Clear hierarchy (departments)
- ✅ Quick search
- ✅ Permission badges

### **Notification Panel**
- ✅ Clean, modern design
- ✅ Type-specific styling
- ✅ Real-time updates
- ✅ Smart grouping
- ✅ Quick actions

### **Context Menu**
- ✅ Minimal, clean design
- ✅ Clear actions
- ✅ Confirmation for destructive actions
- ✅ Keyboard accessible

---

## 🚀 Quick Start Checklist

### Backend
- [ ] Create Notification model
- [ ] Create Permission models
- [ ] Create controllers
- [ ] Create routes
- [ ] Run migrations
- [ ] Test endpoints

### Frontend
- [ ] Create ContextMenu component
- [ ] Create Edit modals
- [ ] Create GrantAccessModal
- [ ] Create NotificationBell
- [ ] Create NotificationPanel
- [ ] Integrate with sidebar
- [ ] Test all features

---

## 📝 Notes

1. **Backward Compatibility**: Ensure existing functionality continues to work
2. **Error Handling**: Add proper error handling and user feedback
3. **Loading States**: Show loading indicators during async operations
4. **Accessibility**: Ensure keyboard navigation and screen reader support
5. **Mobile Support**: Make all components responsive
6. **Performance**: Optimize for large lists (virtual scrolling if needed)

---

## 🎯 Success Criteria

- ✅ Admin can edit/delete/archive projects and folders via 3-dot menu
- ✅ Admin can grant access with beautiful, easy-to-use UI
- ✅ Users see notifications in real-time with bell icon
- ✅ All features are accessible and mobile-friendly
- ✅ No breaking changes to existing functionality

---

Ready to start implementation? Let me know which phase you'd like to begin with!



