# RideMate launch checklist

## What the code now provides

- Open-email six-digit verification and password-reset codes. In development codes are printed only in the API console; production supports Resend through environment variables.
- Database-backed rotating refresh sessions and logout. A used refresh token is revoked before a replacement is issued.
- Email verification before booking or publishing, self-listed vehicles, user reports, user blocking, audit logs, notification inbox records, and optional Expo push delivery.
- Admin endpoints for optional vehicle review, reports, and audit logs. The RideMate owner can manually assign their own staff account the `ADMIN` role.
- A Docker image definition and a GitHub Actions quality workflow.

## Required decisions from the RideMate owner

These are policy decisions, not safe assumptions for code to make:

1. Decide whether RideMate will offer optional verified-driver badges later. Car details are self-listed in the first version.
2. Riders pay drivers directly after confirmation. Define the cancellation and direct-refund wording; do not imply RideMate processes payments.
3. Confirm the emergency policy: what constitutes an emergency, where the user is directed, and who receives a report. The app must not imply it dispatches emergency services unless RideMate operates that service.
4. Approve privacy policy, terms, retention period, moderation policy, support contact, and the minimum age/eligibility policy.
5. Provide a verified sending domain/address and the production app/API names.

## Local backend setup

1. Copy `.env.example` to `.env` and use long, distinct JWT secrets.
2. Start Postgres: `docker compose up -d db`.
3. Install dependencies: `npm ci`.
4. Apply existing migrations: `npx prisma migrate deploy`.
5. Generate Prisma client: `npm run prisma:generate`.
6. Seed demo records: `npm run prisma:seed`.
7. Run checks: `npm run lint`, `npm test`, and `npm run build`.
8. Start the API: `npm run dev`.

## Production deployment sequence

1. Provision managed PostgreSQL with backups and restricted network access.
2. Build and deploy the provided `Dockerfile` to a service with HTTPS, health checks pointing to `/health`, log retention, and alerting.
3. Add production secrets only in the host's secret manager: database URL, JWT secrets, Resend key, and push configuration.
4. Run `npx prisma migrate deploy` as a release step before serving the new API.
5. Restrict `CORS_ORIGIN` to the web app host. Native clients do not need browser CORS but still require HTTPS.
6. Create a staging environment with its own database, email sender, and Expo project before touching production.
7. Activate GitHub Actions and require its checks before merging.

## Before pilot

1. Assign your staff account `ADMIN` with `npm run admin:grant -- you@example.com`; do not expose an unauthenticated admin-registration endpoint.
2. Test registration, code expiry, password reset, logout, refresh-token replay, vehicle rejection/approval, report review, and push notifications.
3. Add integration tests against an isolated PostgreSQL instance and end-to-end tests for the mobile flows.
4. Conduct a short, verified-user pilot. Do not enable payments or live location until their policies and safeguards are approved.
