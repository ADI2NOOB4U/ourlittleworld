import { Router } from 'express';
import { csrfToken, register, login, logout, me } from '../controllers/authController.js';
import { validateBody, registerSchema, loginSchema } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';

export const authRoutes = Router();

authRoutes.get('/csrf', csrfToken);
authRoutes.post('/register', validateBody(registerSchema), register);
authRoutes.post('/login', validateBody(loginSchema), login);
authRoutes.post('/logout', requireAuth, logout);
authRoutes.get('/me', requireAuth, me);
