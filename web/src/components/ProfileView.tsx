import { useState, type FormEvent } from 'react';
import {
  Car as CarIcon,
  CheckCircle2,
  IdCard,
  Mail,
  Phone,
  Save,
  ShieldCheck,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { api, ApiClientError } from '../api/client';
import type { User } from '../types';
import { Badge } from './ui/Badge';
import { statusTone } from '../utils/badgeTone';

interface ProfileViewProps {
  user: User;
  onUserUpdated: (user: User) => void;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function ProfileView({ user, onUserUpdated, onNotify }: ProfileViewProps) {
  const [fullName, setFullName] = useState(user.fullName);
  const [phone, setPhone] = useState(user.phone ?? '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [make, setMake] = useState(user.car?.make ?? '');
  const [model, setModel] = useState(user.car?.model ?? '');
  const [color, setColor] = useState(user.car?.color ?? '');
  const [registrationNo, setRegistrationNo] = useState(user.car?.registrationNo ?? '');
  const [seatCapacity, setSeatCapacity] = useState(user.car?.seatCapacity ?? 5);
  const [savingCar, setSavingCar] = useState(false);
  const [requestingVerification, setRequestingVerification] = useState(false);
  const [deletingCar, setDeletingCar] = useState(false);

  async function handleProfileSubmit(e: FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await api.users.updateMe({
        fullName: fullName.trim(),
        phone: phone.trim() ? phone.trim() : null,
      });
      const refreshed = await api.users.me();
      onUserUpdated(refreshed.user);
      onNotify('success', 'Profile updated.');
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : 'Could not update profile.';
      onNotify('error', msg);
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleCarSubmit(e: FormEvent) {
    e.preventDefault();
    setSavingCar(true);
    try {
      await api.cars.upsertMine({
        make: make.trim(),
        model: model.trim(),
        color: color.trim(),
        registrationNo: registrationNo.trim().toUpperCase(),
        seatCapacity: Number(seatCapacity),
      });
      const refreshed = await api.users.me();
      onUserUpdated(refreshed.user);
      onNotify('success', 'Vehicle saved. You can now offer rides.');
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : 'Could not save vehicle.';
      onNotify('error', msg);
    } finally {
      setSavingCar(false);
    }
  }

  async function handleSubmitVerification() {
    setRequestingVerification(true);
    try {
      const res = await api.cars.submitVerification();
      const refreshed = await api.users.me();
      onUserUpdated(refreshed.user);
      onNotify('info', res.message);
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : 'Could not submit vehicle for verification.';
      onNotify('error', msg);
    } finally {
      setRequestingVerification(false);
    }
  }

  async function handleDeleteCar() {
    setDeletingCar(true);
    try {
      await api.cars.deleteMine();
      const refreshed = await api.users.me();
      onUserUpdated(refreshed.user);
      setMake('');
      setModel('');
      setColor('');
      setRegistrationNo('');
      setSeatCapacity(5);
      onNotify('info', 'Vehicle removed from your account.');
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : 'Could not remove vehicle.';
      onNotify('error', msg);
    } finally {
      setDeletingCar(false);
    }
  }

  const carStatus = user.car?.verificationStatus;
  const carStatusLabel =
    carStatus === 'VERIFIED'
      ? 'Verified'
      : carStatus === 'PENDING'
        ? 'Pending Review'
        : carStatus === 'REJECTED'
          ? 'Rejected'
          : 'Self-listed';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Profile & Vehicle
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage your RideMate profile and register a car if you plan to drive.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                <UserIcon className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  RideMate profile
                </h2>
                <p className="text-xs text-slate-500">Role: {user.role}</p>
              </div>
            </div>
            {user.isEmailVerified && (
              <Badge tone="emerald">
                <CheckCircle2 className="h-3 w-3" />
                Verified
              </Badge>
            )}
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3 rounded-xl bg-slate-50 p-3.5 sm:grid-cols-2">
            <div>
              <span className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                <Mail className="h-3 w-3" />
                Email
              </span>
              <p className="mt-0.5 truncate text-sm font-medium text-slate-800">{user.email}</p>
            </div>
            <div>
              <span className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                <IdCard className="h-3 w-3" />
                Member ID
              </span>
              <p className="mt-0.5 font-mono text-sm font-semibold text-slate-800">
                {user.studentId}
              </p>
            </div>
          </div>

          <form onSubmit={handleProfileSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="profile-name"
                className="block text-sm font-medium text-slate-700"
              >
                Full Name
              </label>
              <input
                id="profile-name"
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20"
              />
            </div>

            <div>
              <label
                htmlFor="profile-phone"
                className="block text-sm font-medium text-slate-700"
              >
                Phone Number <span className="text-rose-600">(required to offer a ride)</span>
              </label>
              <div className="relative mt-1.5">
                <Phone className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="profile-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+919876543210"
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white pr-3.5 pl-10 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20"
                />
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Shared with confirmed riders/drivers for pickup coordination.
              </p>
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
            >
              <Save className="h-4 w-4" />
              {savingProfile ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                <CarIcon className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Driver Vehicle
                </h2>
                <p className="text-xs text-slate-500">
                  Required before offering a RideMate trip
                </p>
              </div>
            </div>
            {user.car && (
              <Badge tone={statusTone(carStatus ?? 'UNVERIFIED')}>{carStatusLabel}</Badge>
            )}
          </div>

          {user.car?.verificationNote && (
            <p className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
              Review note: {user.car.verificationNote}
            </p>
          )}

          <form onSubmit={handleCarSubmit} className="mt-5 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="car-make"
                  className="block text-sm font-medium text-slate-700"
                >
                  Make
                </label>
                <input
                  id="car-make"
                  type="text"
                  required
                  minLength={2}
                  maxLength={40}
                  value={make}
                  onChange={(e) => setMake(e.target.value)}
                  placeholder="Tata"
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20"
                />
              </div>

              <div>
                <label
                  htmlFor="car-model"
                  className="block text-sm font-medium text-slate-700"
                >
                  Model
                </label>
                <input
                  id="car-model"
                  type="text"
                  required
                  minLength={1}
                  maxLength={40}
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder="Nexon"
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="car-color"
                  className="block text-sm font-medium text-slate-700"
                >
                  Color
                </label>
                <input
                  id="car-color"
                  type="text"
                  required
                  minLength={2}
                  maxLength={30}
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  placeholder="Blue"
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20"
                />
              </div>

              <div>
                <label
                  htmlFor="car-reg"
                  className="block text-sm font-medium text-slate-700"
                >
                  Plate No.
                </label>
                <input
                  id="car-reg"
                  type="text"
                  required
                  minLength={5}
                  maxLength={20}
                  value={registrationNo}
                  onChange={(e) => setRegistrationNo(e.target.value.toUpperCase())}
                  placeholder="AP39AB1234"
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm text-slate-900 focus:border-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20"
                />
              </div>

              <div>
                <label
                  htmlFor="car-seats"
                  className="block text-sm font-medium text-slate-700"
                >
                  Total Seats
                </label>
                <input
                  id="car-seats"
                  type="number"
                  required
                  min={2}
                  max={9}
                  value={seatCapacity}
                  onChange={(e) => setSeatCapacity(Number(e.target.value))}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm text-slate-900 focus:border-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  disabled={savingCar}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
                >
                  <Save className="h-4 w-4" />
                  {savingCar ? 'Saving...' : user.car ? 'Update Vehicle' : 'Register Vehicle'}
                </button>

                {user.car && (carStatus === 'UNVERIFIED' || carStatus === 'REJECTED') && (
                  <button
                    type="button"
                    disabled={requestingVerification}
                    onClick={handleSubmitVerification}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-4 text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-100 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    {requestingVerification ? 'Submitting...' : 'Request Verification'}
                  </button>
                )}
              </div>

              {user.car && (
                <button
                  type="button"
                  disabled={deletingCar}
                  onClick={handleDeleteCar}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-red-200 bg-white px-4 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                  {deletingCar ? 'Removing...' : 'Remove Car'}
                </button>
              )}
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
