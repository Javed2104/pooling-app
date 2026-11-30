# RideMate pre-launch status

## Included and tested locally

- Web sign-in and registration for any valid email address.
- Automatic RideMate member IDs; no college or student ID is required.
- One account can find a lift and, when a car is added, offer a ride.
- To-college and from-college trips, with an optional return leg and a separate price per seat for each leg.
- Booking requests, driver confirmation/decline, atomic seat reservation, cancellation, and direct-to-driver payment wording.
- Driver phone numbers are hidden until a booking is confirmed.
- Email verification, password reset, rotating refresh sessions, logout, blocking/reporting data structures, audit logging, and optional device notifications.
- API lint, tests, and TypeScript build; web production build.

## Deliberately not live yet

The source package is ready for controlled testing and GitHub upload, but it is **not yet a public production launch**. Before publishing it to app stores, complete every applicable item in [LAUNCH_CHECKLIST.md](./LAUNCH_CHECKLIST.md), especially:

1. Real HTTPS API, managed PostgreSQL backups, production secrets, monitoring, and a staging environment.
2. A verified email sender and real email-verification testing.
3. Privacy policy, terms, safety/reporting process, support contact, and age/eligibility policy.
4. Real-device Android/iOS testing and a closed pilot.
5. Google Play and Apple developer accounts, store listing assets, and signed release builds.

## Package contents

`RideMate-github-ready.zip` contains only source, configuration examples, migrations, tests, documentation, the web app, the Expo mobile app, and GitHub Actions workflow. It excludes `.env`, dependencies, build output, and local database data.

Use [GITHUB_UPLOAD_GUIDE.md](./GITHUB_UPLOAD_GUIDE.md) to upload it safely.
