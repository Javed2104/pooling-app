import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import type { RequestHandler } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import { UserRole } from '@prisma/client';
import { env } from '../../config/env.js';
import { writeAuditLog } from '../../lib/audit.js';
import { prisma } from '../../lib/prisma.js';
import { createOneTimeCode, hashSecret } from '../../lib/security.js';
import { requireAuth, signAccessToken, signRefreshToken } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { sendEmailVerificationCode, sendPasswordResetCode } from '../../services/email.service.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { ApiError } from '../../utils/ApiError.js';
import { loginSchema, oneTimeCodeSchema, passwordResetRequestSchema, passwordResetSchema, refreshSchema, registerSchema } from './auth.schemas.js';

export const authRouter = Router();

const noRateLimit: RequestHandler = (_req, _res, next) => next();
const sensitiveAuthLimiter = env.NODE_ENV === 'production'
  ? rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false })
  : noRateLimit;

type TokenUser = { id: string; role: UserRole };
type RefreshPayload = { sub: string; role: UserRole; sid: string; type: 'refresh' };

function clientDetails(req: { get(name: string): string | undefined; ip?: string }) {
  return { userAgent: req.get('user-agent')?.slice(0, 500), ipAddress: req.ip?.slice(0, 64) };
}

async function issueTokens(user: TokenUser, req: { get(name: string): string | undefined; ip?: string }) {
  const sessionId = randomUUID();
  const refreshToken = signRefreshToken(user.id, user.role, sessionId);
  await prisma.refreshSession.create({
    data: {
      id: sessionId,
      userId: user.id,
      tokenHash: hashSecret(refreshToken),
      expiresAt: new Date(Date.now() + env.REFRESH_SESSION_DAYS * 24 * 60 * 60 * 1000),
      ...clientDetails(req),
    },
  });
  return { accessToken: signAccessToken(user.id, user.role), refreshToken };
}

function getCooldownRemainingSeconds(createdAt: Date) {
  const elapsedSeconds = Math.floor((Date.now() - createdAt.getTime()) / 1000);
  return Math.max(0, env.EMAIL_OTP_COOLDOWN_SECONDS - elapsedSeconds);
}

async function createAndSendVerificationCode(userId: string, email: string, enforceCooldown: boolean) {
  if (enforceCooldown) {
    const latest = await prisma.emailVerificationCode.findFirst({
      where: { userId, consumedAt: null },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true },
    });
    if (latest) {
      const remaining = getCooldownRemainingSeconds(latest.createdAt);
      if (remaining > 0) {
        throw new ApiError(429, `Please wait ${remaining} seconds before requesting another verification code.`);
      }
    }
  }

  const code = createOneTimeCode();
  await prisma.emailVerificationCode.deleteMany({ where: { userId, consumedAt: null } });
  await prisma.emailVerificationCode.create({
    data: { userId, codeHash: hashSecret(code), expiresAt: new Date(Date.now() + env.OTP_EXPIRES_MINUTES * 60_000) },
  });
  await sendEmailVerificationCode(email, code);
}

authRouter.post('/register', sensitiveAuthLimiter, validate(registerSchema), asyncHandler(async (req, res) => {
  const { fullName, email, password, studentId, phone } = req.body;
  const memberId = studentId ?? `RM-${randomUUID().replaceAll('-', '').slice(0, 10).toUpperCase()}`;
  const existing = await prisma.user.findFirst({ where: { OR: [{ email }, { studentId: memberId }] } });
  if (existing) throw new ApiError(409, 'An account with this email or RideMate member ID already exists.');
  const user = await prisma.user.create({
    data: { fullName, email, studentId: memberId, phone, passwordHash: await bcrypt.hash(password, 12), role: UserRole.STUDENT },
    select: { id: true, fullName: true, email: true, studentId: true, role: true, isEmailVerified: true },
  });

  let verificationEmailSent = true;
  try {
    await createAndSendVerificationCode(user.id, user.email, false);
  } catch (error) {
    verificationEmailSent = false;
    console.error('Failed to send initial verification email:', error);
  }

  void writeAuditLog({ actorId: user.id, action: 'AUTH_REGISTERED', target: user.id });
  res.status(201).json({
    user,
    verificationRequired: true,
    verificationEmailSent,
    ...(await issueTokens(user, req)),
  });
}));

authRouter.post('/login', sensitiveAuthLimiter, validate(loginSchema), asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) throw new ApiError(401, 'Email or password is incorrect.');
  if (!user.isActive) throw new ApiError(403, 'This account has been deactivated.');
  void writeAuditLog({ actorId: user.id, action: 'AUTH_LOGGED_IN', target: user.id });
  res.json({
    user: { id: user.id, fullName: user.fullName, email: user.email, studentId: user.studentId, role: user.role, isEmailVerified: user.isEmailVerified },
    verificationRequired: !user.isEmailVerified,
    ...(await issueTokens(user, req)),
  });
}));

authRouter.post('/refresh', validate(refreshSchema), asyncHandler(async (req, res) => {
  let payload: RefreshPayload;
  try {
    payload = jwt.verify(req.body.refreshToken, env.JWT_REFRESH_SECRET) as RefreshPayload;
    if (payload.type !== 'refresh' || !payload.sid) throw new Error('Wrong token');
  } catch { throw new ApiError(401, 'Your refresh token is invalid or expired.'); }

  const session = await prisma.refreshSession.findUnique({ where: { tokenHash: hashSecret(req.body.refreshToken) }, include: { user: { select: { id: true, role: true, isActive: true } } } });
  if (!session || session.id !== payload.sid || session.userId !== payload.sub || session.revokedAt || session.expiresAt <= new Date() || !session.user.isActive) {
    throw new ApiError(401, 'Your refresh token is invalid or expired.');
  }
  const replaced = await prisma.refreshSession.updateMany({ where: { id: session.id, revokedAt: null }, data: { revokedAt: new Date() } });
  if (!replaced.count) throw new ApiError(401, 'Your refresh token has already been used.');
  res.json(await issueTokens(session.user, req));
}));

authRouter.post('/logout', requireAuth, validate(refreshSchema), asyncHandler(async (req, res) => {
  await prisma.refreshSession.updateMany({ where: { userId: req.auth!.userId, tokenHash: hashSecret(req.body.refreshToken), revokedAt: null }, data: { revokedAt: new Date() } });
  void writeAuditLog({ actorId: req.auth!.userId, action: 'AUTH_LOGGED_OUT', target: req.auth!.userId });
  res.status(204).send();
}));

authRouter.post('/email-verification/request', sensitiveAuthLimiter, requireAuth, asyncHandler(async (req, res) => {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: req.auth!.userId }, select: { id: true, email: true, isEmailVerified: true } });
  if (user.isEmailVerified) return res.json({ message: 'Your email is already verified.' });
  await createAndSendVerificationCode(user.id, user.email, true);
  res.status(202).json({ message: 'Verification code sent.', cooldownSeconds: env.EMAIL_OTP_COOLDOWN_SECONDS });
}));

authRouter.post('/email-verification/confirm', sensitiveAuthLimiter, requireAuth, validate(oneTimeCodeSchema), asyncHandler(async (req, res) => {
  const userId = req.auth!.userId;
  const activeCode = await prisma.emailVerificationCode.findFirst({
    where: { userId, consumedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: 'desc' },
  });
  if (!activeCode) throw new ApiError(422, 'That verification code is invalid or expired.');

  if (activeCode.codeHash !== hashSecret(req.body.code)) {
    const nextAttempts = activeCode.failedAttempts + 1;
    const locked = nextAttempts >= env.EMAIL_OTP_MAX_ATTEMPTS;
    await prisma.emailVerificationCode.update({
      where: { id: activeCode.id },
      data: { failedAttempts: nextAttempts, ...(locked ? { consumedAt: new Date() } : {}) },
    });
    if (locked) {
      throw new ApiError(429, 'Too many incorrect attempts. Please request a new verification code.');
    }
    throw new ApiError(422, 'That verification code is invalid or expired.');
  }

  await prisma.$transaction([
    prisma.emailVerificationCode.update({ where: { id: activeCode.id }, data: { consumedAt: new Date() } }),
    prisma.emailVerificationCode.deleteMany({ where: { userId, id: { not: activeCode.id } } }),
    prisma.user.update({ where: { id: userId }, data: { isEmailVerified: true } }),
  ]);
  void writeAuditLog({ actorId: userId, action: 'EMAIL_VERIFIED', target: userId });
  res.json({ message: 'Email verified.' });
}));

authRouter.post('/password-reset/request', sensitiveAuthLimiter, validate(passwordResetRequestSchema), asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({ where: { email: req.body.email }, select: { id: true, email: true, isActive: true } });
  if (user && user.isActive) {
    const latest = await prisma.passwordResetCode.findFirst({
      where: { userId: user.id, consumedAt: null },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true },
    });
    const remaining = latest ? getCooldownRemainingSeconds(latest.createdAt) : 0;
    if (remaining === 0) {
      const code = createOneTimeCode();
      await prisma.passwordResetCode.deleteMany({ where: { userId: user.id, consumedAt: null } });
      await prisma.passwordResetCode.create({
        data: { userId: user.id, codeHash: hashSecret(code), expiresAt: new Date(Date.now() + env.PASSWORD_RESET_EXPIRES_MINUTES * 60_000) },
      });
      await sendPasswordResetCode(user.email, code);
    }
  }
  res.status(202).json({ message: 'If the account exists, a reset code has been sent.' });
}));

authRouter.post('/password-reset/confirm', sensitiveAuthLimiter, validate(passwordResetSchema), asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({ where: { email: req.body.email }, select: { id: true, isActive: true } });
  if (!user || !user.isActive) throw new ApiError(422, 'That reset request is invalid or expired.');

  const activeCode = await prisma.passwordResetCode.findFirst({
    where: { userId: user.id, consumedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: 'desc' },
  });
  if (!activeCode) throw new ApiError(422, 'That reset request is invalid or expired.');

  if (activeCode.codeHash !== hashSecret(req.body.code)) {
    const nextAttempts = activeCode.failedAttempts + 1;
    const locked = nextAttempts >= env.EMAIL_OTP_MAX_ATTEMPTS;
    await prisma.passwordResetCode.update({
      where: { id: activeCode.id },
      data: { failedAttempts: nextAttempts, ...(locked ? { consumedAt: new Date() } : {}) },
    });
    if (locked) {
      throw new ApiError(429, 'Too many incorrect attempts. Please request a new reset code.');
    }
    throw new ApiError(422, 'That reset request is invalid or expired.');
  }

  const passwordHash = await bcrypt.hash(req.body.password, 12);
  await prisma.$transaction([
    prisma.passwordResetCode.update({ where: { id: activeCode.id }, data: { consumedAt: new Date() } }),
    prisma.passwordResetCode.deleteMany({ where: { userId: user.id, id: { not: activeCode.id } } }),
    prisma.refreshSession.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } }),
    prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
  ]);
  void writeAuditLog({ actorId: user.id, action: 'PASSWORD_RESET', target: user.id });
  res.status(204).send();
}));
