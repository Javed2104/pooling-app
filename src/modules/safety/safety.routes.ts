import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { ApiError } from '../../utils/ApiError.js';

export const safetyRouter = Router();
safetyRouter.use(requireAuth);

const userIdSchema = z.object({ params: z.object({ userId: z.string().min(1) }) });

safetyRouter.get('/blocks', asyncHandler(async (req, res) => {
  const blocks = await prisma.userBlock.findMany({
    where: { blockerId: req.auth!.userId },
    include: { blocked: { select: { id: true, fullName: true, email: true } } },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ blocks });
}));

safetyRouter.post('/blocks', validate(z.object({ body: z.object({ userId: z.string().min(1) }) })), asyncHandler(async (req, res) => {
  const blockedId = req.body.userId as string;
  if (blockedId === req.auth!.userId) throw new ApiError(422, 'You cannot block yourself.');
  const user = await prisma.user.findUnique({ where: { id: blockedId }, select: { id: true } });
  if (!user) throw new ApiError(404, 'User not found.');
  const block = await prisma.userBlock.upsert({ where: { blockerId_blockedId: { blockerId: req.auth!.userId, blockedId } }, update: {}, create: { blockerId: req.auth!.userId, blockedId } });
  res.status(201).json({ block });
}));

safetyRouter.delete('/blocks/:userId', validate(userIdSchema), asyncHandler(async (req, res) => {
  await prisma.userBlock.deleteMany({ where: { blockerId: req.auth!.userId, blockedId: req.params.userId as string } });
  res.status(204).send();
}));

safetyRouter.post('/reports', validate(z.object({ body: z.object({ reportedUserId: z.string().min(1).optional(), rideId: z.string().min(1).optional(), category: z.enum(['SAFETY', 'HARASSMENT', 'NO_SHOW', 'PAYMENT', 'FRAUD', 'OTHER']), description: z.string().trim().min(10).max(2_000) }).refine((value) => value.reportedUserId || value.rideId, { message: 'Include the user or ride you are reporting.' }) })), asyncHandler(async (req, res) => {
  const { reportedUserId, rideId, category, description } = req.body;
  if (reportedUserId === req.auth!.userId) throw new ApiError(422, 'You cannot report yourself.');
  if (reportedUserId && !(await prisma.user.findUnique({ where: { id: reportedUserId }, select: { id: true } }))) throw new ApiError(404, 'Reported user not found.');
  if (rideId && !(await prisma.ride.findUnique({ where: { id: rideId }, select: { id: true } }))) throw new ApiError(404, 'Ride not found.');
  const report = await prisma.report.create({ data: { reporterId: req.auth!.userId, reportedUserId, rideId, category, description } });
  res.status(201).json({ report });
}));
