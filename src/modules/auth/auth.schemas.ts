import { z } from 'zod';

export const registerSchema = z.object({
  body: z.object({
    fullName: z.string().trim().min(2).max(80),
    email: z.string().trim().toLowerCase().email(),
    password: z.string().min(8).max(72).regex(/[A-Z]/, 'Password must include an uppercase letter.').regex(/[a-z]/, 'Password must include a lowercase letter.').regex(/[0-9]/, 'Password must include a number.'),
    studentId: z.string().trim().min(4).max(30).toUpperCase().optional(),
    phone: z.string().trim().regex(/^\+?[1-9]\d{7,14}$/).optional()
  })
});

export const loginSchema = z.object({ body: z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1).max(72) }) });
export const refreshSchema = z.object({ body: z.object({ refreshToken: z.string().min(1) }) });
export const oneTimeCodeSchema = z.object({ body: z.object({ code: z.string().regex(/^\d{6}$/, 'Enter the six-digit code.') }) });
export const passwordResetRequestSchema = z.object({ body: z.object({ email: z.string().trim().toLowerCase().email() }) });
export const passwordResetSchema = z.object({ body: z.object({ email: z.string().trim().toLowerCase().email(), code: z.string().regex(/^\d{6}$/), password: z.string().min(8).max(72).regex(/[A-Z]/, 'Password must include an uppercase letter.').regex(/[a-z]/, 'Password must include a lowercase letter.').regex(/[0-9]/, 'Password must include a number.') }) });
