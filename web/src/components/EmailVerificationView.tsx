import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, MailCheck } from 'lucide-react';
import { api, ApiClientError } from '../api/client';
import type { User } from '../types';

type Props = {
  user: User;
  onVerified: (user: User) => void;
  onNotify: (
    type: 'success' | 'error' | 'info',
    message: string
  ) => void;
  onSignOut: () => void;
};

export function EmailVerificationView({
  user,
  onVerified,
  onNotify,
  onSignOut,
}: Props) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);

    try {
      await api.auth.confirmEmailVerification(code);
      const refreshed = await api.users.me();
      onVerified(refreshed.user);
      onNotify('success', 'Your email is verified.');
    } catch (error) {
      onNotify(
        'error',
        error instanceof ApiClientError
          ? error.message
          : 'Could not verify your email.'
      );
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    if (cooldown > 0 || resending) return;
    setResending(true);
    try {
      const result = await api.auth.requestEmailVerification();
      setCooldown(result.cooldownSeconds ?? 60);
      onNotify('info', result.message);
    } catch (error) {
      onNotify(
        'error',
        error instanceof ApiClientError
          ? error.message
          : 'Could not send a new code.'
      );
    } finally {
      setResending(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md items-center px-4 py-8">
      <section className="w-full rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <button
          type="button"
          onClick={onSignOut}
          className="mb-5 inline-flex min-h-[40px] items-center gap-2 rounded-lg px-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Sign out & use another account
        </button>

        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
          <MailCheck className="h-6 w-6" />
        </div>

        <h1 className="mt-4 font-display text-2xl font-bold text-slate-900">
          Verify your email
        </h1>

        <p className="mt-2 text-sm leading-6 text-slate-600">
          Enter the six-digit code sent to{' '}
          <strong>{user.email}</strong>. You must verify before requesting or
          publishing a ride.
        </p>

        <form className="mt-6 space-y-4" onSubmit={submit}>
          <label
            className="block text-sm font-medium text-slate-700"
            htmlFor="verification-code"
          >
            Verification code

            <input
              id="verification-code"
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 px-3 text-center font-mono text-lg tracking-[0.3em] focus:border-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              value={code}
              onChange={(event) =>
                setCode(event.target.value.replace(/\D/g, ''))
              }
            />
          </label>

          <button
            disabled={busy}
            className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
            type="submit"
          >
            {busy ? 'Verifying...' : 'Verify email'}
          </button>
        </form>

        <button
          className="mt-4 w-full text-sm font-semibold text-teal-700 hover:underline disabled:cursor-not-allowed disabled:text-slate-400 disabled:no-underline"
          disabled={cooldown > 0 || resending}
          onClick={resend}
          type="button"
        >
          {resending
            ? 'Sending...'
            : cooldown > 0
              ? `Resend code in ${cooldown}s`
              : 'Send a new code'}
        </button>
      </section>
    </main>
  );
}
