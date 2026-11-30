import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { RideStatus, TripDirection } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { ApiError } from '../../utils/ApiError.js';
import { getPagination, paginated } from '../../utils/pagination.js';
import { createRideSchema, listRideSchema, rideIdSchema, updateRideSchema } from './ride.schemas.js';

export const rideRouter = Router();
rideRouter.use(requireAuth);

const rideInclude = {
  driver: { select: { id: true, fullName: true, isEmailVerified: true } },
  car: { select: { make: true, model: true, color: true, seatCapacity: true } },
} as const;

export function getUtcDayWindow(date: Date, now: Date = new Date()) {
  const dayStart = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
  return { gte: dayStart > now ? dayStart : now, lt: dayEnd };
}

rideRouter.get('/', validate(listRideSchema), asyncHandler(async (req, res) => {
  const { pickup, date, minSeats, womenOnly, direction } = req.query as unknown as {
    pickup?: string;
    date?: Date;
    minSeats?: number;
    womenOnly?: boolean;
    direction?: TripDirection;
  };
  const { page, limit, skip } = getPagination(req.query as unknown as { page: number; limit: number });
  const userId = req.auth!.userId;
  const blocks = await prisma.userBlock.findMany({
    where: { OR: [{ blockerId: userId }, { blockedId: userId }] },
    select: { blockerId: true, blockedId: true },
  });
  const blockedDriverIds = blocks.map((b) => (b.blockerId === userId ? b.blockedId : b.blockerId));

  const now = new Date();
  const where = {
    status: RideStatus.SCHEDULED,
    departureTime: date ? getUtcDayWindow(date, now) : { gt: now },
    ...(blockedDriverIds.length ? { driverId: { notIn: blockedDriverIds } } : {}),
    ...(direction ? { tripDirection: direction } : {}),
    ...(pickup ? { pickupLocation: { contains: pickup, mode: 'insensitive' as const } } : {}),
    ...(minSeats ? { seatsAvailable: { gte: minSeats } } : {}),
    ...(womenOnly === undefined ? {} : { womenOnly }),
  };
  const [items, total] = await Promise.all([
    prisma.ride.findMany({ where, include: rideInclude, orderBy: { departureTime: 'asc' }, skip, take: limit }),
    prisma.ride.count({ where }),
  ]);
  res.json(paginated(items, total, page, limit));
}));

rideRouter.get('/mine', asyncHandler(async (req, res) => {
  const rides = await prisma.ride.findMany({
    where: { driverId: req.auth!.userId },
    include: { ...rideInclude, bookings: { select: { id: true, status: true, seatsBooked: true } } },
    orderBy: { departureTime: 'desc' },
  });
  res.json({ rides });
}));

rideRouter.post('/', validate(createRideSchema), asyncHandler(async (req, res) => {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: req.auth!.userId }, select: { isEmailVerified: true, phone: true } });
  if (!user.isEmailVerified) throw new ApiError(403, 'Verify your email before publishing a ride.');
  if (!user.phone) throw new ApiError(403, 'Add a phone number to your profile before offering a ride.');
  const car = await prisma.car.findUnique({ where: { ownerId: req.auth!.userId } });
  if (!car) throw new ApiError(403, 'Add your car before publishing a ride.');
  const legs = [
    {
      tripDirection: req.body.tripDirection,
      pickupLocation: req.body.pickupLocation,
      pickupLatitude: req.body.pickupLatitude,
      pickupLongitude: req.body.pickupLongitude,
      destination: req.body.destination,
      departureTime: req.body.departureTime,
      bookingClosesAt: req.body.bookingClosesAt,
      seatsTotal: req.body.seatsTotal,
      pricePerSeatInr: req.body.pricePerSeatInr,
      womenOnly: req.body.womenOnly,
      notes: req.body.notes,
    },
    ...(req.body.returnTrip
      ? [{
          ...req.body.returnTrip,
          tripDirection: req.body.tripDirection === 'TO_COLLEGE' ? TripDirection.FROM_COLLEGE : TripDirection.TO_COLLEGE,
          notes: req.body.notes,
        }]
      : []),
  ];
  if (legs.some((leg) => leg.seatsTotal > car.seatCapacity - 1)) {
    throw new ApiError(422, `You can list at most ${car.seatCapacity - 1} passenger seats for this car.`);
  }
  const tripGroupId = legs.length > 1 ? randomUUID() : null;
  const rides = await prisma.$transaction(
    legs.map((leg) =>
      prisma.ride.create({
        data: { ...leg, tripGroupId, driverId: req.auth!.userId, carId: car.id, seatsAvailable: leg.seatsTotal },
        include: rideInclude,
      }),
    ),
  );
  res.status(201).json({ ride: rides[0], rides });
}));

rideRouter.get('/:rideId', validate(rideIdSchema), asyncHandler(async (req, res) => {
  const ride = await prisma.ride.findUnique({
    where: { id: req.params.rideId as string },
    include: { ...rideInclude, bookings: { where: { passengerId: req.auth!.userId }, select: { id: true, status: true, seatsBooked: true } } },
  });
  if (!ride) throw new ApiError(404, 'Ride not found.');
  const block = await prisma.userBlock.findFirst({
    where: { OR: [{ blockerId: req.auth!.userId, blockedId: ride.driverId }, { blockerId: ride.driverId, blockedId: req.auth!.userId }] },
    select: { id: true },
  });
  if (block) throw new ApiError(403, 'This ride is unavailable.');
  res.json({ ride });
}));

rideRouter.patch('/:rideId', validate(updateRideSchema), asyncHandler(async (req, res) => {
  const current = await prisma.ride.findFirst({ where: { id: req.params.rideId as string, driverId: req.auth!.userId } });
  if (!current) throw new ApiError(404, 'Ride not found.');
  if (current.status !== RideStatus.SCHEDULED) throw new ApiError(409, 'Only scheduled rides can be edited.');
  const departureTime = req.body.departureTime ?? current.departureTime;
  const bookingClosesAt = req.body.bookingClosesAt ?? current.bookingClosesAt;
  if (departureTime <= new Date() || bookingClosesAt >= departureTime) {
    throw new ApiError(422, 'Use a future departure and a booking close time before it.');
  }
  const ride = await prisma.ride.update({ where: { id: current.id }, data: req.body, include: rideInclude });
  res.json({ ride });
}));

rideRouter.post('/:rideId/cancel', validate(rideIdSchema), asyncHandler(async (req, res) => {
  const ride = await prisma.ride.findFirst({ where: { id: req.params.rideId as string, driverId: req.auth!.userId } });
  if (!ride) throw new ApiError(404, 'Ride not found.');
  if (ride.status !== RideStatus.SCHEDULED && ride.status !== RideStatus.FULL) throw new ApiError(409, 'This ride cannot be cancelled.');
  await prisma.$transaction([
    prisma.ride.update({ where: { id: ride.id }, data: { status: RideStatus.CANCELLED } }),
    prisma.booking.updateMany({ where: { rideId: ride.id, status: { in: ['REQUESTED', 'CONFIRMED'] } }, data: { status: 'CANCELLED' } }),
  ]);
  res.status(204).send();
}));

rideRouter.post('/:rideId/complete', validate(rideIdSchema), asyncHandler(async (req, res) => {
  const ride = await prisma.ride.findFirst({ where: { id: req.params.rideId as string, driverId: req.auth!.userId } });
  if (!ride) throw new ApiError(404, 'Ride not found.');
  if (ride.status !== RideStatus.SCHEDULED && ride.status !== RideStatus.FULL) throw new ApiError(409, 'This ride cannot be completed.');
  await prisma.$transaction([
    prisma.ride.update({ where: { id: ride.id }, data: { status: RideStatus.COMPLETED } }),
    prisma.booking.updateMany({ where: { rideId: ride.id, status: 'CONFIRMED' }, data: { status: 'COMPLETED' } }),
  ]);
  res.status(204).send();
}));
