import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Calendar,
  Car,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FilterX,
  Info,
  MapPin,
  Search,
  Shield,
  Users,
} from 'lucide-react';
import { api, ApiClientError } from '../api/client';
import type { Ride, TripDirection, User } from '../types';
import { formatInr, formatRideDateTime, formatShortTime } from '../utils/format';
import { Badge } from './ui/Badge';
import { Modal } from './ui/Modal';

interface DiscoverRidesViewProps {
  currentUser: User;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
  onBooked: () => void;
}

export function DiscoverRidesView({
  currentUser,
  onNotify,
  onBooked,
}: DiscoverRidesViewProps) {
  const [rides, setRides] = useState<Ride[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRides, setTotalRides] = useState(0);

  // Filters
  const [pickup, setPickup] = useState('');
  const [debouncedPickup, setDebouncedPickup] = useState('');
  const [date, setDate] = useState('');
  const [minSeats, setMinSeats] = useState('');
  const [womenOnly, setWomenOnly] = useState(false);
  const [direction, setDirection] = useState<'ALL' | TripDirection>('ALL');

  // Request Seat Modal
  const [selectedRide, setSelectedRide] = useState<Ride | null>(null);
  const [seatsBooked, setSeatsBooked] = useState(1);
  const [pickupPoint, setPickupPoint] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedPickup(pickup.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [pickup]);

  const loadRides = useCallback(
    async (targetPage: number) => {
      try {
        const data = await api.rides.list({
          pickup: debouncedPickup || undefined,
          date: date || undefined,
          minSeats: minSeats ? Number(minSeats) : undefined,
          womenOnly: womenOnly ? true : undefined,
          direction: direction === 'ALL' ? undefined : direction,
          page: targetPage,
          limit: 20,
        });
        setRides(data.items);
        setTotalPages(Math.max(1, data.meta?.totalPages ?? 1));
        setTotalRides(data.meta?.total ?? data.items.length);
        setError(null);
      } catch (err) {
        const msg = err instanceof ApiClientError ? err.message : 'Failed to load rides.';
        setError(msg);
      } finally {
        setLoading(false);
      }
    },
    [debouncedPickup, date, minSeats, womenOnly, direction]
  );

  useEffect(() => {
    let cancelled = false;
    api.rides
      .list({
        pickup: debouncedPickup || undefined,
        date: date || undefined,
        minSeats: minSeats ? Number(minSeats) : undefined,
        womenOnly: womenOnly ? true : undefined,
        direction: direction === 'ALL' ? undefined : direction,
        page,
        limit: 20,
      })
      .then((data) => {
        if (cancelled) return;
        setRides(data.items);
        setTotalPages(Math.max(1, data.meta?.totalPages ?? 1));
        setTotalRides(data.meta?.total ?? data.items.length);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        const msg = err instanceof ApiClientError ? err.message : 'Failed to load rides.';
        setError(msg);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [debouncedPickup, date, minSeats, womenOnly, direction, page]);

  function clearFilters() {
    setLoading(true);
    setPickup('');
    setDebouncedPickup('');
    setDate('');
    setMinSeats('');
    setWomenOnly(false);
    setDirection('ALL');
    setPage(1);
  }

  function openBookingModal(ride: Ride) {
    setSelectedRide(ride);
    setSeatsBooked(1);
    setPickupPoint('');
    setMessage('');
  }

  async function handleBookSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selectedRide) return;
    setSubmitting(true);
    try {
      await api.bookings.create(selectedRide.id, {
        seatsBooked,
        ...(pickupPoint.trim() ? { pickupPoint: pickupPoint.trim() } : {}),
        ...(message.trim() ? { message: message.trim() } : {}),
      });
      onNotify(
        'success',
        'Booking request sent! Your seat will be reserved once the driver confirms.'
      );
      setSelectedRide(null);
      setLoading(true);
      await loadRides(page);
      onBooked();
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : 'Could not submit request.';
      onNotify('error', msg);
    } finally {
      setSubmitting(false);
    }
  }

  const hasActiveFilters = Boolean(pickup || date || minSeats || womenOnly || direction !== 'ALL');

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Find a Lift
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Choose a going or return ride, then request the seat you need.
          </p>
        </div>
        {!loading && totalRides > 0 && (
          <p className="text-xs font-medium text-slate-500">
            {totalRides} upcoming {totalRides === 1 ? 'ride' : 'rides'}
          </p>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-semibold tracking-wide text-slate-500 uppercase">Direction</span>
          {([
            ['ALL', 'Any direction'],
            ['TO_COLLEGE', 'To college'],
            ['FROM_COLLEGE', 'From college'],
          ] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => {
                setLoading(true);
                setDirection(value);
                setPage(1);
              }}
              aria-pressed={direction === value}
              className={`min-h-[36px] rounded-full border px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                direction === value
                  ? 'border-teal-700 bg-teal-700 text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:border-teal-300 hover:bg-teal-50'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <label htmlFor="filter-pickup" className="sr-only">
              Search pickup location
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="filter-pickup"
                type="text"
                value={pickup}
                onChange={(e) => setPickup(e.target.value)}
                placeholder="Search pickup (e.g. Vijayawada, Guntur)..."
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white pr-3.5 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20"
              />
            </div>
          </div>

          <div className="lg:col-span-3">
            <label htmlFor="filter-date" className="sr-only">
              Departure date
            </label>
            <div className="relative">
              <Calendar className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="filter-date"
                type="date"
                value={date}
                onChange={(e) => {
                  setLoading(true);
                  setDate(e.target.value);
                  setPage(1);
                }}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white pr-3 pl-10 text-sm text-slate-900 focus:border-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20"
              />
            </div>
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="filter-seats" className="sr-only">
              Minimum seats
            </label>
            <select
              id="filter-seats"
              value={minSeats}
              onChange={(e) => {
                setLoading(true);
                setMinSeats(e.target.value);
                setPage(1);
              }}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20"
            >
              <option value="">Any seats</option>
              <option value="1">1+ seat</option>
              <option value="2">2+ seats</option>
              <option value="3">3+ seats</option>
              <option value="4">4+ seats</option>
            </select>
          </div>

          <div className="flex items-center gap-2 lg:col-span-2">
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                setWomenOnly((v) => !v);
                setPage(1);
              }}
              aria-pressed={womenOnly}
              className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                womenOnly
                  ? 'border-teal-700 bg-teal-50 text-teal-900'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Shield className="h-3.5 w-3.5" />
              Women Only
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                aria-label="Clear filters"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
              >
                <FilterX className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white p-6"
            >
              <div className="h-4 w-2/3 rounded bg-slate-200" />
              <div className="mt-4 h-3 w-1/2 rounded bg-slate-100" />
              <div className="mt-8 h-10 w-full rounded-xl bg-slate-100" />
            </div>
          ))}
        </div>
      ) : rides.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
            <Car className="h-6 w-6" />
          </div>
          <h2 className="mt-4 font-display text-lg font-bold text-slate-900">
            No upcoming rides match your filters
          </h2>
          <p className="mt-1 max-w-md text-sm text-slate-600">
            Try clearing your filters or check back later as people publish new RideMate trips.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
            >
              Clear all filters
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {rides.map((ride) => {
              const isOwnRide = ride.driverId === currentUser.id;
              const bookingClosed = new Date(ride.bookingClosesAt) <= new Date();

              return (
                <article
                  key={ride.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-all duration-200 ease-out hover:border-slate-300 hover:shadow-md"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="teal">
                          <Clock className="h-3 w-3" />
                          {formatRideDateTime(ride.departureTime)}
                        </Badge>
                        <Badge tone="slate">{ride.tripDirection === 'TO_COLLEGE' ? 'To college' : 'From college'}</Badge>
                        {ride.womenOnly && (
                          <Badge tone="sky">
                            <Shield className="h-3 w-3" />
                            Women Only
                          </Badge>
                        )}
                        {isOwnRide && <Badge tone="slate">Your Ride</Badge>}
                      </div>

                      <div className="shrink-0 text-right">
                        <span className="font-mono text-xl font-bold text-slate-900">
                          {formatInr(ride.pricePerSeatInr)}
                        </span>
                        <span className="block text-[11px] font-medium text-slate-500">
                          per seat
                        </span>
                      </div>
                    </div>

                    <div className="mt-4 space-y-2.5 border-l-2 border-teal-200 pl-3.5">
                      <div>
                        <span className="block text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                          Pickup
                        </span>
                        <p className="font-display text-base font-bold text-slate-900">
                          {ride.pickupLocation}
                        </p>
                      </div>
                      <div>
                        <span className="block text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                          Destination
                        </span>
                        <p className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
                          <MapPin className="h-3.5 w-3.5 text-teal-700" />
                          {ride.destination}
                        </p>
                      </div>
                    </div>

                    {ride.notes && (
                      <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600">
                        {ride.notes}
                      </p>
                    )}
                  </div>

                  <div className="mt-5 border-t border-slate-100 pt-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-semibold text-slate-900">
                            {ride.driver.fullName}
                          </span>
                          {ride.driver.isEmailVerified && (
                            <CheckCircle2
                              className="h-4 w-4 shrink-0 text-teal-700"
                              aria-label="Verified RideMate user"
                            />
                          )}
                        </div>
                        <p className="truncate text-xs text-slate-500">
                          {ride.car.color} {ride.car.make} {ride.car.model} · Closes{' '}
                          {formatShortTime(ride.bookingClosesAt)}
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700">
                          <Users className="h-3.5 w-3.5 text-teal-700" />
                          <span className="font-mono">
                            {ride.seatsAvailable}/{ride.seatsTotal}
                          </span>
                          <span>left</span>
                        </div>

                        <button
                          type="button"
                          disabled={isOwnRide || bookingClosed || ride.seatsAvailable < 1}
                          onClick={() => openBookingModal(ride)}
                          className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition-all duration-200 ease-out hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
                        >
                          {isOwnRide
                            ? 'Your Ride'
                            : bookingClosed
                              ? 'Closed'
                              : ride.seatsAvailable < 1
                                ? 'Full'
                                : 'Request Seat'}
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => {
                  setLoading(true);
                  setPage((p) => Math.max(1, p - 1));
                }}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ChevronLeft className="h-4 w-4" />
                Previous
              </button>
              <span className="font-mono text-xs font-semibold text-slate-600">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => {
                  setLoading(true);
                  setPage((p) => Math.min(totalPages, p + 1));
                }}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </>
      )}

      <Modal
        open={Boolean(selectedRide)}
        onClose={() => setSelectedRide(null)}
        title="Request a Seat"
        subtitle={
          selectedRide
            ? `${selectedRide.pickupLocation} → ${selectedRide.destination}`
            : undefined
        }
      >
        {selectedRide && (
          <form onSubmit={handleBookSubmit} className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <span>
                Sending a request does <strong>not</strong> guarantee a seat yet. Your seat is reserved once{' '}
                <strong>{selectedRide.driver.fullName}</strong> confirms.
              </span>
            </div>

            <div>
              <label
                htmlFor="book-seats"
                className="block text-sm font-medium text-slate-700"
              >
                Seats Needed
              </label>
              <select
                id="book-seats"
                value={seatsBooked}
                onChange={(e) => setSeatsBooked(Number(e.target.value))}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20"
              >
                {Array.from(
                  { length: Math.min(4, selectedRide.seatsAvailable) },
                  (_, i) => i + 1
                ).map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? 'seat' : 'seats'}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="book-pickup"
                className="block text-sm font-medium text-slate-700"
              >
                Exact Pickup Point <span className="text-slate-400">(optional)</span>
              </label>
              <input
                id="book-pickup"
                type="text"
                maxLength={120}
                value={pickupPoint}
                onChange={(e) => setPickupPoint(e.target.value)}
                placeholder="e.g. Benz Circle Bus Stop"
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20"
              />
            </div>

            <div>
              <label
                htmlFor="book-message"
                className="block text-sm font-medium text-slate-700"
              >
                Message to Driver <span className="text-slate-400">(optional)</span>
              </label>
              <textarea
                id="book-message"
                rows={2}
                maxLength={500}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="e.g. Carrying one backpack, ready 5 mins early."
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20"
              />
            </div>

            <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3">
              <span className="text-sm font-medium text-slate-600">
                Estimated Total ({seatsBooked} × {formatInr(selectedRide.pricePerSeatInr)})
              </span>
              <span className="font-mono text-lg font-bold text-slate-900">
                {formatInr(seatsBooked * selectedRide.pricePerSeatInr)}
              </span>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setSelectedRide(null)}
                className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[44px] rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
              >
                {submitting ? 'Sending Request...' : 'Send Seat Request'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
