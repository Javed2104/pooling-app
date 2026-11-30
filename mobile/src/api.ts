import * as SecureStore from 'expo-secure-store';

const accessKey = 'ridemate_access_token';
const refreshKey = 'ridemate_refresh_token';
const baseUrl = process.env.EXPO_PUBLIC_API_BASE_URL?.replace(/\/$/, '');

export type User = { id: string; fullName: string; email: string; studentId: string; phone?: string | null; role: string; isEmailVerified: boolean; car?: Car | null };
export type Car = { make: string; model: string; color: string; registrationNo: string; seatCapacity: number; verificationStatus: string };
export type Ride = { id: string; tripGroupId?: string | null; tripDirection: 'TO_COLLEGE' | 'FROM_COLLEGE'; driverId: string; pickupLocation: string; destination: string; departureTime: string; bookingClosesAt: string; seatsTotal: number; seatsAvailable: number; pricePerSeatInr: number; womenOnly: boolean; notes?: string; driver: { fullName: string }; car: { make: string; model: string; color: string } };
export type Booking = { id: string; status: string; seatsBooked: number; totalAmountInr: number; ride: Ride & { driver: { fullName: string; phone?: string } }; passenger: { fullName: string } };

export class ApiError extends Error { constructor(readonly status: number, message: string) { super(message); } }

function assertBaseUrl() {
  if (!baseUrl) throw new ApiError(0, 'Set EXPO_PUBLIC_API_BASE_URL before using the mobile app.');
  return baseUrl;
}

export async function saveTokens(accessToken: string, refreshToken: string) {
  await Promise.all([SecureStore.setItemAsync(accessKey, accessToken), SecureStore.setItemAsync(refreshKey, refreshToken)]);
}
export async function clearTokens() { await Promise.all([SecureStore.deleteItemAsync(accessKey), SecureStore.deleteItemAsync(refreshKey)]); }
export async function hasSession() { return Boolean(await SecureStore.getItemAsync(refreshKey)); }

let refreshPromise: Promise<string | null> | null = null;

async function refresh(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;
  const token = await SecureStore.getItemAsync(refreshKey);
  if (!token) return null;

  refreshPromise = (async () => {
    try {
      const response = await fetch(`${assertBaseUrl()}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: token }),
      });
      if (!response.ok) {
        if (response.status === 400 || response.status === 401 || response.status === 403) {
          await clearTokens();
        }
        return null;
      }
      const data = await response.json() as { accessToken: string; refreshToken: string };
      await saveTokens(data.accessToken, data.refreshToken);
      return data.accessToken;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

async function request<T>(path: string, init: RequestInit = {}, auth = true, retry = true): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body) headers.set('Content-Type', 'application/json');
  if (auth) {
    const token = await SecureStore.getItemAsync(accessKey);
    if (token) headers.set('Authorization', `Bearer ${token}`);
  }
  const response = await fetch(`${assertBaseUrl()}${path}`, { ...init, headers });
  if (response.status === 401 && auth && retry && await refresh()) {
    return request<T>(path, init, auth, false);
  }
  if (response.status === 204) return undefined as T;
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(response.status, payload?.error?.message ?? 'Something went wrong.');
  return payload as T;
}

export const api = {
  auth: {
    login: (email: string, password: string) =>
      request<{ user: User; accessToken: string; refreshToken: string }>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }, false),
    register: (input: { fullName: string; email: string; password: string; phone?: string }) =>
      request<{ user: User; accessToken: string; refreshToken: string; verificationEmailSent?: boolean }>('/auth/register', { method: 'POST', body: JSON.stringify(input) }, false),
    me: () => request<{ user: User }>('/users/me'),
    updateProfile: (input: { fullName?: string; phone?: string | null }) =>
      request<{ user: User }>('/users/me', { method: 'PATCH', body: JSON.stringify(input) }),
    resendVerification: () =>
      request<{ message: string; cooldownSeconds?: number }>('/auth/email-verification/request', { method: 'POST' }),
    verifyEmail: (code: string) =>
      request<{ message: string }>('/auth/email-verification/confirm', { method: 'POST', body: JSON.stringify({ code }) }),
    requestPasswordReset: (email: string) =>
      request<{ message: string }>('/auth/password-reset/request', { method: 'POST', body: JSON.stringify({ email }) }, false),
    confirmPasswordReset: (input: { email: string; code: string; password: string }) =>
      request<void>('/auth/password-reset/confirm', { method: 'POST', body: JSON.stringify(input) }, false),
    logout: async () => {
      const refreshToken = await SecureStore.getItemAsync(refreshKey);
      if (refreshToken) {
        await request<void>('/auth/logout', { method: 'POST', body: JSON.stringify({ refreshToken }) }).catch(() => undefined);
      }
      await clearTokens();
    },
  },
  rides: {
    list: () => request<{ items: Ride[] }>('/rides?limit=30'),
    mine: () => request<{ rides: Ride[] }>('/rides/mine'),
    create: (input: {
      tripDirection: 'TO_COLLEGE' | 'FROM_COLLEGE';
      pickupLocation: string;
      destination: string;
      departureTime: string;
      bookingClosesAt: string;
      seatsTotal: number;
      pricePerSeatInr: number;
      womenOnly: boolean;
      notes?: string;
      returnTrip?: {
        pickupLocation: string;
        destination: string;
        departureTime: string;
        bookingClosesAt: string;
        seatsTotal: number;
        pricePerSeatInr: number;
        womenOnly: boolean;
      };
    }) => request<{ ride: Ride; rides: Ride[] }>('/rides', { method: 'POST', body: JSON.stringify(input) }),
    cancel: (rideId: string) => request<void>(`/rides/${rideId}/cancel`, { method: 'POST' }),
    complete: (rideId: string) => request<void>(`/rides/${rideId}/complete`, { method: 'POST' }),
  },
  bookings: {
    mine: () => request<{ bookings: Booking[] }>('/bookings/me'),
    driver: () => request<{ bookings: Booking[] }>('/bookings/driver'),
    create: (rideId: string) => request<{ booking: Booking }>(`/bookings/rides/${rideId}`, { method: 'POST', body: JSON.stringify({ seatsBooked: 1 }) }),
    confirm: (id: string) => request(`/bookings/${id}/confirm`, { method: 'POST' }),
    decline: (id: string) => request(`/bookings/${id}/decline`, { method: 'POST' }),
    cancel: (id: string) => request(`/bookings/${id}/cancel`, { method: 'POST' }),
  },
  cars: {
    save: (input: Car) => request('/cars/me', { method: 'PUT', body: JSON.stringify(input) }),
    submitVerification: () => request('/cars/me/submit-verification', { method: 'POST' }),
    remove: () => request<void>('/cars/me', { method: 'DELETE' }),
  },
  notifications: {
    registerDevice: (token: string, platform: 'ios' | 'android') =>
      request('/notifications/device-tokens', { method: 'POST', body: JSON.stringify({ token, platform }) }),
  },
};
