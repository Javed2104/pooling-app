ALTER TABLE "EmailVerificationCode"
  ADD COLUMN "failedAttempts" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "PasswordResetCode"
  ADD COLUMN "failedAttempts" INTEGER NOT NULL DEFAULT 0;

DROP INDEX IF EXISTS "Booking_rideId_passengerId_key";

CREATE INDEX IF NOT EXISTS "Booking_rideId_passengerId_idx" ON "Booking"("rideId", "passengerId");

CREATE UNIQUE INDEX "Booking_active_rideId_passengerId_key"
  ON "Booking"("rideId", "passengerId")
  WHERE "status" IN ('REQUESTED', 'CONFIRMED');
