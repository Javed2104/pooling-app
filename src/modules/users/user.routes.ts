import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';

export const userRouter = Router();
userRouter.use(requireAuth);

userRouter.get('/me', asyncHandler(async (req, res) => {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: req.auth!.userId },
    select: { id: true, fullName: true, email: true, studentId: true, phone: true, role: true, isEmailVerified: true, createdAt: true, car: true }
  });
  res.json({ user });
}));

const updateSchema = z.object({ body: z.object({ fullName: z.string().trim().min(2).max(80).optional(), phone: z.string().trim().regex(/^\+?[1-9]\d{7,14}$/).nullable().optional() }) });
userRouter.patch('/me', validate(updateSchema), asyncHandler(async (req, res) => {
  const user = await prisma.user.update({
    where: { id: req.auth!.userId }, data: req.body,
    select: { id: true, fullName: true, email: true, studentId: true, phone: true, role: true }
  });
  res.json({ user });
}));
