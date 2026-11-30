CREATE TYPE "UserRole" AS ENUM ('STUDENT', 'DRIVER', 'BOTH', 'ADMIN');
CREATE TYPE "RideStatus" AS ENUM ('SCHEDULED', 'FULL', 'CANCELLED', 'COMPLETED');
CREATE TYPE "BookingStatus" AS ENUM ('REQUESTED', 'CONFIRMED', 'DECLINED', 'CANCELLED', 'COMPLETED');
CREATE TYPE "PaymentStatus" AS ENUM ('NOT_REQUIRED', 'PENDING', 'PAID', 'REFUNDED');

CREATE TABLE "User" (
  "id" TEXT NOT NULL, "fullName" TEXT NOT NULL, "email" TEXT NOT NULL, "passwordHash" TEXT NOT NULL,
  "studentId" TEXT NOT NULL, "phone" TEXT, "role" "UserRole" NOT NULL DEFAULT 'STUDENT',
  "isEmailVerified" BOOLEAN NOT NULL DEFAULT false, "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Car" (
  "id" TEXT NOT NULL, "ownerId" TEXT NOT NULL, "make" TEXT NOT NULL, "model" TEXT NOT NULL,
  "color" TEXT NOT NULL, "registrationNo" TEXT NOT NULL, "seatCapacity" INTEGER NOT NULL,
  "verifiedAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "Car_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Ride" (
  "id" TEXT NOT NULL, "driverId" TEXT NOT NULL, "carId" TEXT NOT NULL, "pickupLocation" TEXT NOT NULL,
  "pickupLatitude" DOUBLE PRECISION, "pickupLongitude" DOUBLE PRECISION,
  "destination" TEXT NOT NULL DEFAULT 'SRM University-AP', "departureTime" TIMESTAMP(3) NOT NULL,
  "bookingClosesAt" TIMESTAMP(3) NOT NULL, "seatsTotal" INTEGER NOT NULL, "seatsAvailable" INTEGER NOT NULL,
  "pricePerSeatInr" INTEGER NOT NULL, "womenOnly" BOOLEAN NOT NULL DEFAULT false, "notes" TEXT,
  "status" "RideStatus" NOT NULL DEFAULT 'SCHEDULED', "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "Ride_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Booking" (
  "id" TEXT NOT NULL, "rideId" TEXT NOT NULL, "passengerId" TEXT NOT NULL, "seatsBooked" INTEGER NOT NULL DEFAULT 1,
  "pickupPoint" TEXT, "message" TEXT, "status" "BookingStatus" NOT NULL DEFAULT 'REQUESTED',
  "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'PENDING', "totalAmountInr" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Booking_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE UNIQUE INDEX "User_studentId_key" ON "User"("studentId");
CREATE INDEX "User_email_idx" ON "User"("email");
CREATE UNIQUE INDEX "Car_ownerId_key" ON "Car"("ownerId");
CREATE UNIQUE INDEX "Car_registrationNo_key" ON "Car"("registrationNo");
CREATE INDEX "Ride_departureTime_status_idx" ON "Ride"("departureTime", "status");
CREATE INDEX "Ride_pickupLocation_idx" ON "Ride"("pickupLocation");
CREATE INDEX "Ride_driverId_idx" ON "Ride"("driverId");
CREATE UNIQUE INDEX "Booking_rideId_passengerId_key" ON "Booking"("rideId", "passengerId");
CREATE INDEX "Booking_passengerId_status_idx" ON "Booking"("passengerId", "status");
CREATE INDEX "Booking_rideId_status_idx" ON "Booking"("rideId", "status");
ALTER TABLE "Car" ADD CONSTRAINT "Car_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Ride" ADD CONSTRAINT "Ride_driverId_fkey" FOREIGN KEY ("driverId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Ride" ADD CONSTRAINT "Ride_carId_fkey" FOREIGN KEY ("carId") REFERENCES "Car"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_rideId_fkey" FOREIGN KEY ("rideId") REFERENCES "Ride"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_passengerId_fkey" FOREIGN KEY ("passengerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
