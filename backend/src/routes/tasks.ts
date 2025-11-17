import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import {
  createTask,
  getTasks,
  getTaskById,
  forwardTask,
  completeTask,
  approveTask,
  rejectTask,
  updateTask,
  updateTaskStatus,
  getApprovalBucket,
  addComment,
  getResubmissionTasks,
  resubmitTask,
  getTaskTimeline,
  getTaskApprovers,
  getTaskAttachments,
  getWaitingOnTasks,
} from '../controllers/taskController';

const router = Router();

// All routes require authentication
router.use(authenticate);

router.get('/approval/bucket', getApprovalBucket);
router.get('/resubmission', getResubmissionTasks);
router.get('/waiting-on', getWaitingOnTasks);
router.get('/', getTasks);
// Specific routes must come before /:id route
router.get('/:id/timeline', getTaskTimeline);
router.get('/:id/approvers', getTaskApprovers);
router.get('/:id/attachments', getTaskAttachments);
router.get('/:id', getTaskById);
router.post('/', createTask);
// PATCH routes - specific routes must come before general /:id route
router.patch('/:id/status', updateTaskStatus); // Status-specific update
router.patch('/:id', updateTask); // General task update (dates, assignee, etc.) - must be last
router.post('/:id/forward', forwardTask);
router.post('/:id/complete', completeTask);
router.post('/:id/approve', approveTask);
router.post('/:id/reject', rejectTask);
router.post('/:id/resubmit', resubmitTask);
router.post('/:id/comments', addComment);

export default router;
