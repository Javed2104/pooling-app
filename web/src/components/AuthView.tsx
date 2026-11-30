import { useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Car,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import {
  api,
  ApiClientError,
  extractValidationMessages,
  setStoredTokens,
} from '../api/client';
import type { User } from '../types';

interface AuthViewProps {
  onAuthenticated: (user: User) => void;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

type AuthMode = 'login' | 'register' | 'forgot' | 'reset';

export function AuthView({ onAuthenticated, onNotify }: AuthViewProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<string[]>([]);

  // Shared fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Register fields
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');

  // Reset OTP field
  const [resetCode, setResetCode] = useState('');

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode);
    setErrorMsg(null);
    setFieldErrors([]);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setFieldErrors([]);
    setLoading(true);

    try {
      if (mode === 'login') {
        const res = await api.auth.login({ email: email.trim(), password });
        setStoredTokens(res.accessToken, res.refreshToken);
        const me = await api.users.me();
        onNotify('success', `Welcome back, ${me.user.fullName}!`);
        onAuthenticated(me.user);
      } else if (mode === 'register') {
        const res = await api.auth.register({
          fullName: fullName.trim(),
          email: email.trim(),
          password,
          ...(phone.trim() ? { phone: phone.trim() } : {}),
        });
        setStoredTokens(res.accessToken, res.refreshToken);
        const me = await api.users.me();
        if (res.verificationEmailSent === false) {
          onNotify(
            'info',
            'Account created! Verification email could not be sent right now—use "Send a new code" to retry.'
          );
        } else {
          onNotify('success', 'Account created! Check your email for the 6-digit OTP code.');
        }
        onAuthenticated(me.user);
      } else if (mode === 'forgot') {
        await api.auth.requestPasswordReset(email.trim());
        onNotify('info', 'If an account exists for that email, a 6-digit reset code has been sent.');
        setResetCode('');
        setPassword('');
        switchMode('reset');
      } else {
        await api.auth.confirmPasswordReset({
          email: email.trim(),
          code: resetCode.trim(),
          password,
        });
        onNotify('success', 'Password updated! Sign in with your new password.');
        setPassword('');
        setResetCode('');
        switchMode('login');
      }
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(err.message);
        setFieldErrors(extractValidationMessages(err.details));
      } else {
        setErrorMsg('Unable to connect to the RideMate server.');
      }
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(demoEmail: string) {
    switchMode('login');
    setEmail(demoEmail);
    setPassword('DemoPass123!');
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto grid min-h-screen max-w-6xl grid-cols-1 items-center gap-8 px-4 py-8 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:py-12">
        {/* Left Hero Column */}
        <div className="flex flex-col justify-center lg:col-span-6">
          <div className="inline-flex w-fit items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-teal-800 uppercase">
            <ShieldCheck className="h-4 w-4 text-teal-700" />
            Share rides your way
          </div>

          <h1 className="mt-5 font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl lg:text-5xl">
            Share the ride to{' '}
            <span className="text-teal-700">your destination.</span>
          </h1>

          <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
            Offer a ride or find a lift. Choose the trip direction you need, see the per-seat fare, and connect after confirmation.
          </p>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                <MapPin className="h-5 w-5" />
              </div>
              <h2 className="mt-3 font-display text-sm font-bold text-slate-900">
                Pick your direction
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Find rides to or from college by pickup point, date, seats, and preferences.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                <Car className="h-5 w-5" />
              </div>
              <h2 className="mt-3 font-display text-sm font-bold text-slate-900">
                Confirm before you connect
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Drivers confirm requests before contact details are shared and a seat is reserved.
              </p>
            </div>
          </div>
        </div>

        {/* Right Auth Card */}
        <div className="lg:col-span-6">
          <div className="mx-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            {(mode === 'login' || mode === 'register') ? (
              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`min-h-[44px] rounded-lg text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                    mode === 'login'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className={`min-h-[44px] rounded-lg text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                    mode === 'register'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Create Account
                </button>
              </div>
            ) : (
              <div>
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 hover:text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back to Sign In
                </button>
                <h2 className="mt-3 font-display text-xl font-bold text-slate-900">
                  {mode === 'forgot' ? 'Reset your password' : 'Enter reset OTP'}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {mode === 'forgot'
                    ? 'Enter your email address and we will send a six-digit OTP code.'
                    : `Enter the six-digit code sent to ${email} and choose a new password.`}
                </p>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800"
              >
                <p className="font-semibold">{errorMsg}</p>
                {fieldErrors.length > 0 && (
                  <ul className="mt-1.5 list-inside list-disc space-y-0.5 text-xs text-red-700">
                    {fieldErrors.map((msg, i) => (
                      <li key={i}>{msg}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {mode === 'register' && (
                <>
                  <div>
                    <label
                      htmlFor="auth-fullname"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Full Name
                    </label>
                    <div className="relative mt-1.5">
                      <UserIcon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        id="auth-fullname"
                        type="text"
                        required
                        minLength={2}
                        maxLength={80}
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Aarav Sharma"
                        className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white pr-3.5 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="auth-phone"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Phone <span className="text-slate-400">(needed only if you offer rides)</span>
                    </label>
                    <div className="relative mt-1.5">
                      <Phone className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        id="auth-phone"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+919876543210"
                        className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white pr-3.5 pl-10 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-sm font-medium text-slate-700"
                >
                  Email
                </label>
                <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="auth-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white pr-3.5 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20"
                  />
                </div>
              </div>

              {mode === 'reset' && (
                <div>
                  <label
                    htmlFor="auth-reset-code"
                    className="block text-sm font-medium text-slate-700"
                  >
                    6-Digit OTP Code
                  </label>
                  <div className="relative mt-1.5">
                    <KeyRound className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="auth-reset-code"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      required
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="123456"
                      className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white pr-3.5 pl-10 font-mono text-sm tracking-[0.25em] text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20"
                    />
                  </div>
                </div>
              )}

              {mode !== 'forgot' && (
                <div>
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="auth-password"
                      className="block text-sm font-medium text-slate-700"
                    >
                      {mode === 'reset' ? 'New Password' : 'Password'}
                    </label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => switchMode('forgot')}
                        className="text-xs font-semibold text-teal-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative mt-1.5">
                    <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={mode === 'register' || mode === 'reset' ? 8 : 1}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={
                        mode === 'register' || mode === 'reset'
                          ? 'Min 8 chars, A-Z, a-z, 0-9'
                          : 'Enter password'
                      }
                      className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white pr-12 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute top-1/2 right-1 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {(mode === 'register' || mode === 'reset') && (
                    <p className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-500">
                      <CheckCircle2 className="h-3.5 w-3.5 text-teal-700" />
                      8+ characters with uppercase, lowercase, and a number
                    </p>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-all duration-200 ease-out hover:bg-teal-800 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
              >
                {loading
                  ? mode === 'login'
                    ? 'Signing in...'
                    : mode === 'register'
                      ? 'Creating account...'
                      : mode === 'forgot'
                        ? 'Sending OTP...'
                        : 'Updating password...'
                  : mode === 'login'
                    ? 'Sign In to RideMate'
                    : mode === 'register'
                      ? 'Create RideMate Account'
                      : mode === 'forgot'
                        ? 'Send Reset OTP'
                        : 'Reset Password'}
                <ArrowRight className="h-4 w-4" />
              </button>

              {mode === 'reset' && (
                <button
                  type="button"
                  onClick={() => switchMode('forgot')}
                  className="w-full text-center text-xs font-semibold text-teal-700 hover:underline"
                >
                  Need a new reset code?
                </button>
              )}
            </form>

            {import.meta.env.DEV && (mode === 'login' || mode === 'register') && (
              <div className="mt-6 border-t border-slate-100 pt-5">
                <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  Quick Demo Accounts (Local Dev)
                </p>
                <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => fillDemo('driver@example.com')}
                    className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-teal-300 hover:bg-teal-50/60 hover:text-teal-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                  >
                    <Car className="h-3.5 w-3.5 text-teal-700" />
                    Demo Driver
                  </button>
                  <button
                    type="button"
                    onClick={() => fillDemo('student@example.com')}
                    className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-teal-300 hover:bg-teal-50/60 hover:text-teal-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                  >
                    <UserIcon className="h-3.5 w-3.5 text-teal-700" />
                    Demo Passenger
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
