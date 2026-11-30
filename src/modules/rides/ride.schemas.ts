import { z } from 'zod';

const date = z.coerce.date();
export const rideIdSchema = z.object({ params: z.object({ rideId: z.string().min(1) }) });

const returnTripSchema = z.object({
  pickupLocation: z.string().trim().min(3).max(120),
  pickupLatitude: z.number().min(-90).max(90).optional(),
  pickupLongitude: z.number().min(-180).max(180).optional(),
  destination: z.string().trim().min(3).max(120),
  departureTime: date.refine((value) => value > new Date(), 'Return departure must be in the future.'),
  bookingClosesAt: date,
  seatsTotal: z.number().int().min(1).max(8),
  pricePerSeatInr: z.number().int().min(0).max(5000),
  womenOnly: z.boolean().default(false),
}).refine((ride) => ride.bookingClosesAt < ride.departureTime, {
  message: 'Return booking must close before departure.',
  path: ['bookingClosesAt'],
});

export const createRideSchema = z.object({
  body: z.object({
    tripDirection: z.enum(['TO_COLLEGE', 'FROM_COLLEGE']).default('TO_COLLEGE'),
    pickupLocation: z.string().trim().min(3).max(120),
    pickupLatitude: z.number().min(-90).max(90).optional(),
    pickupLongitude: z.number().min(-180).max(180).optional(),
    destination: z.string().trim().min(3).max(120).default('College'),
    departureTime: date.refine((value) => value > new Date(), 'Departure must be in the future.'),
    bookingClosesAt: date,
    seatsTotal: z.number().int().min(1).max(8),
    pricePerSeatInr: z.number().int().min(0).max(5000),
    womenOnly: z.boolean().default(false),
    notes: z.string().trim().max(500).optional(),
    returnTrip: returnTripSchema.optional(),
  })
    .refine((ride) => ride.bookingClosesAt < ride.departureTime, {
      message: 'Booking must close before departure.',
      path: ['bookingClosesAt'],
    })
    .refine((ride) => !ride.returnTrip || ride.returnTrip.departureTime > ride.departureTime, {
      message: 'Return departure must be after the outbound departure.',
      path: ['returnTrip', 'departureTime'],
    }),
});

export const updateRideSchema = z.object({
  params: z.object({ rideId: z.string().min(1) }),
  body: z.object({
    pickupLocation: z.string().trim().min(3).max(120).optional(),
    destination: z.string().trim().min(3).max(120).optional(),
    pickupLatitude: z.number().min(-90).max(90).nullable().optional(),
    pickupLongitude: z.number().min(-180).max(180).nullable().optional(),
    departureTime: date.optional(),
    bookingClosesAt: date.optional(),
    pricePerSeatInr: z.number().int().min(0).max(5000).optional(),
    womenOnly: z.boolean().optional(),
    notes: z.string().trim().max(500).nullable().optional(),
  }),
});

export const listRideSchema = z.object({
  query: z.object({
    pickup: z.string().trim().max(120).optional(),
    date: z.coerce.date().optional(),
    minSeats: z.coerce.number().int().min(1).max(8).optional(),
    womenOnly: z.enum(['true', 'false']).transform((value) => value === 'true').optional(),
    direction: z.enum(['TO_COLLEGE', 'FROM_COLLEGE']).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  }),
});
