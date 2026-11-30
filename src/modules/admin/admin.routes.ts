import { Router } from 'express';
import { z } from 'zod';
import { CarVerificationStatus } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { ApiError } from '../../utils/ApiError.js';
import { writeAuditLog } from '../../lib/audit.js';

export const adminRouter = Router();
adminRouter.use(requireAuth, requireRole('ADMIN'));

adminRouter.get('/cars', validate(z.object({ query: z.object({ status: z.enum(['PENDING', 'UNVERIFIED', 'VERIFIED', 'REJECTED']).default('PENDING') }) })), asyncHandler(async (req, res) => {
  const cars = await prisma.car.findMany({ where: { verificationStatus: req.query.status as CarVerificationStatus }, include: { owner: { select: { id: true, fullName: true, email: true, studentId: true, isEmailVerified: true } } }, orderBy: { updatedAt: 'asc' } });
  res.json({ cars });
}));

adminRouter.patch('/cars/:carId/verification', validate(z.object({ params: z.object({ carId: z.string().min(1) }), body: z.object({ status: z.enum(['VERIFIED', 'REJECTED']), note: z.string().trim().max(500).optional() }) })), asyncHandler(async (req, res) => {
  const car = await prisma.car.findUnique({ where: { id: req.params.carId as string }, select: { id: true } });
  if (!car) throw new ApiError(404, 'Vehicle not found.');
  const verified = req.body.status === 'VERIFIED';
  const updated = await prisma.car.update({ where: { id: car.id }, data: { verificationStatus: req.body.status, verificationNote: req.body.note ?? null, verifiedAt: verified ? new Date() : null } });
  void writeAuditLog({ actorId: req.auth!.userId, action: `CAR_${req.body.status}`, target: car.id });
  res.json({ car: updated });
}));

adminRouter.get('/reports', asyncHandler(async (_req, res) => {
  const reports = await prisma.report.findMany({ include: { reporter: { select: { id: true, fullName: true, email: true } }, reportedUser: { select: { id: true, fullName: true, email: true } }, ride: { select: { id: true, pickupLocation: true, departureTime: true } } }, orderBy: { createdAt: 'desc' }, take: 100 });
  res.json({ reports });
}));

adminRouter.patch('/reports/:reportId', validate(z.object({ params: z.object({ reportId: z.string().min(1) }), body: z.object({ status: z.enum(['OPEN', 'UNDER_REVIEW', 'RESOLVED', 'DISMISSED']), resolutionNote: z.string().trim().max(2_000).optional() }) })), asyncHandler(async (req, res) => {
  const existing = await prisma.report.findUnique({ where: { id: req.params.reportId as string }, select: { id: true } });
  if (!existing) throw new ApiError(404, 'Report not found.');
  const report = await prisma.report.update({ where: { id: existing.id }, data: { status: req.body.status, resolutionNote: req.body.resolutionNote ?? null } });
  void writeAuditLog({ actorId: req.auth!.userId, action: `REPORT_${req.body.status}`, target: report.id });
  res.json({ report });
}));

adminRouter.get('/audit-logs', asyncHandler(async (_req, res) => {
  const logs = await prisma.auditLog.findMany({ include: { actor: { select: { id: true, fullName: true, email: true } } }, orderBy: { createdAt: 'desc' }, take: 200 });
  res.json({ logs });
}));
