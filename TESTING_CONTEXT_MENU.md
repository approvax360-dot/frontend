# Testing Guide: 3-Dot Context Menu Implementation

## 🚀 Quick Start - Running the Application

### Step 1: Start the Backend
```bash
cd backend
npm install  # If not already done
npm run dev
```
Backend should run on: `http://localhost:3001`

### Step 2: Start the Frontend
```bash
cd frontend
npm install  # If not already done
npm run dev
```
Frontend should run on: `http://localhost:5173`

### Step 3: Login
1. Open `http://localhost:5173` in your browser
2. Login with admin credentials:
   - **Email**: `admin@example.com`
   - **Password**: `password`

---

## ✅ Testing Checklist

### **Test 1: Access the Workspaces Section**
- [ ] Navigate to the sidebar
- [ ] Click to expand "Workspaces" section
- [ ] Verify you can see projects list
- [ ] Verify projects have color indicators

### **Test 2: Project 3-Dot Menu (Admin Only)**
- [ ] Hover over a project in the list
- [ ] Look for the 3-dot menu button (⋯) next to the project name
- [ ] Click the 3-dot button
- [ ] Verify context menu appears with options:
  - [ ] Edit
  - [ ] Archive/Unarchive
  - [ ] Duplicate
  - [ ] Delete

### **Test 3: Edit Project**
- [ ] Click "Edit" from context menu
- [ ] Verify EditProjectModal opens
- [ ] Verify form is pre-populated with current project data
- [ ] Change project name
- [ ] Change description
- [ ] Change color
- [ ] Click "Save Changes"
- [ ] Verify project updates in the list
- [ ] Verify changes persist after page refresh

### **Test 4: Archive/Unarchive Project**
- [ ] Click 3-dot menu on a project
- [ ] Click "Archive"
- [ ] Verify project disappears from list (archived projects are hidden)
- [ ] Verify project is archived in database
- [ ] (Optional) Check backend to see `isArchived: true`
- [ ] To test unarchive, you may need to temporarily show archived projects

### **Test 5: Duplicate Project**
- [ ] Click 3-dot menu on a project
- [ ] Click "Duplicate"
- [ ] Verify new project appears with "(Copy)" suffix
- [ ] Verify folders are also duplicated
- [ ] Verify new project has same color and description

### **Test 6: Delete Project**
- [ ] Click 3-dot menu on a project
- [ ] Click "Delete"
- [ ] Verify DeleteConfirmationModal appears
- [ ] Verify modal shows:
  - [ ] Project name
  - [ ] Impact information (folder count)
  - [ ] Warning message
- [ ] Click "Cancel" - verify nothing happens
- [ ] Click "Delete" again
- [ ] Click "Delete" in confirmation modal
- [ ] Verify project is removed from list
- [ ] Verify project is deleted from database

### **Test 7: Folder 3-Dot Menu**
- [ ] Expand a project to see folders
- [ ] Hover over a folder
- [ ] Verify 3-dot button appears on hover (opacity transition)
- [ ] Click the 3-dot button
- [ ] Verify context menu appears with options:
  - [ ] Edit
  - [ ] Archive/Unarchive
  - [ ] Duplicate
  - [ ] Delete

### **Test 8: Edit Folder**
- [ ] Click "Edit" from folder context menu
- [ ] Verify EditFolderModal opens
- [ ] Verify form is pre-populated
- [ ] Change folder name
- [ ] Change description
- [ ] Change color
- [ ] Click "Save Changes"
- [ ] Verify folder updates in the list
- [ ] Verify changes persist

### **Test 9: Archive/Unarchive Folder**
- [ ] Click 3-dot menu on a folder
- [ ] Click "Archive"
- [ ] Verify folder disappears from list
- [ ] Verify folder is archived in database

### **Test 10: Duplicate Folder**
- [ ] Click 3-dot menu on a folder
- [ ] Click "Duplicate"
- [ ] Verify new folder appears with "(Copy)" suffix
- [ ] Verify new folder is in same project

### **Test 11: Delete Folder**
- [ ] Click 3-dot menu on a folder
- [ ] Click "Delete"
- [ ] Verify DeleteConfirmationModal appears
- [ ] Click "Delete" in confirmation
- [ ] Verify folder is removed from list

### **Test 12: Context Menu Positioning**
- [ ] Open context menu near top of screen
- [ ] Verify menu adjusts position to stay in viewport
- [ ] Open context menu near bottom of screen
- [ ] Verify menu adjusts position to stay in viewport
- [ ] Open context menu near right edge
- [ ] Verify menu adjusts position to stay in viewport

### **Test 13: Context Menu Interactions**
- [ ] Open context menu
- [ ] Click outside menu - verify it closes
- [ ] Open context menu
- [ ] Press Escape key - verify it closes
- [ ] Open context menu
- [ ] Click on a menu item - verify it closes after action

### **Test 14: Non-Admin User**
- [ ] Logout
- [ ] Login with non-admin user:
  - **Email**: `assignee@example.com`
  - **Password**: `password`
- [ ] Navigate to Workspaces section
- [ ] Verify 3-dot buttons are NOT visible (admin only)
- [ ] Verify you can still select projects/folders

### **Test 15: Error Handling**
- [ ] Try to edit a project with invalid data (empty name)
- [ ] Verify error message appears
- [ ] Try to delete a project while offline (disable network)
- [ ] Verify error handling works gracefully

---

## 🐛 Common Issues & Troubleshooting

### Issue: 3-dot menu not appearing
**Solution:**
- Verify you're logged in as admin
- Check browser console for errors
- Verify `isAdmin` check is working: `user?.role === 'admin'`

### Issue: Context menu appears in wrong position
**Solution:**
- Check browser console for errors
- Verify `position` state is being set correctly
- Check if there are CSS conflicts

### Issue: Modals not opening
**Solution:**
- Check browser console for errors
- Verify modal state is being set correctly
- Check if z-index conflicts exist

### Issue: Changes not persisting
**Solution:**
- Check backend logs for API errors
- Verify API endpoints are correct
- Check network tab in browser DevTools

### Issue: Delete confirmation not showing
**Solution:**
- Verify `DeleteConfirmationModal` is imported
- Check if modal state is being set
- Verify impact info is being calculated

---

## 🔍 Debugging Tips

### Check Browser Console
Open DevTools (F12) and look for:
- JavaScript errors
- Network request failures
- React component warnings

### Check Network Tab
- Verify API calls are being made
- Check response status codes
- Inspect request/response payloads

### Check React DevTools
- Inspect component state
- Verify props are being passed correctly
- Check if modals are rendering

### Check Backend Logs
- Look for API endpoint hits
- Check for database errors
- Verify authentication is working

---

## 📝 Test Data Setup

If you need test data:

1. **Create Projects:**
   - Use "New Project" button in sidebar
   - Create 2-3 projects with different colors

2. **Create Folders:**
   - Expand a project
   - Click "+" button to create folders
   - Create 2-3 folders per project

3. **Verify Data:**
   - Check projects appear in list
   - Check folders appear under projects
   - Verify colors are displayed

---

## ✅ Success Criteria

All tests should pass:
- ✅ 3-dot menu appears for projects and folders (admin only)
- ✅ Context menu opens and closes correctly
- ✅ All menu actions work (Edit, Archive, Duplicate, Delete)
- ✅ Modals open and close correctly
- ✅ Form validation works
- ✅ Changes persist after refresh
- ✅ Error handling works gracefully
- ✅ Non-admin users don't see 3-dot buttons

---

## 🎯 Next Steps After Testing

Once all tests pass:
1. ✅ Phase 2 is complete
2. → Move to Phase 3: Grant Access UI
3. → Move to Phase 4: Complete Notification System
4. → Move to Phase 5: Integration & Polish

---

## 📞 Need Help?

If you encounter issues:
1. Check browser console for errors
2. Check backend logs
3. Verify API endpoints are working
4. Review the implementation code
5. Check network requests in DevTools

