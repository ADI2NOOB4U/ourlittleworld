import { Router } from 'express';
import {
  csrfToken, register, login, logout, me, deleteAccount, verifyEmail, resendVerification,
  correctVerificationEmail, forgotPassword, resetPassword, googleAuth, linkGoogle,
  devVerification, devPasswordReset, googleConfig, turnstileConfig,
} from '../controllers/authController.js';
import {
  validateBody, registerSchema, loginSchema, verifyEmailSchema,
  resendVerificationSchema, forgotPasswordSchema, resetPasswordSchema, googleAuthSchema,
} from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { requireTurnstile } from '../middleware/turnstile.js';

export const authRoutes = Router();

authRoutes.get('/google/config', googleConfig);
authRoutes.get('/turnstile/config', turnstileConfig);
authRoutes.get('/csrf', csrfToken);
authRoutes.post('/register', requireTurnstile, validateBody(registerSchema), register);
authRoutes.post('/login', requireTurnstile, validateBody(loginSchema), login);
authRoutes.post('/verify-email', validateBody(verifyEmailSchema), verifyEmail);
authRoutes.post('/resend-verification', requireTurnstile, validateBody(resendVerificationSchema), resendVerification);
authRoutes.post('/verification-email', requireAuth, requireTurnstile, validateBody(resendVerificationSchema), correctVerificationEmail);
authRoutes.post('/forgot-password', requireTurnstile, validateBody(forgotPasswordSchema), forgotPassword);
authRoutes.post('/reset-password', requireTurnstile, validateBody(resetPasswordSchema), resetPassword);
authRoutes.post('/google', validateBody(googleAuthSchema), googleAuth);
authRoutes.post('/google/link', requireAuth, validateBody(googleAuthSchema), linkGoogle);
if (process.env.NODE_ENV !== 'production' && process.env.NODE_ENV === 'development' && process.env.LOCAL_TEST_MODE === 'isolated') {
  authRoutes.get('/dev/verification/:email', devVerification);
  authRoutes.get('/dev/password-reset/:email', devPasswordReset);
}
authRoutes.post('/logout', requireAuth, logout);
authRoutes.get('/me', requireAuth, me);
authRoutes.delete('/me', requireAuth, deleteAccount);
