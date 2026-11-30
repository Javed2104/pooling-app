import { Router } from 'express';
import { BookingStatus, RideStatus } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { ApiError } from '../../utils/ApiError.js';
import { notifyUser } from '../../services/notification.service.js';
import { bookingIdSchema, createBookingSchema } from './booking.schemas.js';

export const bookingRouter = Router();
bookingRouter.use(requireAuth);

const bookingInclude = {
  ride: { include: { driver: { select: { id: true, fullName: true, phone: true } }, car: { select: { make: true, model: true, color: true, registrationNo: true } } } },
  passenger: { select: { id: true, fullName: true, email: true, phone: true, studentId: true } },
} as const;

function isConfirmed(status: BookingStatus) {
  return status === BookingStatus.CONFIRMED || status === BookingStatus.COMPLETED;
}

export function bookingForPassenger<T extends { status: BookingStatus; ride: { driver: { phone: string | null } } }>(booking: T) {
  if (isConfirmed(booking.status)) return booking;
  const { phone, ...driver } = booking.ride.driver;
  void phone;
  return { ...booking, ride: { ...booking.ride, driver } };
}

export function bookingForDriver<T extends { status: BookingStatus; passenger: { email: string; phone: string | null; studentId: string } }>(booking: T) {
  if (isConfirmed(booking.status)) return booking;
  const { email, phone, studentId, ...passenger } = booking.passenger;
  void email;
  void phone;
  void studentId;
  return { ...booking, passenger };
}

bookingRouter.get('/me', asyncHandler(async (req, res) => {
  const bookings = await prisma.booking.findMany({ where: { passengerId: req.auth!.userId }, include: bookingInclude, orderBy: { createdAt: 'desc' } });
  res.json({ bookings: bookings.map(bookingForPassenger) });
}));

bookingRouter.get('/driver', asyncHandler(async (req, res) => {
  const bookings = await prisma.booking.findMany({ where: { ride: { driverId: req.auth!.userId } }, include: bookingInclude, orderBy: { createdAt: 'desc' } });
  res.json({ bookings: bookings.map(bookingForDriver) });
}));

bookingRouter.post('/rides/:rideId', validate(createBookingSchema), asyncHandler(async (req, res) => {
  const rideId = req.params.rideId as string;
  const passenger = await prisma.user.findUniqueOrThrow({ where: { id: req.auth!.userId }, select: { isEmailVerified: true } });
  if (!passenger.isEmailVerified) throw new ApiError(403, 'Verify your email before requesting a seat.');
  const ride = await prisma.ride.findUnique({ where: { id: rideId } });
  if (!ride) throw new ApiError(404, 'Ride not found.');
  if (ride.driverId === req.auth!.userId) throw new ApiError(422, 'You cannot book your own ride.');
  const block = await prisma.userBlock.findFirst({ where: { OR: [{ blockerId: req.auth!.userId, blockedId: ride.driverId }, { blockerId: ride.driverId, blockedId: req.auth!.userId }] } });
  if (block) throw new ApiError(403, 'This user is unavailable for bookings.');

  const existingActive = await prisma.booking.findFirst({
    where: { rideId, passengerId: req.auth!.userId, status: { in: [BookingStatus.REQUESTED, BookingStatus.CONFIRMED] } },
    select: { id: true },
  });
  if (existingActive) throw new ApiError(409, 'You already have an active booking request for this ride.');

  if (ride.status !== RideStatus.SCHEDULED || ride.departureTime <= new Date() || ride.bookingClosesAt <= new Date()) {
    throw new ApiError(409, 'This ride is no longer accepting requests.');
  }
  if (req.body.seatsBooked > ride.seatsAvailable) throw new ApiError(409, 'Not enough seats are currently available.');
  const booking = await prisma.booking.create({
    data: { rideId, passengerId: req.auth!.userId, ...req.body, totalAmountInr: ride.pricePerSeatInr * req.body.seatsBooked },
    include: bookingInclude,
  });
  void notifyUser({ userId: ride.driverId, type: 'BOOKING_REQUESTED', title: 'New seat request', body: 'A student has requested a seat on your ride.', data: { bookingId: booking.id, rideId } });
  res.status(201).json({ booking: bookingForPassenger(booking) });
}));

bookingRouter.post('/:bookingId/confirm', validate(bookingIdSchema), asyncHandler(async (req, res) => {
  const booking = await prisma.booking.findUnique({ where: { id: req.params.bookingId as string }, include: { ride: true } });
  if (!booking || booking.ride.driverId !== req.auth!.userId) throw new ApiError(404, 'Booking not found.');
  if (booking.status !== BookingStatus.REQUESTED) throw new ApiError(409, 'Only pending booking requests can be confirmed.');
  if (booking.ride.bookingClosesAt <= new Date()) throw new ApiError(409, 'Booking has closed for this ride.');
  const updated = await prisma.$transaction(async (tx) => {
    const reserve = await tx.ride.updateMany({
      where: { id: booking.rideId, status: RideStatus.SCHEDULED, seatsAvailable: { gte: booking.seatsBooked } },
      data: { seatsAvailable: { decrement: booking.seatsBooked } },
    });
    if (reserve.count !== 1) throw new ApiError(409, 'No longer enough seats to confirm this booking.');
    const confirmed = await tx.booking.update({ where: { id: booking.id }, data: { status: BookingStatus.CONFIRMED }, include: bookingInclude });
    const ride = await tx.ride.findUniqueOrThrow({ where: { id: booking.rideId } });
    if (ride.seatsAvailable === 0) await tx.ride.update({ where: { id: ride.id }, data: { status: RideStatus.FULL } });
    return confirmed;
  });
  void notifyUser({ userId: updated.passengerId, type: 'BOOKING_CONFIRMED', title: 'Seat confirmed', body: 'Your driver confirmed your seat request.', data: { bookingId: updated.id, rideId: updated.rideId } });
  res.json({ booking: updated });
}));

bookingRouter.post('/:bookingId/decline', validate(bookingIdSchema), asyncHandler(async (req, res) => {
  const booking = await prisma.booking.findUnique({ where: { id: req.params.bookingId as string }, include: { ride: true } });
  if (!booking || booking.ride.driverId !== req.auth!.userId) throw new ApiError(404, 'Booking not found.');
  if (booking.status !== BookingStatus.REQUESTED) throw new ApiError(409, 'Only pending booking requests can be declined.');
  const updated = await prisma.booking.update({ where: { id: booking.id }, data: { status: BookingStatus.DECLINED } });
  void notifyUser({ userId: booking.passengerId, type: 'BOOKING_DECLINED', title: 'Seat request declined', body: 'The driver declined your seat request.', data: { bookingId: booking.id, rideId: booking.rideId } });
  res.json({ booking: updated });
}));

bookingRouter.post('/:bookingId/cancel', validate(bookingIdSchema), asyncHandler(async (req, res) => {
  const booking = await prisma.booking.findUnique({ where: { id: req.params.bookingId as string }, include: { ride: true } });
  if (!booking || booking.passengerId !== req.auth!.userId) throw new ApiError(404, 'Booking not found.');
  if (booking.status !== BookingStatus.REQUESTED && booking.status !== BookingStatus.CONFIRMED) {
    throw new ApiError(409, 'This booking cannot be cancelled.');
  }
  if (booking.ride.status !== RideStatus.SCHEDULED && booking.ride.status !== RideStatus.FULL) {
    throw new ApiError(409, 'Bookings on completed or cancelled rides cannot be cancelled.');
  }
  if (booking.ride.departureTime <= new Date()) throw new ApiError(409, 'Bookings cannot be cancelled after departure.');
  const cancelled = await prisma.$transaction(async (tx) => {
    const result = await tx.booking.updateMany({ where: { id: booking.id, status: booking.status }, data: { status: BookingStatus.CANCELLED } });
    if (!result.count) throw new ApiError(409, 'This booking has already changed.');
    if (booking.status === BookingStatus.CONFIRMED) {
      await tx.ride.update({ where: { id: booking.rideId }, data: { seatsAvailable: { increment: booking.seatsBooked }, status: RideStatus.SCHEDULED } });
    }
    return tx.booking.findUniqueOrThrow({ where: { id: booking.id }, include: bookingInclude });
  });
  void notifyUser({ userId: booking.ride.driverId, type: 'BOOKING_CANCELLED', title: 'Booking cancelled', body: 'A passenger cancelled their seat request.', data: { bookingId: booking.id, rideId: booking.rideId } });
  res.json({ booking: bookingForPassenger(cancelled) });
}));
