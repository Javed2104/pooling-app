import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Platform, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { api, ApiError, type Booking, type Car, type Ride, type User, hasSession, saveTokens } from './src/api';

type Tab = 'discover' | 'bookings' | 'driver' | 'profile';
type AuthMode = 'login' | 'register' | 'forgot' | 'reset';

const displayDate = (value: string) => new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(value));
const showError = (error: unknown) => Alert.alert('Could not continue', error instanceof ApiError ? error.message : 'Check your connection and try again.');

function Action({ label, onPress, kind = 'primary', disabled = false }: { label: string; onPress: () => void; kind?: 'primary' | 'secondary' | 'danger'; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, styles[kind], disabled && styles.disabledButton]}
    >
      <Text style={[styles.buttonText, kind !== 'primary' && styles.secondaryText]}>{label}</Text>
    </Pressable>
  );
}

function Auth({ onUser }: { onUser: (user: User) => void }) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    try {
      if (mode === 'login') {
        const result = await api.auth.login(email.trim(), password);
        await saveTokens(result.accessToken, result.refreshToken);
        onUser(result.user);
      } else if (mode === 'register') {
        const result = await api.auth.register({
          fullName: fullName.trim(),
          email: email.trim(),
          password,
          phone: phone.trim() || undefined,
        });
        await saveTokens(result.accessToken, result.refreshToken);
        if (result.verificationEmailSent === false) {
          Alert.alert('Account created', 'We could not send the verification code yet. Tap "Resend code" on the next screen.');
        }
        onUser(result.user);
      } else if (mode === 'forgot') {
        await api.auth.requestPasswordReset(email.trim());
        Alert.alert('OTP sent', 'If an account exists for that email, a 6-digit reset code has been sent.');
        setResetCode('');
        setPassword('');
        setMode('reset');
      } else {
        await api.auth.confirmPasswordReset({ email: email.trim(), code: resetCode.trim(), password });
        Alert.alert('Password updated', 'You can now sign in with your new password.');
        setPassword('');
        setResetCode('');
        setMode('login');
      }
    } catch (error) {
      showError(error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.authWrap} keyboardShouldPersistTaps="handled">
        <Text style={styles.brand}>RideMate</Text>
        <Text style={styles.subtitle}>Find a lift or offer a ride.</Text>
        <View style={styles.card}>
          <Text style={styles.heading}>
            {mode === 'login' ? 'Welcome back' : mode === 'register' ? 'Create your account' : mode === 'forgot' ? 'Reset password' : 'Enter reset OTP'}
          </Text>
          {mode === 'register' && (
            <>
              <TextInput placeholder="Full name" value={fullName} onChangeText={setFullName} style={styles.input} />
              <TextInput placeholder="Phone number (needed only if you offer rides)" keyboardType="phone-pad" value={phone} onChangeText={setPhone} style={styles.input} />
            </>
          )}
          <TextInput placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" value={email} onChangeText={setEmail} style={styles.input} />
          {mode === 'reset' && (
            <TextInput placeholder="6-digit OTP code" keyboardType="numeric" maxLength={6} value={resetCode} onChangeText={(v) => setResetCode(v.replace(/\D/g, ''))} style={styles.input} />
          )}
          {mode !== 'forgot' && (
            <TextInput placeholder={mode === 'reset' ? 'New password' : 'Password'} secureTextEntry value={password} onChangeText={setPassword} style={styles.input} />
          )}
          {busy ? (
            <ActivityIndicator color="#0f766e" />
          ) : (
            <Action
              label={mode === 'login' ? 'Sign in' : mode === 'register' ? 'Create account' : mode === 'forgot' ? 'Send reset OTP' : 'Update password'}
              onPress={submit}
            />
          )}
          {mode === 'login' && (
            <Pressable onPress={() => setMode('forgot')}>
              <Text style={styles.link}>Forgot password?</Text>
            </Pressable>
          )}
          {(mode === 'login' || mode === 'register') ? (
            <Pressable onPress={() => setMode(mode === 'register' ? 'login' : 'register')}>
              <Text style={styles.link}>{mode === 'register' ? 'Already have an account? Sign in' : 'New here? Create an account'}</Text>
            </Pressable>
          ) : (
            <Pressable onPress={() => setMode('login')}>
              <Text style={styles.link}>Back to sign in</Text>
            </Pressable>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function VerifyEmail({ email, onVerified, onSignOut }: { email: string; onVerified: () => void; onSignOut: () => void }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  async function verify() {
    setBusy(true);
    try {
      await api.auth.verifyEmail(code);
      onVerified();
    } catch (error) {
      showError(error);
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    if (cooldown > 0) return;
    try {
      const res = await api.auth.resendVerification();
      setCooldown(res.cooldownSeconds ?? 60);
      Alert.alert('Sent', 'Check your email for the 6-digit verification code.');
    } catch (error) {
      showError(error);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.authWrap}>
        <Text style={styles.brand}>Verify your email</Text>
        <Text style={styles.subtitle}>We sent a six-digit code to {email}.</Text>
        <TextInput
          placeholder="123456"
          keyboardType="numeric"
          maxLength={6}
          value={code}
          onChangeText={(v) => setCode(v.replace(/\D/g, ''))}
          style={styles.input}
        />
        {busy ? <ActivityIndicator color="#0f766e" /> : <Action label="Verify email" onPress={verify} />}
        <Pressable disabled={cooldown > 0} onPress={resend}>
          <Text style={styles.link}>{cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}</Text>
        </Pressable>
        <Pressable onPress={onSignOut}>
          <Text style={styles.link}>Sign out</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

function Discover() {
  const [rides, setRides] = useState<Ride[]>([]);
  const [loading, setLoading] = useState(true);
  const load = async () => {
    setLoading(true);
    try { setRides((await api.rides.list()).items); } catch (error) { showError(error); } finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);
  async function book(ride: Ride) {
    try {
      await api.bookings.create(ride.id);
      Alert.alert('Request sent', 'Your seat is confirmed only after the driver approves it.');
      void load();
    } catch (error) { showError(error); }
  }
  if (loading) return <View style={styles.center}><ActivityIndicator color="#0f766e" /></View>;
  return (
    <FlatList
      data={rides}
      keyExtractor={(ride) => ride.id}
      contentContainerStyle={styles.list}
      ListHeaderComponent={<><Text style={styles.pageTitle}>Find a Lift</Text><Text style={styles.pageSubtitle}>Choose the trip direction that works for you.</Text></>}
      ListEmptyComponent={<Text style={styles.empty}>No rides are available right now.</Text>}
      renderItem={({ item }) => (
        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.route}>{item.pickupLocation}</Text>
            <Text style={styles.price}>₹{item.pricePerSeatInr}</Text>
          </View>
          <Text style={styles.muted}>{item.tripDirection === 'TO_COLLEGE' ? 'Going to college' : 'Leaving college'}</Text>
          <Text style={styles.muted}>→ {item.destination}</Text>
          <Text style={styles.muted}>{displayDate(item.departureTime)} · {item.seatsAvailable} seat{item.seatsAvailable === 1 ? '' : 's'} left</Text>
          <Text style={styles.muted}>{item.driver.fullName} · {item.car.color} {item.car.make} {item.car.model}</Text>
          {item.womenOnly && <Text style={styles.badge}>Women-only ride</Text>}
          <Action label="Request one seat" onPress={() => book(item)} />
        </View>
      )}
    />
  );
}

function Bookings() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const load = async () => {
    setLoading(true);
    try { setBookings((await api.bookings.mine()).bookings); } catch (error) { showError(error); } finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);
  if (loading) return <View style={styles.center}><ActivityIndicator color="#0f766e" /></View>;
  return (
    <FlatList
      data={bookings}
      keyExtractor={(booking) => booking.id}
      contentContainerStyle={styles.list}
      ListHeaderComponent={<Text style={styles.pageTitle}>My bookings</Text>}
      ListEmptyComponent={<Text style={styles.empty}>You have no bookings yet.</Text>}
      renderItem={({ item }) => (
        <View style={styles.card}>
          <Text style={styles.status}>{item.status}</Text>
          <Text style={styles.route}>{item.ride.pickupLocation}</Text>
          <Text style={styles.muted}>{displayDate(item.ride.departureTime)} · ₹{item.totalAmountInr}</Text>
          <Text style={styles.muted}>Driver: {item.ride.driver.fullName}</Text>
          {item.status === 'REQUESTED' && <Text style={styles.help}>Waiting for the driver to confirm. Their phone number remains private until then.</Text>}
          {item.status === 'CONFIRMED' && (
            <>
              <Text style={styles.help}>Confirmed. Pay the driver directly and coordinate pickup.</Text>
              {item.ride.driver.phone && <Text style={styles.link}>{item.ride.driver.phone}</Text>}
            </>
          )}
          {(item.status === 'REQUESTED' || item.status === 'CONFIRMED') && (
            <Action
              kind="danger"
              label="Cancel booking"
              onPress={() => Alert.alert('Cancel booking?', 'This action cannot be undone.', [
                { text: 'Keep', style: 'cancel' },
                { text: 'Cancel booking', style: 'destructive', onPress: () => api.bookings.cancel(item.id).then(load).catch(showError) },
              ])}
            />
          )}
        </View>
      )}
    />
  );
}

function Driver() {
  const [requests, setRequests] = useState<Booking[]>([]);
  const [pickupLocation, setPickupLocation] = useState('');
  const [destination, setDestination] = useState('College');
  const [departure, setDeparture] = useState('');
  const [price, setPrice] = useState('150');
  const [tripDirection, setTripDirection] = useState<'TO_COLLEGE' | 'FROM_COLLEGE'>('TO_COLLEGE');
  const load = () => api.bookings.driver().then((value) => setRequests(value.bookings.filter((booking) => booking.status === 'REQUESTED'))).catch(showError);
  useEffect(() => { void load(); }, []);

  async function publish() {
    const depDate = new Date(departure);
    if (Number.isNaN(depDate.getTime())) {
      Alert.alert('Invalid date', 'Use ISO format like 2026-12-01T08:30');
      return;
    }
    try {
      const departureTime = depDate.toISOString();
      const bookingClosesAt = new Date(depDate.getTime() - 30 * 60 * 1000).toISOString();
      await api.rides.create({ tripDirection, pickupLocation, destination, departureTime, bookingClosesAt, seatsTotal: 3, pricePerSeatInr: Number(price), womenOnly: false });
      Alert.alert('Ride published', 'People can now request seats.');
      setPickupLocation('');
      setDeparture('');
    } catch (error) { showError(error); }
  }

  return (
    <ScrollView contentContainerStyle={styles.list}>
      <Text style={styles.pageTitle}>Driver Zone</Text>
      <View style={styles.card}>
        <Text style={styles.heading}>Offer a ride</Text>
        <Text style={styles.help}>Verify your email and add your car first. Add a separate return ride whenever you need one.</Text>
        <View style={styles.row}>
          <View style={styles.half}><Action kind={tripDirection === 'TO_COLLEGE' ? 'primary' : 'secondary'} label="To college" onPress={() => setTripDirection('TO_COLLEGE')} /></View>
          <View style={styles.half}><Action kind={tripDirection === 'FROM_COLLEGE' ? 'primary' : 'secondary'} label="From college" onPress={() => setTripDirection('FROM_COLLEGE')} /></View>
        </View>
        <TextInput placeholder="Pickup location" value={pickupLocation} onChangeText={setPickupLocation} style={styles.input} />
        <TextInput placeholder="Destination" value={destination} onChangeText={setDestination} style={styles.input} />
        <TextInput placeholder="Departure: 2026-12-01T08:30" value={departure} onChangeText={setDeparture} style={styles.input} />
        <TextInput placeholder="Price per seat" keyboardType="numeric" value={price} onChangeText={setPrice} style={styles.input} />
        <Action label="Publish ride" onPress={publish} />
      </View>
      <Text style={styles.heading}>Pending requests</Text>
      {requests.map((request) => (
        <View key={request.id} style={styles.card}>
          <Text style={styles.route}>{request.passenger.fullName}</Text>
          <Text style={styles.muted}>{request.ride.pickupLocation} · {request.seatsBooked} seat</Text>
          <View style={styles.row}>
            <View style={styles.half}><Action label="Confirm" onPress={() => api.bookings.confirm(request.id).then(load).catch(showError)} /></View>
            <View style={styles.half}><Action kind="secondary" label="Decline" onPress={() => api.bookings.decline(request.id).then(load).catch(showError)} /></View>
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

function Profile({ user, onRefresh, onSignOut }: { user: User; onRefresh: () => void; onSignOut: () => void }) {
  const [make, setMake] = useState(user.car?.make ?? '');
  const [model, setModel] = useState(user.car?.model ?? '');
  const [color, setColor] = useState(user.car?.color ?? '');
  const [registrationNo, setRegistrationNo] = useState(user.car?.registrationNo ?? '');
  const [seatCapacity, setSeatCapacity] = useState(String(user.car?.seatCapacity ?? 5));
  const [phone, setPhone] = useState(user.phone ?? '');

  async function saveProfile() {
    try {
      await api.auth.updateProfile({ phone: phone || null });
      Alert.alert('Profile updated', 'Your phone number is shared only after you confirm a booking.');
      onRefresh();
    } catch (error) { showError(error); }
  }

  async function saveCar() {
    try {
      await api.cars.save({ make, model, color, registrationNo, seatCapacity: Number(seatCapacity) } as Car);
      Alert.alert('Vehicle saved', 'You can now offer rides.');
      onRefresh();
    } catch (error) { showError(error); }
  }

  return (
    <ScrollView contentContainerStyle={styles.list}>
      <Text style={styles.pageTitle}>Profile</Text>
      <View style={styles.card}>
        <Text style={styles.heading}>{user.fullName}</Text>
        <Text style={styles.muted}>{user.email}</Text>
        <Text style={styles.muted}>Member ID: {user.studentId}</Text>
        <TextInput placeholder="Phone number (required to offer rides)" keyboardType="phone-pad" value={phone} onChangeText={setPhone} style={styles.input} />
        <Action label="Save phone number" onPress={saveProfile} />
      </View>
      <View style={styles.card}>
        <Text style={styles.heading}>Driver vehicle</Text>
        <Text style={styles.help}>Status: {user.car?.verificationStatus ?? 'Not added'}</Text>
        <TextInput placeholder="Make" value={make} onChangeText={setMake} style={styles.input} />
        <TextInput placeholder="Model" value={model} onChangeText={setModel} style={styles.input} />
        <TextInput placeholder="Color" value={color} onChangeText={setColor} style={styles.input} />
        <TextInput placeholder="Registration number" autoCapitalize="characters" value={registrationNo} onChangeText={setRegistrationNo} style={styles.input} />
        <TextInput placeholder="Total seats" keyboardType="numeric" value={seatCapacity} onChangeText={setSeatCapacity} style={styles.input} />
        <Action label="Save vehicle" onPress={saveCar} />
      </View>
      <Action kind="secondary" label="Sign out" onPress={onSignOut} />
    </ScrollView>
  );
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>('discover');
  const refreshUser = () => api.auth.me().then((response) => setUser(response.user)).catch(() => setUser(null));
  const signOut = () => api.auth.logout().finally(() => setUser(null));

  useEffect(() => { hasSession().then((exists) => (exists ? refreshUser() : undefined)).finally(() => setLoading(false)); }, []);
  useEffect(() => {
    if (!user || !user.isEmailVerified || !Device.isDevice) return;
    Notifications.requestPermissionsAsync().then(async ({ status }) => {
      if (status !== 'granted') return;
      const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
      if (!projectId) return;
      const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
      await api.notifications.registerDevice(token, Platform.OS as 'ios' | 'android');
    }).catch(() => undefined);
  }, [user]);

  if (loading) return <View style={styles.center}><ActivityIndicator color="#0f766e" /></View>;
  if (!user) return <Auth onUser={setUser} />;
  if (!user.isEmailVerified) return <VerifyEmail email={user.email} onVerified={refreshUser} onSignOut={signOut} />;
  const content = tab === 'discover' ? <Discover /> : tab === 'bookings' ? <Bookings /> : tab === 'driver' ? <Driver /> : <Profile user={user} onRefresh={refreshUser} onSignOut={signOut} />;
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.content}>{content}</View>
      <View style={styles.tabs}>
        {(['discover', 'bookings', 'driver', 'profile'] as Tab[]).map((item) => (
          <Pressable key={item} accessibilityRole="tab" onPress={() => setTab(item)} style={styles.tab}>
            <Text style={[styles.tabText, tab === item && styles.tabActive]}>{item}</Text>
          </Pressable>
        ))}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f8fafc' },
  content: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f8fafc' },
  authWrap: { flexGrow: 1, justifyContent: 'center', padding: 24, gap: 14 },
  brand: { color: '#0f766e', fontSize: 30, fontWeight: '800' },
  subtitle: { color: '#475569', fontSize: 16, marginBottom: 10 },
  card: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 16, padding: 16, gap: 9, marginBottom: 12 },
  heading: { fontSize: 18, fontWeight: '700', color: '#0f172a' },
  pageTitle: { fontSize: 28, fontWeight: '800', color: '#0f172a', marginBottom: 4 },
  pageSubtitle: { color: '#475569', marginBottom: 16 },
  route: { fontSize: 17, fontWeight: '700', color: '#0f172a' },
  muted: { color: '#475569', lineHeight: 20 },
  help: { color: '#64748b', lineHeight: 19 },
  input: { minHeight: 46, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 12, backgroundColor: '#fff', color: '#0f172a' },
  button: { minHeight: 46, borderRadius: 10, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', marginTop: 3 },
  disabledButton: { opacity: 0.6 },
  primary: { backgroundColor: '#0f766e' },
  secondary: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#94a3b8' },
  danger: { backgroundColor: '#fee2e2', borderWidth: 1, borderColor: '#fecaca' },
  buttonText: { color: '#fff', fontWeight: '700' },
  secondaryText: { color: '#334155' },
  link: { color: '#0f766e', textAlign: 'center', fontWeight: '700', marginTop: 10 },
  list: { padding: 16, paddingBottom: 28 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  half: { flex: 1 },
  price: { color: '#0f766e', fontWeight: '800', fontSize: 17 },
  badge: { color: '#075985', backgroundColor: '#e0f2fe', alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 99, fontWeight: '700', fontSize: 12 },
  status: { color: '#0f766e', fontWeight: '800', fontSize: 12 },
  empty: { color: '#64748b', textAlign: 'center', paddingTop: 40 },
  tabs: { flexDirection: 'row', borderTopWidth: 1, borderColor: '#e2e8f0', backgroundColor: '#fff' },
  tab: { flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center' },
  tabText: { color: '#64748b', fontWeight: '700', textTransform: 'capitalize' },
  tabActive: { color: '#0f766e' },
});
