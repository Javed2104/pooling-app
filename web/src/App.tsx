import { useCallback, useEffect, useState } from 'react';
import {
  Car,
  Compass,
  LogOut,
  Navigation,
  Ticket,
  User as UserIcon,
} from 'lucide-react';

import { api, clearStoredTokens, getStoredTokens } from './api/client';
import { AuthView } from './components/AuthView';
import { DiscoverRidesView } from './components/DiscoverRidesView';
import { DriverHubView } from './components/DriverHubView';
import { MyBookingsView } from './components/MyBookingsView';
import { ProfileView } from './components/ProfileView';
import { EmailVerificationView } from './components/EmailVerificationView';
import { ToastContainer, type ToastItem } from './components/ui/Toast';
import type { User } from './types';

type TabKey = 'discover' | 'bookings' | 'driver' | 'profile';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [bootstrapping, setBootstrapping] = useState(true);
  const [activeTab, setActiveTab] = useState<TabKey>('discover');
  const [pendingDriverRequests, setPendingDriverRequests] = useState(0);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback(
    (type: ToastItem['type'], message: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

      setToasts((prev) => [...prev, { id, type, message }]);

      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    async function init() {
      const { accessToken, refreshToken } = getStoredTokens();

      if (!accessToken && !refreshToken) {
        setBootstrapping(false);
        return;
      }

      try {
        const res = await api.users.me();
        setUser(res.user);
      } catch {
        clearStoredTokens();
      } finally {
        setBootstrapping(false);
      }
    }

    init();
  }, []);

  useEffect(() => {
    if (!user?.car || !user.isEmailVerified) {
      return;
    }

    let cancelled = false;
    api.bookings
      .driver()
      .then((res) => {
        if (!cancelled) {
          setPendingDriverRequests(
            res.bookings.filter((b) => b.status === 'REQUESTED').length
          );
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [user]);

  async function handleLogout() {
    await api.auth.logout().catch(() => undefined);

    clearStoredTokens();
    setUser(null);
    setPendingDriverRequests(0);
    setActiveTab('discover');

    notify('info', 'Signed out.');
  }

  if (bootstrapping) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-teal-700 border-t-transparent" />
          <p className="text-sm font-medium text-slate-600">
            Loading RideMate...
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <AuthView
          onAuthenticated={(u) => {
            setUser(u);
          }}
          onNotify={notify}
        />

        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  if (!user.isEmailVerified) {
    return (
      <>
        <EmailVerificationView
          user={user}
          onVerified={setUser}
          onNotify={notify}
          onSignOut={handleLogout}
        />

        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const displayedPendingRequests = user.car ? pendingDriverRequests : 0;

  const navItems: {
    key: TabKey;
    label: string;
    icon: typeof Compass;
    badge?: number;
  }[] = [
    { key: 'discover', label: 'Find a Lift', icon: Compass },
    { key: 'bookings', label: 'My Bookings', icon: Ticket },
    {
      key: 'driver',
      label: 'Driver Zone',
      icon: Car,
      badge: displayedPendingRequests > 0 ? displayedPendingRequests : undefined,
    },
    { key: 'profile', label: 'Profile', icon: UserIcon },
  ];

  return (
    <div className="min-h-screen bg-slate-50 pb-20 sm:pb-8">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => setActiveTab('discover')}
            className="flex items-center gap-2.5 rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-white shadow-xs">
              <Navigation className="h-5 w-5" />
            </div>

            <div>
              <span className="block font-display text-base font-extrabold tracking-tight text-slate-900">
                RideMate
              </span>
              <span className="block text-[11px] font-medium text-slate-500">
                Share the ride
              </span>
            </div>
          </button>

          <nav
            aria-label="Main navigation"
            className="hidden items-center gap-1 md:flex"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.key;

              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTab(item.key)}
                  className={`relative inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-xl px-3.5 text-sm font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                    active
                      ? 'bg-teal-50 text-teal-900'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 ${active ? 'text-teal-700' : ''}`}
                  />

                  {item.label}

                  {item.badge !== undefined && (
                    <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-amber-500 px-1.5 font-mono text-[11px] font-bold text-white">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <div className="hidden text-right lg:block">
              <p className="whitespace-nowrap text-xs font-semibold text-slate-900">
                {user.fullName}
              </p>
              <p className="font-mono text-[11px] text-slate-500">
                {user.studentId}
              </p>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              aria-label="Sign out"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {activeTab === 'discover' && (
          <DiscoverRidesView
            currentUser={user}
            onNotify={notify}
            onBooked={() => setActiveTab('bookings')}
          />
        )}

        {activeTab === 'bookings' && (
          <MyBookingsView
            onNotify={notify}
            onGoDiscover={() => setActiveTab('discover')}
          />
        )}

        {activeTab === 'driver' && (
          <DriverHubView
            user={user}
            onNotify={notify}
            onGoProfile={() => setActiveTab('profile')}
            onPendingCountChange={setPendingDriverRequests}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileView
            user={user}
            onUserUpdated={setUser}
            onNotify={notify}
          />
        )}
      </main>

      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-slate-200 bg-white/95 backdrop-blur-xs md:hidden"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.key;

          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setActiveTab(item.key)}
              className={`relative flex min-h-[56px] flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-700 ${
                active
                  ? 'text-teal-700'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <div className="relative">
                <Icon className="h-5 w-5" />

                {item.badge !== undefined && (
                  <span className="absolute -top-1.5 -right-2 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-500 px-1 font-mono text-[10px] font-bold text-white">
                    {item.badge}
                  </span>
                )}
              </div>

              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
