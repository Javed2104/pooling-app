# UI integration handoff

RideMate includes a React web client and an Expo mobile foundation. Any additional native, Flutter, React, or web interface can connect to `/api/v1` using Bearer authentication.

## Suggested flows (not visual designs)

1. Register with any valid email, verify it, store both tokens securely, then fetch `GET /users/me`.
2. A driver saves a car with `PUT /cars/me` and creates a one-way ride or a ride with an optional return leg using `POST /rides`.
3. A passenger uses Find a Lift, chooses the leg they need, and sends `POST /bookings/rides/:rideId`.
4. The driver reads `GET /bookings/driver`, then confirms or declines the request.
5. Both sides show their historical data from `GET /rides/mine` and `GET /bookings/me`.

## Authentication

- Add `Authorization: Bearer <accessToken>` to every API request other than `POST /auth/register`, `POST /auth/login`, and `POST /auth/refresh`.
- Access tokens last 15 minutes by default. When a call returns 401, submit the refresh token to `POST /auth/refresh` and retry once.
- Do not put tokens in URL parameters, app logs, or unencrypted storage.

## Endpoint map

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/auth/register` | Create a RideMate account |
| POST | `/auth/login` | Get tokens |
| POST | `/auth/refresh` | Refresh access token |
| GET/PATCH | `/users/me` | Read/update profile |
| GET/PUT/DELETE | `/cars/me` | Read, upsert, remove driver car |
| GET | `/rides` | Search published rides |
| GET | `/rides/mine` | Driver's rides + booking summaries |
| POST | `/rides` | Publish a ride |
| GET/PATCH | `/rides/:rideId` | Read/update ride |
| POST | `/rides/:rideId/cancel` | Cancel ride and passenger requests |
| POST | `/rides/:rideId/complete` | Complete ride |
| POST | `/bookings/rides/:rideId` | Request seats |
| GET | `/bookings/me` | Passenger bookings |
| GET | `/bookings/driver` | Requests for driver rides |
| POST | `/bookings/:bookingId/confirm` | Confirm and reserve seats |
| POST | `/bookings/:bookingId/decline` | Decline a request |
| POST | `/bookings/:bookingId/cancel` | Passenger cancellation |

## API behavior to reflect

- Each ride has a driver-selected destination and direction: `TO_COLLEGE` or `FROM_COLLEGE`.
- An optional return leg is a separate ride record, so its seats and per-seat price are managed independently.
- `REQUESTED` means no seat is guaranteed. Reveal the driver's phone number only after `CONFIRMED`.
- A driver confirms bookings; the server atomically reduces available seats.
- Never calculate fare or seat availability on the client as the source of truth; use response values.
- For errors, show `error.message`. Validation errors return HTTP 422 and `error.details`.
- Dates are ISO 8601 UTC values. Convert only for display.

## Demo seed accounts

After `npm run prisma:seed`, both accounts use password `DemoPass123!`:

- Driver: `driver@example.com`
- Passenger: `student@example.com`

Use these only in local development.
