import { describe, expect, it } from 'vitest';
import { createOneTimeCode, hashSecret } from '../src/lib/security.js';

describe('security helpers', () => {
  it('creates a six-digit one-time code', () => {
    expect(createOneTimeCode()).toMatch(/^\d{6}$/);
  });

  it('hashes secrets deterministically without storing plaintext', () => {
    expect(hashSecret('secret')).toMatch(/^[a-f0-9]{64}$/);
    expect(hashSecret('secret')).toBe(hashSecret('secret'));
    expect(hashSecret('secret')).not.toBe('secret');
  });
});
