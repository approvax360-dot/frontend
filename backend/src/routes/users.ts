import { Router } from 'express';
import { authenticate, requireRole } from '../middleware/auth';
import {
  getUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
} from '../controllers/userController';

const router = Router();

// All routes require authentication
router.use(authenticate);

// GET routes (read-only) - available to all authenticated users
router.get('/', getUsers);  // Anyone can view users for task assignment
router.get('/:id', getUserById);

// Write routes - admin only
router.post('/', requireRole(['admin']), createUser);
router.put('/:id', requireRole(['admin']), updateUser);
router.delete('/:id', requireRole(['admin']), deleteUser);

export default router;
