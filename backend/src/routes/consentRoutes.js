import { Router } from 'express';
import {
  getCookieConsent,
  recordCookieConsent,
  clearCookieConsent,
} from '../controllers/consentController.js';

export const consentRoutes = Router();

consentRoutes.get('/cookies', getCookieConsent);
consentRoutes.post('/cookies', recordCookieConsent);
consentRoutes.delete('/cookies', clearCookieConsent);
