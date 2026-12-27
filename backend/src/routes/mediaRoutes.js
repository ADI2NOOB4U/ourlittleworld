import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { getPrivate, getPublic, remove, upload } from '../controllers/mediaController.js';

export const mediaRoutes = Router();
export const publicMediaRoutes = Router();

mediaRoutes.use(requireAuth);
mediaRoutes.get('/:mediaId', getPrivate);
mediaRoutes.delete('/:mediaId', remove);

publicMediaRoutes.get('/:mediaId', getPublic);
