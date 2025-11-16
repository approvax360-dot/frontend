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
  updateTaskStatus,
  getApprovalBucket,
  addComment,
  getResubmissionTasks,
  resubmitTask,
} from '../controllers/taskController';

const router = Router();

// All routes require authentication
router.use(authenticate);

router.get('/approval/bucket', getApprovalBucket);
router.get('/resubmission', getResubmissionTasks);
router.get('/', getTasks);
router.get('/:id', getTaskById);
router.post('/', createTask);
router.patch('/:id/status', updateTaskStatus);
router.post('/:id/forward', forwardTask);
router.post('/:id/complete', completeTask);
router.post('/:id/approve', approveTask);
router.post('/:id/reject', rejectTask);
router.post('/:id/resubmit', resubmitTask);
router.post('/:id/comments', addComment);

export default router;
