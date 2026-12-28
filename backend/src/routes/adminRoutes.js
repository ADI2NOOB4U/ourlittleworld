import { Router } from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import {
  getUsers,
  getUserSessions,
  revokeUserSessions,
  getLoginActivity,
  getAdminImages,
  getAdminMediaFile,
  deleteAdminMedia,
  triggerRetentionCleanup,
  getAuditLog,
} from '../controllers/adminController.js';

export const adminRoutes = Router();

adminRoutes.use(requireAuth, requireAdmin);
adminRoutes.get('/users', getUsers);
adminRoutes.get('/users/:userId/sessions', getUserSessions);
adminRoutes.post('/users/:userId/sessions/revoke', revokeUserSessions);
adminRoutes.get('/login-activity', getLoginActivity);
adminRoutes.get('/media', getAdminImages);
adminRoutes.get('/media/:mediaId/file', getAdminMediaFile);
adminRoutes.delete('/media/:mediaId', deleteAdminMedia);
adminRoutes.post('/media/cleanup-expired', triggerRetentionCleanup);
adminRoutes.get('/audit', getAuditLog);
