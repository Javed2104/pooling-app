import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Car,
  Check,
  CheckCircle2,
  Clock,
  Edit3,
  MapPin,
  Plus,
  Shield,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { api, ApiClientError } from '../api/client';
import type { Booking, Ride, TripDirection, User } from '../types';
import {
  formatInr,
  formatRideDateTime,
  toLocalDateTimeInputValue,
} from '../utils/format';
import { statusTone } from '../utils/badgeTone';
import { Badge } from './ui/Badge';
import { Modal } from './ui/Modal';

interface DriverHubViewProps {
  user: User;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
  onGoProfile: () => void;
  onPendingCountChange: (count: number) => void;
}

export function DriverHubView({
  user,
  onNotify,
  onGoProfile,
  onPendingCountChange,
}: DriverHubViewProps) {
  const [rides, setRides] = useState<Ride[]>([]);
  const [requests, setRequests] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Create / Edit Ride Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRide, setEditingRide] = useState<Ride | null>(null);
  const [tripDirection, setTripDirection] = useState<TripDirection>('TO_COLLEGE');
  const [pickupLocation, setPickupLocation] = useState('');
  const [destination, setDestination] = useState('College');
  const [departureLocal, setDepartureLocal] = useState('');
  const [bookingClosesLocal, setBookingClosesLocal] = useState('');
  const [seatsTotal, setSeatsTotal] = useState(3);
  const [pricePerSeatInr, setPricePerSeatInr] = useState(150);
  const [womenOnly, setWomenOnly] = useState(false);
  const [notes, setNotes] = useState('');
  const [addReturnTrip, setAddReturnTrip] = useState(false);
  const [returnPickupLocation, setReturnPickupLocation] = useState('');
  const [returnDestination, setReturnDestination] = useState('');
  const [returnDepartureLocal, setReturnDepartureLocal] = useState('');
  const [returnBookingClosesLocal, setReturnBookingClosesLocal] = useState('');
  const [returnPricePerSeatInr, setReturnPricePerSeatInr] = useState(150);
  const [savingRide, setSavingRide] = useState(false);

  const loadDriverData = useCallback(async () => {
    try {
      const [ridesRes, reqRes] = await Promise.all([
        api.rides.mine(),
        api.bookings.driver(),
      ]);
      setRides(ridesRes.rides);
      setRequests(reqRes.bookings);
      onPendingCountChange(
        reqRes.bookings.filter((b) => b.status === 'REQUESTED').length
      );
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : 'Failed to load driver data.';
      onNotify('error', msg);
    } finally {
      setLoading(false);
    }
  }, [onNotify, onPendingCountChange]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([api.rides.mine(), api.bookings.driver()])
      .then(([ridesRes, reqRes]) => {
        if (cancelled) return;
        setRides(ridesRes.rides);
        setRequests(reqRes.bookings);
        onPendingCountChange(
          reqRes.bookings.filter((b) => b.status === 'REQUESTED').length
        );
      })
      .catch((err) => {
        if (cancelled) return;
        const msg = err instanceof ApiClientError ? err.message : 'Failed to load driver data.';
        onNotify('error', msg);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [onNotify, onPendingCountChange]);

  function openCreateModal() {
    setEditingRide(null);
    setTripDirection('TO_COLLEGE');
    setPickupLocation('');
    setDestination('College');
    const dep = new Date(Date.now() + 4 * 60 * 60 * 1000);
    const close = new Date(dep.getTime() - 30 * 60 * 1000);
    setDepartureLocal(toLocalDateTimeInputValue(dep.toISOString()));
    setBookingClosesLocal(toLocalDateTimeInputValue(close.toISOString()));
    setSeatsTotal(Math.min(3, Math.max(1, (user.car?.seatCapacity ?? 4) - 1)));
    setPricePerSeatInr(150);
    setWomenOnly(false);
    setNotes('');
    setAddReturnTrip(false);
    setReturnPickupLocation('College');
    setReturnDestination('');
    const returnDep = new Date(dep.getTime() + 8 * 60 * 60 * 1000);
    setReturnDepartureLocal(toLocalDateTimeInputValue(returnDep.toISOString()));
    setReturnBookingClosesLocal(toLocalDateTimeInputValue(new Date(returnDep.getTime() - 30 * 60 * 1000).toISOString()));
    setReturnPricePerSeatInr(150);
    setModalOpen(true);
  }

  function openEditModal(ride: Ride) {
    setEditingRide(ride);
    setTripDirection(ride.tripDirection);
    setPickupLocation(ride.pickupLocation);
    setDestination(ride.destination);
    setDepartureLocal(toLocalDateTimeInputValue(ride.departureTime));
    setBookingClosesLocal(toLocalDateTimeInputValue(ride.bookingClosesAt));
    setSeatsTotal(ride.seatsTotal);
    setPricePerSeatInr(ride.pricePerSeatInr);
    setWomenOnly(ride.womenOnly);
    setNotes(ride.notes ?? '');
    setAddReturnTrip(false);
    setModalOpen(true);
  }

  async function handleSaveRide(e: FormEvent) {
    e.preventDefault();
    const depDate = new Date(departureLocal);
    const closeDate = new Date(bookingClosesLocal);
    if (Number.isNaN(depDate.getTime()) || Number.isNaN(closeDate.getTime())) {
      onNotify('error', 'Please enter valid departure and booking close dates.');
      return;
    }

    setSavingRide(true);
    try {
      const depIso = depDate.toISOString();
      const closeIso = closeDate.toISOString();

      if (editingRide) {
        await api.rides.update(editingRide.id, {
          pickupLocation: pickupLocation.trim(),
          destination: destination.trim(),
          departureTime: depIso,
          bookingClosesAt: closeIso,
          pricePerSeatInr: Number(pricePerSeatInr),
          womenOnly,
          notes: notes.trim() ? notes.trim() : null,
        });
        onNotify('success', 'Ride updated.');
      } else {
        let returnPayload: {
          pickupLocation: string;
          destination: string;
          departureTime: string;
          bookingClosesAt: string;
          seatsTotal: number;
          pricePerSeatInr: number;
          womenOnly: boolean;
        } | undefined;

        if (addReturnTrip) {
          const retDep = new Date(returnDepartureLocal);
          const retClose = new Date(returnBookingClosesLocal);
          if (Number.isNaN(retDep.getTime()) || Number.isNaN(retClose.getTime())) {
            onNotify('error', 'Please enter valid return trip dates.');
            setSavingRide(false);
            return;
          }
          returnPayload = {
            pickupLocation: returnPickupLocation.trim(),
            destination: returnDestination.trim(),
            departureTime: retDep.toISOString(),
            bookingClosesAt: retClose.toISOString(),
            seatsTotal: Number(seatsTotal),
            pricePerSeatInr: Number(returnPricePerSeatInr),
            womenOnly,
          };
        }

        await api.rides.create({
          tripDirection,
          pickupLocation: pickupLocation.trim(),
          destination: destination.trim(),
          departureTime: depIso,
          bookingClosesAt: closeIso,
          seatsTotal: Number(seatsTotal),
          pricePerSeatInr: Number(pricePerSeatInr),
          womenOnly,
          ...(notes.trim() ? { notes: notes.trim() } : {}),
          ...(returnPayload ? { returnTrip: returnPayload } : {}),
        });
        onNotify('success', addReturnTrip ? 'Both ride legs published!' : 'Ride published! Students can now request seats.');
      }
      setModalOpen(false);
      setLoading(true);
      await loadDriverData();
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : 'Could not save ride.';
      onNotify('error', msg);
    } finally {
      setSavingRide(false);
    }
  }

  async function handleBookingDecision(bookingId: string, action: 'confirm' | 'decline') {
    setBusyId(bookingId);
    try {
      if (action === 'confirm') {
        await api.bookings.confirm(bookingId);
        onNotify('success', 'Booking confirmed and seats reserved.');
      } else {
        await api.bookings.decline(bookingId);
        onNotify('info', 'Booking request declined.');
      }
      setLoading(true);
      await loadDriverData();
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : 'Action failed.';
      onNotify('error', msg);
    } finally {
      setBusyId(null);
    }
  }

  async function handleRideAction(rideId: string, action: 'complete' | 'cancel') {
    setBusyId(rideId);
    try {
      if (action === 'complete') {
        await api.rides.complete(rideId);
        onNotify('success', 'Ride marked as completed.');
      } else {
        await api.rides.cancel(rideId);
        onNotify('info', 'Ride cancelled.');
      }
      setLoading(true);
      await loadDriverData();
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : 'Action failed.';
      onNotify('error', msg);
    } finally {
      setBusyId(null);
    }
  }

  const pendingRequests = requests.filter((r) => r.status === 'REQUESTED');
  const otherRequests = requests.filter((r) => r.status !== 'REQUESTED');
  const maxPassengerSeats = Math.max(1, (user.car?.seatCapacity ?? 5) - 1);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Driver Zone
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Offer one-way or optional return rides and manage incoming seat requests.
          </p>
        </div>

        {user.car && (
          <button
            type="button"
            onClick={user.phone ? openCreateModal : onGoProfile}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white shadow-xs transition-all duration-200 hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
          >
            <Plus className="h-4 w-4" />
            {user.phone ? 'Publish New Ride' : 'Add Phone to Publish'}
          </button>
        )}
      </div>

      {user.car && !user.phone && (
        <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
              <Car className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-amber-950">Add a phone number before publishing</h2>
              <p className="mt-0.5 text-sm text-amber-900">Your number is shown only to passengers after you confirm their seat request.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onGoProfile}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl bg-amber-800 px-4 text-sm font-semibold text-white transition-colors hover:bg-amber-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-800 focus-visible:ring-offset-2"
          >
            Add Phone Number
          </button>
        </div>
      )}

      {!user.car && (
        <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
              <Car className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-amber-950">
                Register your vehicle to start driving
              </h2>
              <p className="mt-0.5 text-sm text-amber-900">
                Add your car make, model, plate number, and seat capacity in your profile before publishing a ride.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onGoProfile}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl bg-amber-800 px-4 text-sm font-semibold text-white transition-colors hover:bg-amber-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-800 focus-visible:ring-offset-2"
          >
            Add Vehicle
          </button>
        </div>
      )}

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-slate-900">
            Incoming Seat Requests
            {pendingRequests.length > 0 && (
              <span className="ml-2 inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 font-mono text-xs font-bold text-amber-800">
                {pendingRequests.length} pending
              </span>
            )}
          </h2>
        </div>

        {loading ? (
          <div className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        ) : pendingRequests.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
            No pending seat requests right now.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {pendingRequests.map((req) => (
              <div
                key={req.id}
                className="flex flex-col justify-between rounded-2xl border border-amber-200 bg-white p-5 shadow-xs"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-display text-base font-bold text-slate-900">
                        {req.passenger.fullName}
                      </p>
                      <p className="text-xs text-slate-500">
                        Contact details are shared after you confirm
                      </p>
                    </div>
                    <Badge tone="amber">
                      {req.seatsBooked} {req.seatsBooked === 1 ? 'seat' : 'seats'} ·{' '}
                      {formatInr(req.totalAmountInr)}
                    </Badge>
                  </div>

                  <p className="mt-3 text-xs font-medium text-slate-700">
                    For ride: <span className="font-semibold">{req.ride.pickupLocation}</span> (
                    {formatRideDateTime(req.ride.departureTime)})
                  </p>

                  {req.pickupPoint && (
                    <p className="mt-1 text-xs text-slate-600">
                      Pickup point: <span className="font-medium">{req.pickupPoint}</span>
                    </p>
                  )}
                  {req.message && (
                    <p className="mt-2 rounded-xl bg-slate-50 p-2.5 text-xs text-slate-700">
                      “{req.message}”
                    </p>
                  )}
                </div>

                <div className="mt-4 flex items-center gap-2.5 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    disabled={busyId === req.id}
                    onClick={() => handleBookingDecision(req.id, 'confirm')}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                  >
                    <Check className="h-4 w-4" />
                    Confirm Seat
                  </button>
                  <button
                    type="button"
                    disabled={busyId === req.id}
                    onClick={() => handleBookingDecision(req.id, 'decline')}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                  >
                    <X className="h-4 w-4" />
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {otherRequests.length > 0 && (
          <details className="rounded-2xl border border-slate-200 bg-white p-4">
            <summary className="cursor-pointer text-xs font-semibold text-slate-700">
              Past & Processed Requests ({otherRequests.length})
            </summary>
            <div className="mt-3 divide-y divide-slate-100">
              {otherRequests.map((req) => (
                <div
                  key={req.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                >
                  <div>
                    <span className="font-semibold text-slate-900">
                      {req.passenger.fullName}
                    </span>{' '}
                    <span className="text-slate-500">
                      ({req.seatsBooked} {req.seatsBooked === 1 ? 'seat' : 'seats'} ·{' '}
                      {req.ride.pickupLocation}
                      {req.passenger.phone ? ` · ${req.passenger.phone}` : ''})
                    </span>
                  </div>
                  <Badge tone={statusTone(req.status)}>{req.status}</Badge>
                </div>
              ))}
            </div>
          </details>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-lg font-bold text-slate-900">
          My Published Rides
        </h2>

        {loading ? (
          <div className="h-40 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        ) : rides.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
            <Car className="h-8 w-8 text-slate-400" />
            <h3 className="mt-3 font-display text-base font-bold text-slate-900">
              No rides published yet
            </h3>
            <p className="mt-1 max-w-sm text-sm text-slate-600">
              {user.car
                ? 'Offer your next ride and split travel costs with verified users.'
                : 'Add your vehicle in Profile first, then publish your first ride.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {rides.map((ride) => {
              const isActive = ride.status === 'SCHEDULED' || ride.status === 'FULL';
              const confirmedCount =
                ride.bookings?.filter((b) => b.status === 'CONFIRMED').length ?? 0;

              return (
                <article
                  key={ride.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={statusTone(ride.status)}>{ride.status}</Badge>
                        {ride.womenOnly && (
                          <Badge tone="sky">
                            <Shield className="h-3 w-3" />
                            Women Only
                          </Badge>
                        )}
                      </div>
                      <span className="font-mono text-base font-bold text-slate-900">
                        {formatInr(ride.pricePerSeatInr)}/seat
                      </span>
                    </div>

                    <p className="mt-3 font-display text-base font-bold text-slate-900">
                      {ride.pickupLocation}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-600">
                      <MapPin className="h-3.5 w-3.5 text-teal-700" />
                      {ride.destination}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-600">
                      <span className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                        {formatRideDateTime(ride.departureTime)}
                      </span>
                      <span className="flex items-center gap-1 font-mono">
                        <Users className="h-3.5 w-3.5 text-slate-400" />
                        {ride.seatsAvailable}/{ride.seatsTotal} open · {confirmedCount} confirmed
                      </span>
                    </div>
                  </div>

                  {isActive && (
                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                      {ride.status === 'SCHEDULED' && (
                        <button
                          type="button"
                          onClick={() => openEditModal(ride)}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyId === ride.id}
                        onClick={() => handleRideAction(ride.id, 'complete')}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-teal-700 px-3 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Complete
                      </button>
                      <button
                        type="button"
                        disabled={busyId === ride.id}
                        onClick={() => handleRideAction(ride.id, 'cancel')}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Cancel
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingRide ? 'Edit Ride' : 'Publish a Ride'}
        subtitle="Offer one ride leg, with an optional return leg."
      >
        <form onSubmit={handleSaveRide} className="space-y-4">
          {!editingRide && (
            <div>
              <label htmlFor="ride-direction" className="block text-sm font-medium text-slate-700">Trip direction</label>
              <select id="ride-direction" value={tripDirection} onChange={(e) => setTripDirection(e.target.value as TripDirection)} className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20">
                <option value="TO_COLLEGE">Going to college</option>
                <option value="FROM_COLLEGE">Leaving college</option>
              </select>
            </div>
          )}
          <div>
            <label
              htmlFor="ride-pickup"
              className="block text-sm font-medium text-slate-700"
            >
              Pickup Location
            </label>
            <input
              id="ride-pickup"
              type="text"
              required
              minLength={3}
              maxLength={120}
              value={pickupLocation}
              onChange={(e) => setPickupLocation(e.target.value)}
              placeholder="e.g. Benz Circle, Vijayawada"
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20"
            />
          </div>

          <div>
            <label htmlFor="ride-destination" className="block text-sm font-medium text-slate-700">Destination</label>
            <input id="ride-destination" type="text" required minLength={3} maxLength={120} value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="e.g. ABC College" className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20" />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="ride-departure"
                className="block text-sm font-medium text-slate-700"
              >
                Departure Time
              </label>
              <input
                id="ride-departure"
                type="datetime-local"
                required
                value={departureLocal}
                onChange={(e) => setDepartureLocal(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20"
              />
            </div>

            <div>
              <label
                htmlFor="ride-closes"
                className="block text-sm font-medium text-slate-700"
              >
                Booking Closes At
              </label>
              <input
                id="ride-closes"
                type="datetime-local"
                required
                value={bookingClosesLocal}
                onChange={(e) => setBookingClosesLocal(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {!editingRide && (
              <div>
                <label
                  htmlFor="ride-seats"
                  className="block text-sm font-medium text-slate-700"
                >
                  Passenger Seats (max {maxPassengerSeats})
                </label>
                <input
                  id="ride-seats"
                  type="number"
                  required
                  min={1}
                  max={maxPassengerSeats}
                  value={seatsTotal}
                  onChange={(e) => setSeatsTotal(Number(e.target.value))}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm text-slate-900 focus:border-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="ride-price"
                className="block text-sm font-medium text-slate-700"
              >
                Price per Seat (INR)
              </label>
              <input
                id="ride-price"
                type="number"
                required
                min={0}
                max={5000}
                value={pricePerSeatInr}
                onChange={(e) => setPricePerSeatInr(Number(e.target.value))}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm text-slate-900 focus:border-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20"
              />
            </div>
          </div>

          <label className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2">
            <input
              type="checkbox"
              checked={womenOnly}
              onChange={(e) => setWomenOnly(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
            />
            <span className="text-sm font-medium text-slate-800">
              Women-only ride
            </span>
          </label>

          {!editingRide && (
            <>
              <label className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2">
                <input type="checkbox" checked={addReturnTrip} onChange={(e) => setAddReturnTrip(e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700" />
                <span className="text-sm font-medium text-slate-800">Also offer a return ride</span>
              </label>
              {addReturnTrip && (
                <div className="space-y-4 rounded-xl border border-teal-200 bg-teal-50/50 p-4">
                  <p className="text-sm font-semibold text-teal-950">Optional return leg</p>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <input required placeholder="Return pickup" value={returnPickupLocation} onChange={(e) => setReturnPickupLocation(e.target.value)} className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm" />
                    <input required placeholder="Return destination" value={returnDestination} onChange={(e) => setReturnDestination(e.target.value)} className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm" />
                    <input required type="datetime-local" value={returnDepartureLocal} onChange={(e) => setReturnDepartureLocal(e.target.value)} className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm" />
                    <input required type="datetime-local" value={returnBookingClosesLocal} onChange={(e) => setReturnBookingClosesLocal(e.target.value)} className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm" />
                    <input required type="number" min={0} max={5000} value={returnPricePerSeatInr} onChange={(e) => setReturnPricePerSeatInr(Number(e.target.value))} className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm" aria-label="Return price per seat" />
                  </div>
                </div>
              )}
            </>
          )}

          <div>
            <label
              htmlFor="ride-notes"
              className="block text-sm font-medium text-slate-700"
            >
              Ride Notes <span className="text-slate-400">(optional)</span>
            </label>
            <textarea
              id="ride-notes"
              rows={2}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Luggage space, exact landmark, etc."
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 focus:border-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingRide}
              className="min-h-[44px] rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
            >
              {savingRide
                ? 'Saving...'
                : editingRide
                  ? 'Save Changes'
                  : 'Publish Ride'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
