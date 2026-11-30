import { z } from 'zod';

export const bookingIdSchema = z.object({ params: z.object({ bookingId: z.string().min(1) }) });
export const createBookingSchema = z.object({
  params: z.object({ rideId: z.string().min(1) }),
  body: z.object({ seatsBooked: z.number().int().min(1).max(4).default(1), pickupPoint: z.string().trim().min(2).max(120).optional(), message: z.string().trim().max(500).optional() })
});
