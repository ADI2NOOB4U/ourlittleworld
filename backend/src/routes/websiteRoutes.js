import express, { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validateBody, createWebsiteSchema, updateWebsiteSchema } from '../middleware/validate.js';
import { upload } from '../controllers/mediaController.js';
import * as trackController from '../controllers/trackController.js';
import * as trackAssignmentController from '../controllers/trackAssignmentController.js';
import * as photoController from '../controllers/photoController.js';
import * as insightsController from '../controllers/insightsController.js';
import {
  create,
  duplicate,
  getOne,
  getPublic,
  listWebsites,
  publish,
  remove,
  sendInvitation,
  setGuestAccess,
  setPreviewPassword,
  unpublish,
  unlockPublic,
  update,
} from '../controllers/websiteController.js';

export const websiteRoutes = Router();
export const publicWebsiteRoutes = Router();

websiteRoutes.use(requireAuth);
websiteRoutes.get('/', listWebsites);
websiteRoutes.post('/', express.json({ limit: '4mb' }), validateBody(createWebsiteSchema), create);
websiteRoutes.get('/:id', getOne);
websiteRoutes.put('/:id', express.json({ limit: '4mb' }), validateBody(updateWebsiteSchema), update);
websiteRoutes.put('/:id/preview-password', setPreviewPassword);
websiteRoutes.put('/:id/guest-access', setGuestAccess);
websiteRoutes.post('/:id/invite', sendInvitation);
websiteRoutes.post('/:id/duplicate', duplicate);
websiteRoutes.post('/:id/media', express.json({ limit: '40mb' }), upload);
websiteRoutes.get('/:id/tracks', trackController.list);
websiteRoutes.post('/:id/tracks', trackController.create);
websiteRoutes.put('/:id/tracks/reorder', trackController.reorder);
websiteRoutes.get('/:id/tracks/:trackId', trackController.getOne);
websiteRoutes.patch('/:id/tracks/:trackId', trackController.update);
websiteRoutes.delete('/:id/tracks/:trackId', trackController.remove);
websiteRoutes.get('/:id/pages/:pageId/tracks', trackAssignmentController.list);
websiteRoutes.post('/:id/pages/:pageId/tracks', trackAssignmentController.assign);
websiteRoutes.put('/:id/pages/:pageId/tracks/reorder', trackAssignmentController.reorder);
websiteRoutes.delete('/:id/pages/:pageId/tracks/:trackId', trackAssignmentController.remove);
websiteRoutes.get('/:id/photos', photoController.list);
websiteRoutes.post('/:id/photos', photoController.create);
websiteRoutes.put('/:id/photos/reorder', photoController.reorder);
websiteRoutes.get('/:id/photos/:photoId', photoController.getOne);
websiteRoutes.patch('/:id/photos/:photoId', photoController.update);
websiteRoutes.delete('/:id/photos/:photoId', photoController.remove);
websiteRoutes.get('/:id/insights', insightsController.getOwnerInsights);
websiteRoutes.delete('/:id/replies/:replyId', insightsController.deleteOwnerReply);
websiteRoutes.post('/:id/publish', publish);
websiteRoutes.post('/:id/unpublish', unpublish);
websiteRoutes.delete('/:id', remove);

publicWebsiteRoutes.get('/:slug', getPublic);
publicWebsiteRoutes.post('/:slug/unlock', unlockPublic);
publicWebsiteRoutes.get('/:slug/tracks', trackController.listPublic);
publicWebsiteRoutes.get('/:slug/pages/:pageId/tracks', trackAssignmentController.listPublic);
publicWebsiteRoutes.get('/:slug/photos', photoController.listPublic);
publicWebsiteRoutes.post('/:slug/events', insightsController.submitPublicEvent);
publicWebsiteRoutes.post('/:slug/reactions', insightsController.submitPublicReaction);
publicWebsiteRoutes.post('/:slug/replies', insightsController.submitPublicReply);
