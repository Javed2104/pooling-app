import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { UserRole } from '@prisma/client';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../utils/ApiError.js';

type TokenPayload = { sub: string; role: UserRole; type: 'access' | 'refresh' };

export function signAccessToken(userId: string, role: UserRole) {
  return jwt.sign({ sub: userId, role, type: 'access' }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'] });
}

export function signRefreshToken(userId: string, role: UserRole, sessionId: string) {
  return jwt.sign({ sub: userId, role, sid: sessionId, type: 'refresh' }, env.JWT_REFRESH_SECRET, { expiresIn: env.JWT_REFRESH_EXPIRES_IN as jwt.SignOptions['expiresIn'] });
}

export const requireAuth: RequestHandler = async (req, _res, next) => {
  const value = req.headers.authorization;
  if (!value?.startsWith('Bearer ')) return next(new ApiError(401, 'Authentication token is required.'));

  let payload: TokenPayload;
  try {
    payload = jwt.verify(value.slice(7), env.JWT_SECRET) as TokenPayload;
    if (payload.type !== 'access' || !payload.sub) throw new Error('Incorrect token type');
  } catch {
    return next(new ApiError(401, 'Your authentication token is invalid or expired.'));
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, role: true, isActive: true },
    });
    if (!user) return next(new ApiError(401, 'Your authentication token is invalid or expired.'));
    if (!user.isActive) return next(new ApiError(403, 'This account has been deactivated.'));

    req.auth = { userId: user.id, role: user.role };
    return next();
  } catch (error) {
    return next(error);
  }
};

export function requireRole(...roles: UserRole[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.auth || !roles.includes(req.auth.role)) return next(new ApiError(403, 'You do not have permission to perform this action.'));
    next();
  };
}
