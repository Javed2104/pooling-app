import { PrismaClient, RideStatus, UserRole } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('DemoPass123!', 12);
  const driver = await prisma.user.upsert({
    where: { email: 'driver@example.com' },
    update: {},
    create: {
      fullName: 'Demo Driver', email: 'driver@example.com', studentId: 'RIDEMATE001',
      phone: '+919999999999', passwordHash, role: UserRole.BOTH, isEmailVerified: true,
      car: { create: { make: 'Tata', model: 'Nexon', color: 'Blue', registrationNo: 'AP39RIDE01', seatCapacity: 5, verificationStatus: 'VERIFIED', verifiedAt: new Date() } }
    },
    include: { car: true }
  });

  if (driver.car) {
    await prisma.car.update({ where: { id: driver.car.id }, data: { verificationStatus: 'VERIFIED', verifiedAt: new Date() } });
  }

  await prisma.user.upsert({
    where: { email: 'student@example.com' },
    update: {},
    create: {
      fullName: 'Demo Student', email: 'student@example.com', studentId: 'RIDEMATE002',
      passwordHash, role: UserRole.STUDENT, isEmailVerified: true
    }
  });

  if (driver.car) {
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    tomorrow.setHours(8, 30, 0, 0);
    const closes = new Date(tomorrow.getTime() - 30 * 60 * 1000);
    await prisma.ride.upsert({
      where: { id: 'demo-ride-vijayawada' },
      update: {},
      create: {
        id: 'demo-ride-vijayawada', driverId: driver.id, carId: driver.car.id,
        pickupLocation: 'Vijayawada Railway Station', destination: 'College', departureTime: tomorrow, bookingClosesAt: closes,
        seatsTotal: 3, seatsAvailable: 3, pricePerSeatInr: 180, status: RideStatus.SCHEDULED,
        notes: 'One cabin bag per passenger, please be on time.'
      }
    });
  }
}

main().finally(() => prisma.$disconnect());
