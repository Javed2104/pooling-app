import { Router } from 'express';
import { UserRole } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { ApiError } from '../../utils/ApiError.js';

export const carRouter = Router();
carRouter.use(requireAuth);

const carFields = z.object({
  make: z.string().trim().min(2).max(40),
  model: z.string().trim().min(1).max(40),
  color: z.string().trim().min(2).max(30),
  registrationNo: z.string().trim().toUpperCase().min(5).max(20).regex(/^[A-Z0-9 -]+$/),
  seatCapacity: z.number().int().min(2).max(9),
});

carRouter.get('/me', asyncHandler(async (req, res) => {
  const car = await prisma.car.findUnique({ where: { ownerId: req.auth!.userId } });
  res.json({ car });
}));

carRouter.put('/me', validate(z.object({ body: carFields })), asyncHandler(async (req, res) => {
  const car = await prisma.car.upsert({
    where: { ownerId: req.auth!.userId },
    update: { ...req.body, verificationStatus: 'UNVERIFIED', verifiedAt: null, verificationNote: null },
    create: { ...req.body, ownerId: req.auth!.userId, verificationStatus: 'UNVERIFIED' },
  });
  if (req.auth!.role === UserRole.STUDENT) {
    await prisma.user.update({ where: { id: req.auth!.userId }, data: { role: UserRole.BOTH } });
  }
  res.status(200).json({ car, message: 'Vehicle saved. Its details are self-listed by the owner.' });
}));

carRouter.post('/me/submit-verification', asyncHandler(async (req, res) => {
  const existing = await prisma.car.findUnique({ where: { ownerId: req.auth!.userId } });
  if (!existing) throw new ApiError(404, 'Add a vehicle before requesting verification.');
  if (existing.verificationStatus === 'VERIFIED') {
    return res.json({ car: existing, message: 'Your vehicle is already verified.' });
  }
  const car = await prisma.car.update({
    where: { id: existing.id },
    data: { verificationStatus: 'PENDING', verificationNote: null },
  });
  res.json({ car, message: 'Vehicle submitted for verification review.' });
}));

carRouter.delete('/me', asyncHandler(async (req, res) => {
  const existing = await prisma.car.findUnique({ where: { ownerId: req.auth!.userId }, select: { id: true } });
  if (!existing) throw new ApiError(404, 'No registered car found.');

  const activeRides = await prisma.ride.count({
    where: { carId: existing.id, status: { in: ['SCHEDULED', 'FULL'] } },
  });
  if (activeRides) throw new ApiError(409, 'Cancel or complete your active rides before removing your car.');

  const historicalRides = await prisma.ride.count({ where: { carId: existing.id } });
  if (historicalRides) {
    throw new ApiError(409, 'Cannot remove a vehicle that is linked to past rides. You can update its details instead.');
  }

  await prisma.car.delete({ where: { id: existing.id } });
  if (req.auth!.role !== UserRole.ADMIN) {
    await prisma.user.update({ where: { id: req.auth!.userId }, data: { role: UserRole.STUDENT } });
  }
  res.status(204).send();
}));
