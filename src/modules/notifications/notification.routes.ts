import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';

export const notificationRouter = Router();
notificationRouter.use(requireAuth);

notificationRouter.get('/', asyncHandler(async (req, res) => {
  const notifications = await prisma.notification.findMany({ where: { userId: req.auth!.userId }, orderBy: { createdAt: 'desc' }, take: 50 });
  res.json({ notifications });
}));

notificationRouter.post('/device-tokens', validate(z.object({ body: z.object({ token: z.string().trim().min(10).max(300), platform: z.enum(['ios', 'android']) }) })), asyncHandler(async (req, res) => {
  const device = await prisma.deviceToken.upsert({ where: { token: req.body.token }, update: { userId: req.auth!.userId, platform: req.body.platform }, create: { userId: req.auth!.userId, token: req.body.token, platform: req.body.platform } });
  res.status(201).json({ device });
}));

notificationRouter.post('/:notificationId/read', validate(z.object({ params: z.object({ notificationId: z.string().min(1) }) })), asyncHandler(async (req, res) => {
  await prisma.notification.updateMany({ where: { id: req.params.notificationId as string, userId: req.auth!.userId }, data: { readAt: new Date() } });
  res.status(204).send();
}));
