# Subtask Review System - Frontend Implementation Guide

## Overview
The frontend now supports individual subtask review workflow where task owners can approve or request changes on each subtask independently.

## New Components

### 1. `subtaskReviewApi.ts`
Location: `src/services/subtaskReviewApi.ts`

API service for subtask review operations:
- `submitSubtaskForReview(subtaskId)` - Submit for review
- `approveSubtask(subtaskId, comments?)` - Approve subtask
- `requestSubtaskChanges(subtaskId, comments)` - Request changes
- `getPendingReviewSubtasks()` - Get all pending review subtasks
- `getReviewStatusBadge(reviewStatus)` - Get badge styling

### 2. `SubtaskReviewBadge.tsx`
Location: `src/components/subtasks/SubtaskReviewBadge.tsx`

Displays review status with colored badges:
- **Not Submitted**: Gray
- **Pending Review**: Orange ⏳
- **Approved**: Green ✓
- **Revision Needed**: Red ⚠

Usage:
```tsx
<SubtaskReviewBadge reviewStatus={subtask.reviewStatus} />
```

### 3. `SubtaskReviewActions.tsx`
Location: `src/components/subtasks/SubtaskReviewActions.tsx`

Review action buttons for task owners:
- **Approve** button - Approves the subtask
- **Request Changes** button - Opens feedback form

Usage:
```tsx
<SubtaskReviewActions
  subtaskId={subtask.id}
  subtaskTitle={subtask.title}
  onReviewComplete={() => {
    // Refresh data
    fetchSubtask();
  }}
/>
```

### 4. `SubtaskReviewHistory.tsx`
Location: `src/components/subtasks/SubtaskReviewHistory.tsx`

Displays timeline of review actions:
- Submissions
- Approvals
- Change requests with comments
- Revision numbers

Usage:
```tsx
<SubtaskReviewHistory reviewHistory={subtask.reviewHistory} />
```

## Updated Pages

### SubtaskDetailPage.tsx
Added review status section that shows:
1. **Review Status Badge** - Current review status
2. **Review Actions** (for task owner) - Approve/Request Changes buttons
3. **Review Feedback** - Shows approval or change request details
4. **Review History** - Timeline of all review actions

The review section appears when:
- Subtask status is `completed`
- Parent task requires approval
- User is the task owner (for action buttons)

## Review Status Flow

```
┌─────────────────────────────────────────────────────────┐
│ ASSIGNEE COMPLETES SUBTASK                              │
│ Status: completed                                        │
│ Review Status: pending_review (auto)                    │
│ → Badge: Orange "Pending Review" ⏳                     │
└─────────────────────────────────────────────────────────┘
                         ↓
┌─────────────────────────────────────────────────────────┐
│ TASK OWNER SEES REVIEW ACTIONS                          │
│ → "Approve" button                                       │
│ → "Request Changes" button                              │
└─────────────────────────────────────────────────────────┘
                         ↓
                    ↙        ↘
┌───────────────────────┐  ┌───────────────────────────┐
│ APPROVED              │  │ CHANGES REQUESTED         │
│ Badge: Green ✓        │  │ Badge: Red ⚠              │
│ Shows: Approver name  │  │ Shows: Feedback text      │
│        Approval date   │  │        Revision number    │
│        Comments (opt)  │  │ Subtask → in_progress    │
└───────────────────────┘  └───────────────────────────┘
```

## UI States

### For Subtask Assignee
- **Not Submitted**: No review section shown
- **Pending Review**: Orange badge, "Waiting for review"
- **Approved**: Green success message with approver info
- **Revision Needed**: Orange warning with feedback to address

### For Task Owner
- **Pending Review**: Review action buttons shown
- **Approved**: Green info box showing who approved
- **Revision Needed**: Disabled buttons, waiting for resubmission

## Integration Points

### 1. Subtask Completion
When marking a subtask as completed:
- Backend automatically sets `reviewStatus` to `pending_review`
- Frontend shows orange "Pending Review" badge
- Task owner gets notification

### 2. Task Completion
When task owner tries to complete main task:
- Backend checks ALL subtasks are `approved`
- If not, returns error with list of unapproved subtasks
- Frontend shows error message with subtask titles

### 3. Notifications
Review actions trigger notifications:
- Subtask submitted → Notify task owner
- Subtask approved → Notify assignee
- Changes requested → Notify assignee with feedback

## Styling Guide

### Badge Colors (Dark Mode Compatible)
```tsx
not_submitted: 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
pending_review: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400'
approved: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
revision_needed: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
```

### Action Buttons
- **Approve**: Green button with checkmark icon
- **Request Changes**: Orange button with warning icon
- Both include loading states and disabled states

## Testing Checklist

- [ ] Subtask shows "Pending Review" badge when completed
- [ ] Task owner sees Approve/Request Changes buttons
- [ ] Approve button works and shows success message
- [ ] Request Changes requires comments
- [ ] Feedback is displayed to assignee
- [ ] Review history shows all actions
- [ ] Revision count increments correctly
- [ ] Task completion blocked until all approved
- [ ] Dark mode styling works correctly

## Next Steps (Not Yet Implemented)

1. **Task Detail Page Enhancements**
   - Add subtasks review dashboard
   - Show "X/Y Approved" progress
   - Quick review actions from task page

2. **Task List Updates**
   - Show review status in task rows
   - Add "Pending Review" task status
   - Filter by subtasks needing review

3. **Notifications UI**
   - Bell icon badge for pending reviews
   - Review request notifications
   - Approval notifications

4. **Bulk Actions**
   - Approve multiple subtasks at once
   - Batch review actions

## API Endpoints Used

```
POST   /api/subtasks/:id/submit-for-review
POST   /api/subtasks/:id/approve
POST   /api/subtasks/:id/request-changes  
GET    /api/subtasks/pending-review
```

## Type Definitions

```typescript
interface SubtaskWithReview {
  id: string;
  title: string;
  status: string;
  reviewStatus: 'not_submitted' | 'pending_review' | 'approved' | 'revision_needed';
  reviewedBy?: string;
  reviewedByUser?: { id: string; name: string; email: string; };
  reviewedAt?: string;
  reviewComments?: string;
  revisionCount: number;
  submittedForReviewAt?: string;
  reviewHistory: SubtaskReviewHistory[];
}

interface SubtaskReviewHistory {
  action: string;
  userId: string;
  userName: string;
  comments?: string;
  revisionNumber?: number;
  timestamp: string;
}
```
