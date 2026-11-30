import type { Request, Response } from 'express';
import { BookingStatus, Prisma } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { ZodError, z } from 'zod';

vi.mock('../src/config/env.js', () => ({
  env: {
    NODE_ENV: 'test',
    PORT: 4000,
    DATABASE_URL: 'postgresql://postgres:postgres@localhost:5433/ridemate',
    JWT_SECRET: 'a-very-long-test-secret-at-least-32-characters',
    JWT_REFRESH_SECRET: 'b-very-long-test-refresh-secret-at-least-32-chars',
    JWT_EXPIRES_IN: '15m',
    JWT_REFRESH_EXPIRES_IN: '30d',
    REFRESH_SESSION_DAYS: 30,
    CORS_ORIGIN: 'http://localhost:5173',
    RATE_LIMIT_WINDOW_MS: 900000,
    RATE_LIMIT_MAX: 100,
    OTP_EXPIRES_MINUTES: 10,
    EMAIL_OTP_COOLDOWN_SECONDS: 60,
    EMAIL_OTP_MAX_ATTEMPTS: 5,
    PASSWORD_RESET_EXPIRES_MINUTES: 15,
    EMAIL_PROVIDER: 'console',
    EXPO_PUSH_ENABLED: false,
  },
}));

describe('privacy masking and error formatting', () => {
  it('masks driver phone and passenger contact info until booking is confirmed', async () => {
    const { bookingForDriver, bookingForPassenger } = await import('../src/modules/bookings/booking.routes.js');

    const baseBooking = {
      status: BookingStatus.REQUESTED,
      ride: { driver: { id: 'd1', fullName: 'Driver', phone: '+919999999999' } },
      passenger: { id: 'p1', fullName: 'Passenger', email: 'p@example.com', phone: '+918888888888', studentId: 'RM-1' },
    };

    const hiddenDriverView = bookingForDriver(baseBooking);
    expect('phone' in hiddenDriverView.passenger).toBe(false);
    expect('email' in hiddenDriverView.passenger).toBe(false);
    expect('studentId' in hiddenDriverView.passenger).toBe(false);

    const hiddenPassengerView = bookingForPassenger(baseBooking);
    expect('phone' in hiddenPassengerView.ride.driver).toBe(false);

    const confirmed = { ...baseBooking, status: BookingStatus.CONFIRMED };
    expect(bookingForDriver(confirmed).passenger.phone).toBe('+918888888888');
    expect(bookingForPassenger(confirmed).ride.driver.phone).toBe('+919999999999');
  });

  it('maps ZodError and Prisma P2025/P2002 to appropriate HTTP responses', async () => {
    const { errorHandler } = await import('../src/middleware/errorHandler.js');

    const makeRes = () => {
      const res = { statusCode: 0, body: undefined as unknown } as { statusCode: number; body: unknown; status: (code: number) => unknown; json: (payload: unknown) => unknown };
      res.status = (code: number) => {
        res.statusCode = code;
        return res;
      };
      res.json = (payload: unknown) => {
        res.body = payload;
        return res;
      };
      return res;
    };

    let zodErr: ZodError | undefined;
    try {
      z.object({ email: z.string().email() }).parse({ email: 'bad' });
    } catch (err) {
      zodErr = err as ZodError;
    }

    const r1 = makeRes();
    errorHandler(zodErr, {} as Request, r1 as unknown as Response, () => {});
    expect(r1.statusCode).toBe(422);

    const p2025 = new Prisma.PrismaClientKnownRequestError('Missing', { code: 'P2025', clientVersion: '6.6.0' });
    const r2 = makeRes();
    errorHandler(p2025, {} as Request, r2 as unknown as Response, () => {});
    expect(r2.statusCode).toBe(404);

    const p2002 = new Prisma.PrismaClientKnownRequestError('Dup', { code: 'P2002', clientVersion: '6.6.0' });
    const r3 = makeRes();
    errorHandler(p2002, {} as Request, r3 as unknown as Response, () => {});
    expect(r3.statusCode).toBe(409);
  });
});
