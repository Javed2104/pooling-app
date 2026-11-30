CREATE TYPE "TripDirection" AS ENUM ('TO_COLLEGE', 'FROM_COLLEGE');

ALTER TABLE "Ride"
  ADD COLUMN "tripGroupId" TEXT,
  ADD COLUMN "tripDirection" "TripDirection" NOT NULL DEFAULT 'TO_COLLEGE';
ALTER TABLE "Ride" ALTER COLUMN "destination" SET DEFAULT 'College';
CREATE INDEX "Ride_tripGroupId_idx" ON "Ride"("tripGroupId");

ALTER TABLE "Booking" ALTER COLUMN "paymentStatus" SET DEFAULT 'NOT_REQUIRED';
UPDATE "Booking" SET "paymentStatus" = 'NOT_REQUIRED' WHERE "paymentStatus" = 'PENDING';
