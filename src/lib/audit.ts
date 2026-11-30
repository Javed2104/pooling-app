import type { Prisma } from '@prisma/client';
import { prisma } from './prisma.js';

export function writeAuditLog(input: { actorId?: string; action: string; target?: string; metadata?: Prisma.InputJsonValue }) {
  return prisma.auditLog.create({ data: input }).catch((error: unknown) => {
    console.error('Unable to write audit log', error);
  });
}
