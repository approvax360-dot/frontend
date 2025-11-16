import express from 'express';
import {
  getPersonalTasks,
  createPersonalTask,
  updatePersonalTask,
  deletePersonalTask,
} from '../controllers/personalTaskController';
import { authenticate } from '../middleware/auth';

const router = express.Router();

// All personal task routes require authentication
router.use(authenticate);

router.route('/').get(getPersonalTasks).post(createPersonalTask);
router.route('/:id').put(updatePersonalTask).delete(deletePersonalTask);

export default router;
