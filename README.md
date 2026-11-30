# RideMate API

Backend and web client for **RideMate**, an independent peer-to-peer carpool app. The Expo mobile client in [`mobile/`](mobile/) shares this API and uses secure mobile token storage.

## What is included

- Open email registration and JWT sign-in
- Rider profiles and self-listed driver car details
- One-way rides plus optional return legs, each with its own seats and per-seat price
- Booking requests, driver confirmation/decline, passenger cancellation
- Atomic seat allocation so a ride cannot be overbooked
- Prisma/PostgreSQL schema, Docker setup, OpenAPI contract, validation, tests, and seed data
- Email-verification and password-reset code flows, rotating refresh sessions, logout, audit logging, reporting/blocking, device notifications, and optional admin review APIs
- Basic security middleware: CORS allow-list, Helmet, rate limiting, request validation, and centralized errors

## Technology

Node.js 20+, TypeScript, Express 5, PostgreSQL 16, Prisma, Zod, JWT, Vitest.

## Quick start

1. Copy `.env.example` to `.env` and set secure secrets.
2. Start PostgreSQL: `docker compose up -d db`
3. Install packages: `npm ci`
4. Apply the database migrations: `npx prisma migrate deploy`
5. Generate Prisma client: `npm run prisma:generate`
6. Load development data (optional): `npm run prisma:seed`
7. Start the API: `npm run dev`

The server runs on `http://localhost:4000`; Swagger-compatible OpenAPI is at `openapi.yaml`.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Run with file watching |
| `npm run build` | Compile TypeScript |
| `npm start` | Run compiled server |
| `npm test` | Run unit tests |
| `npm run lint` | Check source files |
| `npm run prisma:studio` | Open Prisma database browser |

## Core rules

- Any valid email address may register, but it must be verified before booking or publishing.
- RideMate creates a member ID automatically; registration does not require a college/student ID.
- Only users with a registered car and phone number may publish rides. Their number is revealed only after they confirm a booking.
- Drivers cannot book their own rides.
- A driver must confirm a booking before a passenger gets a seat.
- Confirming and cancelling a booking adjusts availability atomically.
- A ride can only be changed or cancelled by its driver.

## API handoff for the UI team

Read [docs/UI_HANDOFF.md](docs/UI_HANDOFF.md) first, then import [openapi.yaml](openapi.yaml) into Postman, Swagger UI, or your API client generator. All business flows are API-driven; the UI is free to choose its own visual design.

## Important production notes

- Set `JWT_SECRET` and `JWT_REFRESH_SECRET` to long, different random values.
- Use a managed PostgreSQL database and HTTPS in production.
- Configure `EMAIL_PROVIDER=resend`, `RESEND_API_KEY`, and a verified `EMAIL_FROM` address before launch. `EMAIL_PROVIDER=console` is development-only.
- Set `EXPO_PUSH_ENABLED=true` only after Firebase/APNs and an Expo EAS project are configured.
- RideMate does not process money. After a driver confirms a booking, the passenger sees the driver's contact number and pays the driver directly.
- Collect only data necessary for rides and publish a privacy/safety policy before releasing the app.

## Launch handoff

Read [docs/LAUNCH_CHECKLIST.md](docs/LAUNCH_CHECKLIST.md) for the required decisions, setup sequence, and deployment steps. Read [mobile/README.md](mobile/README.md) to run the Android/iOS client.

For a clean GitHub backup or collaboration repository, use [docs/GITHUB_UPLOAD_GUIDE.md](docs/GITHUB_UPLOAD_GUIDE.md).
For what has been implemented versus what must happen before launch, see [docs/PRE_LAUNCH_STATUS.md](docs/PRE_LAUNCH_STATUS.md).
