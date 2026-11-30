import { describe, expect, it } from 'vitest';
import { createRideSchema } from '../src/modules/rides/ride.schemas.js';
import { getUtcDayWindow } from '../src/modules/rides/ride.routes.js';

describe('ride validation and date window', () => {
  it('requires booking to close before departure', () => {
    const departure = new Date(Date.now() + 3_600_000);
    const closes = new Date(Date.now() + 7_200_000);
    expect(() =>
      createRideSchema.parse({
        body: { pickupLocation: 'Vijayawada', departureTime: departure, bookingClosesAt: closes, seatsTotal: 2, pricePerSeatInr: 100 },
      }),
    ).toThrow();
  });

  it('requires returnTrip departure to be after outbound departure', () => {
    const departure = new Date(Date.now() + 7_200_000);
    const closes = new Date(Date.now() + 3_600_000);
    const returnDep = new Date(Date.now() + 5_400_000);
    const returnCloses = new Date(Date.now() + 4_000_000);
    expect(() =>
      createRideSchema.parse({
        body: {
          pickupLocation: 'Vijayawada',
          destination: 'College',
          departureTime: departure,
          bookingClosesAt: closes,
          seatsTotal: 2,
          pricePerSeatInr: 100,
          returnTrip: {
            pickupLocation: 'College',
            destination: 'Vijayawada',
            departureTime: returnDep,
            bookingClosesAt: returnCloses,
            seatsTotal: 2,
            pricePerSeatInr: 100,
          },
        },
      }),
    ).toThrow();
  });

  it('computes UTC day boundaries cleanly', () => {
    const queryDate = new Date('2030-05-10T00:00:00.000Z');
    const now = new Date('2030-05-01T12:00:00.000Z');
    const window = getUtcDayWindow(queryDate, now);
    expect(window.gte.toISOString()).toBe('2030-05-10T00:00:00.000Z');
    expect(window.lt.toISOString()).toBe('2030-05-11T00:00:00.000Z');
  });
});
