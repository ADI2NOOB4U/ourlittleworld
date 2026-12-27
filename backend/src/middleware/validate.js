import { z } from 'zod';

const emailSchema = z.string().trim().toLowerCase().email().max(255);
const passwordSchema = z.string()
  .min(12, 'Password must be at least 12 characters')
  .max(128)
  .regex(/[a-z]/, 'Password must include a lowercase letter')
  .regex(/[A-Z]/, 'Password must include an uppercase letter')
  .regex(/[0-9]/, 'Password must include a number')
  .regex(/[^A-Za-z0-9]/, 'Password must include a symbol');

export const registerSchema = z.object({
  username: z.string().trim().min(2).max(40).regex(/^[A-Za-z0-9 ._'-]+$/, 'Username contains unsupported characters'),
  email: emailSchema,
  password: passwordSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
});

export const verifyEmailSchema = z.object({
  email: emailSchema,
  code: z.string().regex(/^\d{6}$/),
}).strict();

const turnstileTokenField = z.string().max(2048).optional();

export const resendVerificationSchema = z.object({
  email: emailSchema,
  turnstileToken: turnstileTokenField,
}).strict();

export const forgotPasswordSchema = z.object({
  email: emailSchema,
  turnstileToken: turnstileTokenField,
}).strict();

export const resetPasswordSchema = z.object({
  token: z.string().min(20).max(256),
  password: passwordSchema,
  turnstileToken: turnstileTokenField,
}).strict();

export const googleAuthSchema = z.object({
  credential: z.string().min(20).max(4096),
}).strict();

export const createWebsiteSchema = z.object({
  title: z.string().trim().min(1).max(120).optional().default('Untitled website'),
  draftConfig: z.record(z.string(), z.any()).optional(),
}).strict();

export const updateWebsiteSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  draftConfig: z.record(z.string(), z.any()).optional(),
  expectedUpdatedAt: z.string().max(64).optional(),
}).strict().refine((value) => value.title !== undefined || value.draftConfig !== undefined, {
  message: 'Provide a title or draftConfig',
});

const cleanText = (value) => value
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
  .trim();

export const feedbackSchema = z.object({
  name: z.string().trim().max(80).transform(cleanText).optional().or(z.literal('')),
  email: z.string().trim().toLowerCase().email().max(255).optional().or(z.literal('')),
  category: z.enum(['General Feedback', 'Feature Suggestion', 'Bug Report', 'Design & Experience', 'Other']),
  turnstileToken: turnstileTokenField,
  message: z.string().transform(cleanText)
    .pipe(z.string().min(10, 'Please share at least 10 characters').max(3000, 'Message must be 3000 characters or fewer')),
  contactPermission: z.boolean().optional().default(false),
  website: z.string().max(200).optional().default(''),
}).strict();

export function validateBody(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Please check the submitted fields',
        fields: result.error.flatten().fieldErrors,
      });
    }
    req.validatedBody = result.data;
    next();
  };
}
