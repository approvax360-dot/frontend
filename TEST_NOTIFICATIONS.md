# Testing Notification Panel

## Quick Start

### 1. Start Backend Server
```bash
cd backend
npm run dev
```
Server should start on `http://localhost:3001`

### 2. Start Frontend Server
```bash
cd frontend
npm run dev
```
Frontend should start on `http://localhost:5173` (or similar)

### 3. Test Notification Panel

#### A. Visual Testing
1. Open `http://localhost:5173` in your browser
2. Log in to your account
3. Look for the **bell icon** in the header (next to theme toggle)
4. Click the bell icon to open the notification panel

#### B. Test Animations
- **Bell Icon**: Should rotate slightly when panel opens
- **Badge**: Should show unread count with pulsing ring (if unread notifications exist)
- **Panel**: Should slide down and fade in smoothly
- **Notification Items**: Should appear with staggered animation
- **Hover Effects**: 
  - Icons should scale on hover
  - Delete button should appear and rotate on hover
  - Filters should scale on hover

#### C. Test Functionality
1. **Mark as Read**: Click a notification to mark it as read
2. **Delete**: Hover over a notification and click the X button
3. **Mark All Read**: Click "Mark all read" button in header
4. **Filter**: Switch between "All" and "Unread" tabs
5. **Navigation**: Click a notification with a link to navigate

### 4. Create Test Notifications (Backend API)

You can create test notifications using the backend API:

```bash
# Get your auth token from browser localStorage after login
# Then use it in the API calls below

# Create a test notification
curl -X POST http://localhost:3001/api/notifications \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "userId": "YOUR_USER_ID",
    "type": "task_assigned",
    "title": "Test Notification",
    "message": "This is a test notification to verify the panel works",
    "link": "/workspace"
  }'
```

Or use the notification service in backend code:

```typescript
import { createNotification } from './services/notificationService';

await createNotification({
  userId: 'user-id-here',
  type: 'task_assigned',
  title: 'Task Assigned',
  message: 'You have been assigned a new task',
  link: '/tasks/123',
});
```

### 5. Expected Behavior

✅ **Bell Icon**
- Shows unread count badge (red circle with number)
- Pulsing ring animation when unread notifications exist
- Rotates when panel is open
- Badge bounces when count increases

✅ **Panel**
- Slides down smoothly (300ms)
- Fades in smoothly
- Positioned correctly below bell icon
- Closes on outside click

✅ **Notification Items**
- Staggered entrance animation (50ms delay each)
- Unread items have:
  - Left border indicator (pulsing)
  - Bold text
  - Highlighted background
- Icons scale on hover
- Delete button appears on hover with rotation
- Smooth slide-out when deleted

✅ **Filters**
- Active filter is highlighted and scaled
- Smooth transitions between filters
- Correctly filters notifications

✅ **Interactions**
- Click notification → marks as read + navigates
- Hover effects are smooth
- All buttons have scale animations
- Loading spinner appears when fetching

### 6. Troubleshooting

**Panel not appearing?**
- Check browser console for errors
- Verify backend is running on port 3001
- Check API calls in Network tab

**No notifications showing?**
- Check if you're logged in
- Verify backend notification endpoints are working
- Check browser console for API errors

**Animations not working?**
- Check if CSS is loading properly
- Verify Tailwind CSS is configured
- Check browser DevTools for CSS errors

**Badge not updating?**
- Check if polling is working (every 30 seconds)
- Verify unread count API endpoint
- Check browser console for errors

### 7. Test Checklist

- [ ] Bell icon appears in header
- [ ] Badge shows correct unread count
- [ ] Panel opens/closes smoothly
- [ ] Notifications load and display
- [ ] Staggered animation works
- [ ] Mark as read works
- [ ] Delete notification works
- [ ] Mark all read works
- [ ] Filters work correctly
- [ ] Navigation works on click
- [ ] Hover effects work
- [ ] Dark mode works
- [ ] Mobile responsive (if applicable)

## API Endpoints to Test

- `GET /api/notifications` - Get all notifications
- `GET /api/notifications/unread` - Get unread count
- `PUT /api/notifications/:id/read` - Mark as read
- `PUT /api/notifications/read-all` - Mark all as read
- `DELETE /api/notifications/:id` - Delete notification

