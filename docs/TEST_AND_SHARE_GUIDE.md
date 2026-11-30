# RideMate testing and sharing guide

This guide starts the API, web app, and optional mobile app locally. It also explains how to share the project safely.

## 1. Install prerequisites

Install these before starting:

- Node.js 22 LTS
- Docker Desktop, running
- Git is optional; this project can run without it
- Expo Go on an Android or iPhone only if you want to test the mobile app

Open PowerShell in the RideMate project folder.

## 2. Configure the backend

Create your local environment file. This file contains secrets and must never be shared.

```powershell
Copy-Item .env.example .env
```

Open `.env` and replace the two JWT values with different long random strings. `.env.example` defaults `DATABASE_URL` to port `5433` for `docker compose up -d db` (change it to `5432` if using a local or embedded PostgreSQL instance). For local testing, leave `EMAIL_PROVIDER=console`; verification and password-reset OTP codes will appear in the API terminal instead of being sent by email. To send real OTP emails, set `EMAIL_PROVIDER=resend` along with `EMAIL_FROM` and `RESEND_API_KEY`.

## 3. Start the database and API

Run these commands in the project root:

```powershell
docker compose up -d db
npm ci
npm run prisma:generate
npx prisma migrate deploy
npm run prisma:seed
npm run dev
```

Keep this terminal open. A healthy API is available at:

`http://localhost:4000/health`

Open that address in a browser. You should see a JSON response with `"status":"ok"` and `"service":"ridemate-api"`.

If `npm ci` or Prisma commands fail, first check that Node 22 and Docker Desktop are installed and running. Do not run `docker compose down -v` unless you intentionally want to delete your local database.

## 4. Start the web app

Open a second PowerShell window in the same project root:

```powershell
npm --prefix web ci
npm --prefix web run dev
```

Open the URL shown by Vite, normally:

`http://localhost:5173`

## 5. Test the complete RideMate flow

The seed command creates two accounts. Both use password `DemoPass123!`:

| Role | Email |
| --- | --- |
| Driver | `driver@example.com` |
| Passenger | `student@example.com` |

### Test as driver

1. Sign in as `driver@example.com`.
2. Open **Driver Zone**.
3. Choose **To college** or **From college**.
4. Enter pickup, destination, departure time, booking closing time, seats, and price per seat.
5. Optional: select **Also offer a return ride** and enter its independent details.
6. Publish the ride.

### Test as passenger

1. Sign out and sign in as `student@example.com`, or use a different browser/incognito window.
2. Open **Find a Lift**.
3. Confirm that each ride shows either **To college** or **From college**.
4. Request a seat on one ride leg.
5. Open **My Bookings**. It must show `REQUESTED` and must not show the driver's phone number.

### Confirm the booking

1. Return to the driver account.
2. Open **Driver Zone** and confirm the pending request.
3. Return to the passenger account and refresh **My Bookings**.
4. Confirm that the booking is `CONFIRMED`, the driver phone number is visible, and the app says to pay the driver directly.

### Test a new email account

1. Register with any valid-format email address; RideMate does not require a college email.
2. Look at the terminal running `npm run dev`.
3. Copy the six-digit code printed after `[email:console]`.
4. Enter it in the verification screen.
5. Add a car and phone number to offer a ride, or simply request a seat as a passenger.

## 6. Test the mobile app

Open a third PowerShell window:

```powershell
Set-Location mobile
Copy-Item .env.example .env
npm install
npx expo install --fix
npx expo start
```

For an Android/iPhone, edit `mobile/.env` before running Expo. A phone cannot reach `localhost`; set `EXPO_PUBLIC_API_BASE_URL` to your computer's LAN IP, for example:

```text
EXPO_PUBLIC_API_BASE_URL=http://192.168.1.20:4000/api/v1
```

Use `ipconfig` in PowerShell to find the computer's IPv4 address. Make sure Windows Firewall permits port `4000` on your private network. Scan the Expo QR code with Expo Go.

## 7. What to share

Share the generated `RideMate-github-ready.zip` archive in the project root. It contains source code, migrations, docs, GitHub workflow, and configuration examples, but excludes:

- `.env` and its secrets
- `node_modules`
- generated `dist` folders
- local database files

The recipient should extract the ZIP, follow this guide, create their own `.env`, and run the install/migration commands above.

For GitHub upload instructions, read [GITHUB_UPLOAD_GUIDE.md](./GITHUB_UPLOAD_GUIDE.md).
