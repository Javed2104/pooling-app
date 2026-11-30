import { useCallback, useEffect, useState } from 'react';
import {
  Car,
  CheckCircle2,
  Clock,
  MapPin,
  Phone,
  Ticket,
  XCircle,
} from 'lucide-react';
import { api, ApiClientError } from '../api/client';
import type { Booking } from '../types';
import { formatInr, formatRideDateTime } from '../utils/format';
import { statusTone } from '../utils/badgeTone';
import { Badge } from './ui/Badge';

interface MyBookingsViewProps {
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
  onGoDiscover: () => void;
}

export function MyBookingsView({ onNotify, onGoDiscover }: MyBookingsViewProps) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'active' | 'past'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadBookings = useCallback(async () => {
    try {
      const res = await api.bookings.mine();
      setBookings(res.bookings);
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : 'Failed to load bookings.';
      onNotify('error', msg);
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    let cancelled = false;
    api.bookings
      .mine()
      .then((res) => {
        if (!cancelled) setBookings(res.bookings);
      })
      .catch((err) => {
        if (!cancelled) {
          const msg = err instanceof ApiClientError ? err.message : 'Failed to load bookings.';
          onNotify('error', msg);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [onNotify]);

  async function handleCancel(bookingId: string) {
    setBusyId(bookingId);
    try {
      await api.bookings.cancel(bookingId);
      onNotify('info', 'Booking cancelled.');
      setLoading(true);
      await loadBookings();
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : 'Could not cancel booking.';
      onNotify('error', msg);
    } finally {
      setBusyId(null);
    }
  }

  const filtered = bookings.filter((b) => {
    if (filter === 'active') {
      return b.status === 'REQUESTED' || b.status === 'CONFIRMED';
    }
    if (filter === 'past') {
      return b.status === 'COMPLETED' || b.status === 'CANCELLED' || b.status === 'DECLINED';
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            My Bookings
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Track your seat requests, confirmed rides, and driver contact details.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
          {(['all', 'active', 'past'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`min-h-[38px] rounded-lg px-3.5 text-xs font-semibold capitalize transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                filter === tab
                  ? 'bg-teal-700 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white p-6"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
            <Ticket className="h-6 w-6" />
          </div>
          <h2 className="mt-4 font-display text-lg font-bold text-slate-900">
            No {filter !== 'all' ? filter : ''} bookings yet
          </h2>
          <p className="mt-1 max-w-md text-sm text-slate-600">
            Browse available campus rides and send a seat request to get started.
          </p>
          <button
            type="button"
            onClick={onGoDiscover}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
          >
            Discover Rides
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((booking) => {
            const isCancellable =
              (booking.status === 'REQUESTED' || booking.status === 'CONFIRMED') &&
              new Date(booking.ride.departureTime) > new Date();

            return (
              <article
                key={booking.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-all duration-200"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={statusTone(booking.status)}>{booking.status}</Badge>
                    <Badge tone="slate">
                      <Clock className="h-3 w-3" />
                      {formatRideDateTime(booking.ride.departureTime)}
                    </Badge>
                  </div>

                  <div className="text-right">
                    <span className="font-mono text-lg font-bold text-slate-900">
                      {formatInr(booking.totalAmountInr)}
                    </span>
                    <span className="block text-xs text-slate-500">
                      {booking.seatsBooked} {booking.seatsBooked === 1 ? 'seat' : 'seats'} · pay driver directly
                    </span>
                  </div>
                </div>

                {booking.status === 'REQUESTED' && (
                  <div className="mt-3 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900">
                    <Clock className="h-4 w-4 shrink-0 text-amber-700" />
                    Awaiting driver confirmation — your seat is not guaranteed until confirmed.
                  </div>
                )}

                {booking.status === 'CONFIRMED' && (
                  <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
                    Seat confirmed! The driver's phone number is now available below. Arrange direct payment with them.
                  </div>
                )}

                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <span className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                      Route
                    </span>
                    <p className="mt-0.5 font-display text-base font-bold text-slate-900">
                      {booking.ride.pickupLocation}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-sm text-slate-600">
                      <MapPin className="h-3.5 w-3.5 text-teal-700" />
                      {booking.ride.destination}
                    </p>
                    {booking.pickupPoint && (
                      <p className="mt-1 text-xs text-slate-500">
                        Your pickup note: <span className="font-medium">{booking.pickupPoint}</span>
                      </p>
                    )}
                  </div>

                  <div className="rounded-xl bg-slate-50 p-3.5">
                    <span className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                      Driver & Vehicle
                    </span>
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      {booking.ride.driver.fullName}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-600">
                      <Car className="h-3.5 w-3.5 text-slate-500" />
                      {booking.ride.car.color} {booking.ride.car.make} {booking.ride.car.model}
                      {booking.ride.car.registrationNo && (
                        <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-800 ring-1 ring-slate-200">
                          {booking.ride.car.registrationNo}
                        </span>
                      )}
                    </p>
                    {booking.status === 'CONFIRMED' && booking.ride.driver.phone && (
                      <a
                        href={`tel:${booking.ride.driver.phone}`}
                        className="mt-2 inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-teal-700 hover:underline"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        {booking.ride.driver.phone}
                      </a>
                    )}
                  </div>
                </div>

                {isCancellable && (
                  <div className="mt-4 flex justify-end border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      disabled={busyId === booking.id}
                      onClick={() => handleCancel(booking.id)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-red-200 bg-white px-4 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                    >
                      <XCircle className="h-4 w-4" />
                      {busyId === booking.id ? 'Cancelling...' : 'Cancel Booking'}
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
