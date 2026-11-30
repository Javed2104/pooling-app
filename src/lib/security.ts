import { createHash, randomInt } from 'node:crypto';

export function hashSecret(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function createOneTimeCode(): string {
  return randomInt(100_000, 1_000_000).toString();
}
