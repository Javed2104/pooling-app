import 'dotenv/config';
import { z } from 'zod';

const optionalNonEmpty = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const emailFromPattern = /^([^<>@\s]+@[^<>@\s]+\.[^<>@\s]+|.+<[^<>@\s]+@[^<>@\s]+\.[^<>@\s]+>)$/;

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().url(),
  JWT_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  JWT_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('30d'),
  REFRESH_SESSION_DAYS: z.coerce.number().int().min(1).max(90).default(30),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(100),
  OTP_EXPIRES_MINUTES: z.coerce.number().int().min(5).max(30).default(10),
  EMAIL_OTP_COOLDOWN_SECONDS: z.coerce.number().int().min(10).max(300).default(60),
  EMAIL_OTP_MAX_ATTEMPTS: z.coerce.number().int().min(3).max(10).default(5),
  PASSWORD_RESET_EXPIRES_MINUTES: z.coerce.number().int().min(5).max(60).default(15),
  EMAIL_PROVIDER: z.enum(['console', 'resend']).default('console'),
  EMAIL_FROM: z.preprocess(
    optionalNonEmpty,
    z.string().trim().regex(emailFromPattern, 'EMAIL_FROM must be a valid email or "Name <email>".').optional(),
  ),
  RESEND_API_KEY: z.preprocess(optionalNonEmpty, z.string().trim().min(1).optional()),
  EXPO_PUSH_ENABLED: z.coerce.boolean().default(false),
}).superRefine((data, ctx) => {
  if (data.EMAIL_PROVIDER === 'resend') {
    if (!data.EMAIL_FROM) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['EMAIL_FROM'],
        message: 'EMAIL_FROM is required when EMAIL_PROVIDER=resend.',
      });
    }
    if (!data.RESEND_API_KEY) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['RESEND_API_KEY'],
        message: 'RESEND_API_KEY is required when EMAIL_PROVIDER=resend.',
      });
    }
  }
});

export const env = schema.parse(process.env);
