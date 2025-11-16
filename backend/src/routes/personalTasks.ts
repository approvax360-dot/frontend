import express from 'express';
import {
  getPersonalTasks,
  createPersonalTask,
  updatePersonalTask,
  deletePersonalTask,
} from '../controllers/personalTaskController';
import { authenticate } from '../middleware/auth';

const router = express.Router();

// Test endpoint (no auth required) to verify route is registered
router.get('/test', (req, res) => {
  res.json({ 
    message: 'Personal tasks route is working!',
    timestamp: new Date().toISOString(),
    path: req.path,
    method: req.method
  });
});

// Debug middleware to log all requests
router.use((req, res, next) => {
  console.log(`[PersonalTasks] ${req.method} ${req.path}`, {
    body: req.body,
    query: req.query,
    params: req.params,
  });
  next();
});

// All personal task routes require authentication
router.use(authenticate);

router.route('/').get(getPersonalTasks).post(createPersonalTask);
router.route('/:id').put(updatePersonalTask).delete(deletePersonalTask);

export default router;
