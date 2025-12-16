# Pending Issues Summary

## ✅ **FIXED ISSUES (First 4 - Already Committed)**

1. **✅ Calendar Issue** - Fixed date normalization in both frontend and backend to handle timezone conversions properly
2. **✅ Department Option** - Added department dropdown in user creation/update forms
3. **✅ Task Summary** - Task summary is now visible to users
4. **✅ Attachment Limit** - Implemented 2MB file size limit with proper validation

---

## ⚠️ **REMAINING ISSUES (6 Issues to Fix)**

### **Issue #5: Forwarding Logic (Waiting On Bucket)**
**Status:** ✅ **ALREADY IMPLEMENTED CORRECTLY**

**Current Implementation:**
- `getWaitingOnTasks` in `backend/src/controllers/taskController.ts` (lines 1088-1139)
- Correctly shows tasks that user forwarded, even if admin forwarded them to someone else
- Filters out only completed/rejected tasks
- **No changes needed** - implementation is correct

---

### **Issue #6: 360-Degree Approval Algorithm**
**Status:** ✅ **ALREADY IMPLEMENTED CORRECTLY**

**Current Implementation:**
- `buildBackwardQueue` in `backend/src/services/approvalEngine.ts` (lines 49-96)
- Always includes task creator at the end of approval chain
- Ensures tasks return to creator for final approval
- **No changes needed** - implementation is correct

---

### **Issue #7: Approval Bucket Numbers Not Updating**
**Status:** ⚠️ **NEEDS FRONTEND FIX**

**Problem:**
- Backend supports `?all=true` query parameter to get all approvals (pending/approved/rejected)
- Frontend `ApprovalBucket.tsx` correctly fetches with `all=true` and calculates counts
- However, counts may not update in real-time after approval/rejection actions

**Current Implementation:**
- Backend: `getApprovalBucket` supports `all=true` query param ✅
- Frontend: `ApprovalBucket.tsx` calculates counts from filtered data ✅
- **Potential Issue:** Counts may not refresh after actions

**Fix Needed:**
- Ensure `fetchApprovals()` is called after approve/reject actions
- Verify counts update correctly in filter tabs

---

### **Issue #8: Flags Not Reflecting in List View**
**Status:** ✅ **ALREADY IMPLEMENTED**

**Current Implementation:**
- Flags are displayed in mobile card view (lines 417-422 in `TasksListView.tsx`)
- Flags are displayed in table view via `TaskRow.tsx`
- **No changes needed** - implementation exists

**Note:** If flags still not showing, check:
1. Backend returns `flag` field in task response
2. Flag data is properly mapped in frontend

---

### **Issue #9: Task List Background Width Inconsistency**
**Status:** 🔧 **FIXING NOW**

**Problem:**
- Table header has `width: 'max-content'` but rows don't
- Causes inconsistent horizontal scrolling

**Fix:**
- Added `width: 'max-content'` to `TaskRow.tsx` style (line 255)
- This ensures consistent width behavior between header and rows

---

### **Issue #10: Task Recurring Algorithm**
**Status:** ❌ **NOT IMPLEMENTED**

**Current State:**
- Database schema has `recurrenceType` and `recurrenceRule` fields in `Task` model
- No backend logic to create recurring tasks
- No cron job or scheduled task system

**What's Needed:**
1. **Backend Implementation:**
   - Create a scheduled job (cron) to check for recurring tasks
   - Parse `recurrenceRule` (e.g., "daily", "weekly", "monthly")
   - Create new task instances based on recurrence pattern
   - Update original task's `nextRecurrenceDate` or similar

2. **Frontend Implementation:**
   - Add recurrence options in task creation form
   - Display recurrence info in task details

**Recommendation:**
- Use a library like `node-cron` or `node-schedule` for scheduling
- Create a separate service file `recurringTaskService.ts`
- Run as a background process or scheduled job

---

## 📋 **SUMMARY**

| Issue | Status | Action Required |
|-------|--------|----------------|
| #5: Forwarding Logic | ✅ Fixed | None |
| #6: 360-Degree Approval | ✅ Fixed | None |
| #7: Approval Bucket Numbers | ⚠️ Partial | Verify refresh after actions |
| #8: Flags in List View | ✅ Fixed | Verify data flow |
| #9: Task List Width | 🔧 Fixing | Add width: max-content to rows |
| #10: Recurring Tasks | ❌ Not Implemented | Full implementation needed |

---

## 🎯 **NEXT STEPS**

1. **Fix Issue #9** - Task list width (in progress)
2. **Verify Issue #7** - Test approval bucket count updates
3. **Verify Issue #8** - Test flag display in list view
4. **Plan Issue #10** - Design and implement recurring task system

