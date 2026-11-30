import 'dotenv/config';
import { PrismaClient, UserRole } from '@prisma/client';

const email = process.argv[2]?.trim().toLowerCase();
if (!email) {
  console.error('Usage: npm run admin:grant -- admin@example.com');
  process.exit(1);
}

const prisma = new PrismaClient();

try {
  const user = await prisma.user.update({ where: { email }, data: { role: UserRole.ADMIN }, select: { email: true, fullName: true, role: true } });
  console.log(`Granted ${user.role} to ${user.fullName} <${user.email}>.`);
} finally {
  await prisma.$disconnect();
}
