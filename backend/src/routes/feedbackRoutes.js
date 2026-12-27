import { Router } from 'express';
import { submitFeedback } from '../controllers/feedbackController.js';
import { validateBody, feedbackSchema } from '../middleware/validate.js';
import { requireTurnstile } from '../middleware/turnstile.js';

export const feedbackRoutes = Router();

feedbackRoutes.post('/', requireTurnstile, validateBody(feedbackSchema), submitFeedback);
