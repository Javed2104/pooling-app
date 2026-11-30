export type UserRole = 'STUDENT' | 'DRIVER' | 'BOTH' | 'ADMIN';
export type RideStatus = 'SCHEDULED' | 'FULL' | 'CANCELLED' | 'COMPLETED';
export type BookingStatus = 'REQUESTED' | 'CONFIRMED' | 'DECLINED' | 'CANCELLED' | 'COMPLETED';
export type PaymentStatus = 'NOT_REQUIRED' | 'PENDING' | 'PAID' | 'REFUNDED';
export type TripDirection = 'TO_COLLEGE' | 'FROM_COLLEGE';

export interface Car {
  id: string;
  ownerId: string;
  make: string;
  model: string;
  color: string;
  registrationNo: string;
  seatCapacity: number;
  verificationStatus?: 'UNVERIFIED' | 'PENDING' | 'VERIFIED' | 'REJECTED';
  verificationNote?: string | null;
  verifiedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface User {
  id: string;
  fullName: string;
  email: string;
  studentId: string;
  phone?: string | null;
  role: UserRole;
  isEmailVerified: boolean;
  createdAt?: string;
  car?: Car | null;
}

export interface RideDriver {
  id: string;
  fullName: string;
  isEmailVerified?: boolean;
  phone?: string | null;
}

export interface RideCar {
  make: string;
  model: string;
  color: string;
  seatCapacity?: number;
  registrationNo?: string;
}

export interface RideBookingSummary {
  id: string;
  status: BookingStatus;
  seatsBooked: number;
}

export interface Ride {
  id: string;
  tripGroupId?: string | null;
  tripDirection: TripDirection;
  driverId: string;
  carId: string;
  pickupLocation: string;
  pickupLatitude?: number | null;
  pickupLongitude?: number | null;
  destination: string;
  departureTime: string;
  bookingClosesAt: string;
  seatsTotal: number;
  seatsAvailable: number;
  pricePerSeatInr: number;
  womenOnly: boolean;
  notes?: string | null;
  status: RideStatus;
  createdAt: string;
  updatedAt: string;
  driver: RideDriver;
  car: RideCar;
  bookings?: RideBookingSummary[];
}

export interface BookingPassenger {
  id: string;
  fullName: string;
  email?: string;
  phone?: string | null;
  studentId?: string;
}

export interface Booking {
  id: string;
  rideId: string;
  passengerId: string;
  seatsBooked: number;
  pickupPoint?: string | null;
  message?: string | null;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  totalAmountInr: number;
  createdAt: string;
  updatedAt: string;
  ride: Ride;
  passenger: BookingPassenger;
}

export interface PaginatedRides {
  items: Ride[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ValidationDetails {
  formErrors?: string[];
  fieldErrors?: Record<string, string[] | undefined>;
}
