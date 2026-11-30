import type { Prisma } from '@prisma/client';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';

export async function notifyUser(input: { userId: string; type: string; title: string; body: string; data?: Prisma.InputJsonValue }) {
  const notification = await prisma.notification.create({ data: input });
  if (!env.EXPO_PUSH_ENABLED) return notification;

  const tokens = await prisma.deviceToken.findMany({ where: { userId: input.userId }, select: { token: true } });
  if (!tokens.length) return notification;
  try {
    const response = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(tokens.map(({ token }) => ({ to: token, sound: 'default', title: input.title, body: input.body, data: input.data }))),
    });
    if (!response.ok) console.error(`Expo push delivery failed (${response.status}).`);
  } catch (error) {
    console.error('Expo push delivery failed.', error);
  }
  return notification;
}
