import { describe, expect, it } from 'vitest';
import { registerSchema } from '../src/modules/auth/auth.schemas.js';

describe('registration validation', () => {
  it('accepts any email and makes a member ID optional', () => {
    const value = registerSchema.parse({ body: { fullName: 'Test Rider', email: 'TEST@EXAMPLE.COM', password: 'Password1' } });
    expect(value.body.email).toBe('test@example.com');
    expect(value.body.studentId).toBeUndefined();
  });

  it('rejects a weak password', () => {
    expect(() => registerSchema.parse({ body: { fullName: 'Test Rider', email: 'test@example.com', password: 'weak' } })).toThrow();
  });
});
