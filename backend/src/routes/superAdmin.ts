import express from 'express';
import { authenticate, requireSuperAdmin } from '../middleware/auth';
import {
  getAllOrganizations,
  getOrganizationById,
  createOrganization,
  updateOrganization,
  suspendOrganization,
  activateOrganization,
  updateOrganizationFeatures,
} from '../controllers/superAdminController';
import {
  getSuperAdminAnalytics,
  getOrganizationAnalytics,
} from '../controllers/analyticsController';

const router = express.Router();

// All routes require super admin access
router.use(authenticate);
router.use(requireSuperAdmin);

router.get('/organizations', getAllOrganizations);
router.get('/organizations/:id', getOrganizationById);
router.post('/organizations', createOrganization);
router.put('/organizations/:id', updateOrganization);
router.post('/organizations/:id/suspend', suspendOrganization);
router.post('/organizations/:id/activate', activateOrganization);
router.put('/organizations/:id/features', updateOrganizationFeatures);

// Analytics routes
router.get('/analytics', getSuperAdminAnalytics);
router.get('/organizations/:id/analytics', getOrganizationAnalytics);

export default router;

