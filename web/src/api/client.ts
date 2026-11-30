import type { Booking, Car, PaginatedRides, Ride, User, ValidationDetails } from '../types';

const STORAGE_ACCESS = 'ridemate_access_token';
const STORAGE_REFRESH = 'ridemate_refresh_token';

export function extractValidationMessages(details?: ValidationDetails | unknown): string[] {
  if (!details || typeof details !== 'object') return [];
  if (Array.isArray(details)) {
    return details
      .map((item) => (item && typeof item === 'object' && 'message' in item ? String(item.message) : ''))
      .filter(Boolean);
  }
  const typed = details as ValidationDetails;
  const formErrors = Array.isArray(typed.formErrors) ? typed.formErrors : [];
  const fieldErrors = typed.fieldErrors && typeof typed.fieldErrors === 'object'
    ? Object.entries(typed.fieldErrors).flatMap(([field, msgs]) =>
        Array.isArray(msgs) ? msgs.map((m) => `${field}: ${m}`) : []
      )
    : [];
  return [...formErrors, ...fieldErrors];
}

export class ApiClientError extends Error {
  status: number;
  details?: ValidationDetails;

  constructor(status: number, message: string, details?: ValidationDetails) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.details = details;
  }
}

export function getStoredTokens() {
  return {
    accessToken: localStorage.getItem(STORAGE_ACCESS),
    refreshToken: localStorage.getItem(STORAGE_REFRESH),
  };
}

export function setStoredTokens(accessToken: string, refreshToken: string) {
  localStorage.setItem(STORAGE_ACCESS, accessToken);
  localStorage.setItem(STORAGE_REFRESH, refreshToken);
}

export function clearStoredTokens() {
  localStorage.removeItem(STORAGE_ACCESS);
  localStorage.removeItem(STORAGE_REFRESH);
}

let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;
  const { refreshToken } = getStoredTokens();
  if (!refreshToken) return null;

  refreshPromise = (async () => {
    try {
      const res = await fetch('/api/v1/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) {
        if (res.status === 400 || res.status === 401 || res.status === 403) {
          clearStoredTokens();
        }
        return null;
      }
      const data = await res.json();
      setStoredTokens(data.accessToken, data.refreshToken);
      return data.accessToken as string;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  { auth = true, retry = true }: { auth?: boolean; retry?: boolean } = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (auth) {
    const { accessToken } = getStoredTokens();
    if (accessToken) {
      headers.set('Authorization', `Bearer ${accessToken}`);
    }
  }

  const res = await fetch(`/api/v1${path}`, { ...options, headers });

  if (res.status === 401 && auth && retry) {
    const nextToken = await refreshAccessToken();
    if (nextToken) {
      return request<T>(path, options, { auth, retry: false });
    }
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errObj = payload?.error ?? {};
    throw new ApiClientError(
      res.status,
      errObj.message || 'Something went wrong. Please try again.',
      errObj.details
    );
  }

  return payload as T;
}

export const api = {
  auth: {
    register: (body: {
      fullName: string;
      email: string;
      password: string;
      studentId?: string;
      phone?: string;
    }) =>
      request<{
        user: User;
        accessToken: string;
        refreshToken: string;
        verificationRequired?: boolean;
        verificationEmailSent?: boolean;
      }>(
        '/auth/register',
        { method: 'POST', body: JSON.stringify(body) },
        { auth: false }
      ),
    login: (body: { email: string; password: string }) =>
      request<{
        user: User;
        accessToken: string;
        refreshToken: string;
        verificationRequired?: boolean;
      }>(
        '/auth/login',
        { method: 'POST', body: JSON.stringify(body) },
        { auth: false }
      ),
    logout: () => {
      const { refreshToken } = getStoredTokens();
      return refreshToken
        ? request<void>('/auth/logout', { method: 'POST', body: JSON.stringify({ refreshToken }) })
        : Promise.resolve();
    },
    requestEmailVerification: () =>
      request<{ message: string; cooldownSeconds?: number }>('/auth/email-verification/request', {
        method: 'POST',
      }),
    confirmEmailVerification: (code: string) =>
      request<{ message: string }>('/auth/email-verification/confirm', {
        method: 'POST',
        body: JSON.stringify({ code }),
      }),
    requestPasswordReset: (email: string) =>
      request<{ message: string }>(
        '/auth/password-reset/request',
        { method: 'POST', body: JSON.stringify({ email }) },
        { auth: false }
      ),
    confirmPasswordReset: (body: { email: string; code: string; password: string }) =>
      request<void>(
        '/auth/password-reset/confirm',
        { method: 'POST', body: JSON.stringify(body) },
        { auth: false }
      ),
  },
  users: {
    me: () => request<{ user: User }>('/users/me'),
    updateMe: (body: { fullName?: string; phone?: string | null }) =>
      request<{ user: User }>('/users/me', {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
  },
  cars: {
    getMine: () => request<{ car: Car | null }>('/cars/me'),
    upsertMine: (body: {
      make: string;
      model: string;
      color: string;
      registrationNo: string;
      seatCapacity: number;
    }) =>
      request<{ car: Car }>('/cars/me', {
        method: 'PUT',
        body: JSON.stringify(body),
      }),
    submitVerification: () =>
      request<{ car: Car; message: string }>('/cars/me/submit-verification', {
        method: 'POST',
      }),
    deleteMine: () => request<void>('/cars/me', { method: 'DELETE' }),
  },
  rides: {
    list: (params: {
      pickup?: string;
      date?: string;
      minSeats?: number;
      womenOnly?: boolean;
      direction?: 'TO_COLLEGE' | 'FROM_COLLEGE';
      page?: number;
      limit?: number;
    }) => {
      const qs = new URLSearchParams();
      if (params.pickup) qs.set('pickup', params.pickup);
      if (params.date) qs.set('date', params.date);
      if (params.minSeats) qs.set('minSeats', String(params.minSeats));
      if (params.womenOnly !== undefined) qs.set('womenOnly', String(params.womenOnly));
      if (params.direction) qs.set('direction', params.direction);
      if (params.page) qs.set('page', String(params.page));
      if (params.limit) qs.set('limit', String(params.limit));
      const query = qs.toString();
      return request<PaginatedRides>(`/rides${query ? `?${query}` : ''}`);
    },
    mine: () => request<{ rides: Ride[] }>('/rides/mine'),
    get: (rideId: string) => request<{ ride: Ride }>(`/rides/${rideId}`),
    create: (body: {
      tripDirection?: 'TO_COLLEGE' | 'FROM_COLLEGE';
      pickupLocation: string;
      destination?: string;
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
    }) =>
      request<{ ride: Ride; rides: Ride[] }>('/rides', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    update: (
      rideId: string,
      body: {
        pickupLocation?: string;
        destination?: string;
        departureTime?: string;
        bookingClosesAt?: string;
        pricePerSeatInr?: number;
        womenOnly?: boolean;
        notes?: string | null;
      }
    ) =>
      request<{ ride: Ride }>(`/rides/${rideId}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    cancel: (rideId: string) =>
      request<void>(`/rides/${rideId}/cancel`, { method: 'POST' }),
    complete: (rideId: string) =>
      request<void>(`/rides/${rideId}/complete`, { method: 'POST' }),
  },
  bookings: {
    mine: () => request<{ bookings: Booking[] }>('/bookings/me'),
    driver: () => request<{ bookings: Booking[] }>('/bookings/driver'),
    create: (
      rideId: string,
      body: { seatsBooked: number; pickupPoint?: string; message?: string }
    ) =>
      request<{ booking: Booking }>(`/bookings/rides/${rideId}`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    confirm: (bookingId: string) =>
      request<{ booking: Booking }>(`/bookings/${bookingId}/confirm`, {
        method: 'POST',
      }),
    decline: (bookingId: string) =>
      request<{ booking: Booking }>(`/bookings/${bookingId}/decline`, {
        method: 'POST',
      }),
    cancel: (bookingId: string) =>
      request<{ booking: Booking }>(`/bookings/${bookingId}/cancel`, {
        method: 'POST',
      }),
  },
};
