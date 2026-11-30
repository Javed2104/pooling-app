import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockEnv = {
  NODE_ENV: 'test' as const,
  PORT: 4000,
  DATABASE_URL: 'postgresql://postgres:postgres@localhost:5433/ridemate',
  JWT_SECRET: 'a-very-long-test-secret-at-least-32-characters',
  JWT_REFRESH_SECRET: 'b-very-long-test-refresh-secret-at-least-32-chars',
  JWT_EXPIRES_IN: '15m',
  JWT_REFRESH_EXPIRES_IN: '30d',
  REFRESH_SESSION_DAYS: 30,
  CORS_ORIGIN: 'http://localhost:5173',
  RATE_LIMIT_WINDOW_MS: 900000,
  RATE_LIMIT_MAX: 100,
  OTP_EXPIRES_MINUTES: 10,
  EMAIL_OTP_COOLDOWN_SECONDS: 60,
  EMAIL_OTP_MAX_ATTEMPTS: 5,
  PASSWORD_RESET_EXPIRES_MINUTES: 15,
  EMAIL_PROVIDER: 'resend' as 'console' | 'resend',
  EMAIL_FROM: 'RideMate <noreply@example.com>',
  RESEND_API_KEY: 're_test_123',
  EXPO_PUSH_ENABLED: false,
};

vi.mock('../src/config/env.js', () => ({ env: mockEnv }));

describe('email OTP delivery service', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    mockEnv.EMAIL_PROVIDER = 'resend';
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('sends HTML and text verification OTP via Resend', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: 'email_1' }), { status: 200 }));
    globalThis.fetch = fetchMock as typeof fetch;

    const { sendEmailVerificationCode } = await import('../src/services/email.service.js');
    await sendEmailVerificationCode('student@example.com', '482910');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.resend.com/emails');
    const body = JSON.parse(String(init.body)) as { to: string[]; subject: string; text: string; html: string };
    expect(body.to).toEqual(['student@example.com']);
    expect(body.text).toContain('482910');
    expect(body.html).toContain('482910');
  });

  it('throws descriptive error when Resend rejects a request', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(new Response('invalid domain', { status: 403 })) as typeof fetch;

    const { sendPasswordResetCode } = await import('../src/services/email.service.js');
    await expect(sendPasswordResetCode('student@example.com', '123456')).rejects.toThrow('403');
  });

  it('logs OTP in console mode without network calls', async () => {
    mockEnv.EMAIL_PROVIDER = 'console';
    const infoSpy = vi.spyOn(console, 'info').mockImplementation(() => {});
    const fetchMock = vi.fn();
    globalThis.fetch = fetchMock as typeof fetch;

    const { sendEmailVerificationCode } = await import('../src/services/email.service.js');
    await sendEmailVerificationCode('student@example.com', '654321');

    expect(fetchMock).not.toHaveBeenCalled();
    expect(infoSpy).toHaveBeenCalledWith(expect.stringContaining('654321'));
  });
});
