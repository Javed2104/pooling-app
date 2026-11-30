import express from 'express';
import type { RequestHandler } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import morgan from 'morgan';
import { env } from './config/env.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { carRouter } from './modules/cars/car.routes.js';
import { rideRouter } from './modules/rides/ride.routes.js';
import { bookingRouter } from './modules/bookings/booking.routes.js';
import { userRouter } from './modules/users/user.routes.js';
import { safetyRouter } from './modules/safety/safety.routes.js';
import { notificationRouter } from './modules/notifications/notification.routes.js';
import { adminRouter } from './modules/admin/admin.routes.js';

export const app = express();
const noRateLimit: RequestHandler = (_req, _res, next) => next();
const apiRateLimiter = env.NODE_ENV === 'production'
  ? rateLimit({ windowMs: env.RATE_LIMIT_WINDOW_MS, limit: env.RATE_LIMIT_MAX, standardHeaders: 'draft-8', legacyHeaders: false })
  : noRateLimit;
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin: env.CORS_ORIGIN.split(',').map((x) => x.trim()), credentials: true }));
app.use(express.json({ limit: '100kb' }));
app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(apiRateLimiter);

app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'ridemate-api' }));
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/users', userRouter);
app.use('/api/v1/cars', carRouter);
app.use('/api/v1/rides', rideRouter);
app.use('/api/v1/bookings', bookingRouter);
app.use('/api/v1/safety', safetyRouter);
app.use('/api/v1/notifications', notificationRouter);
app.use('/api/v1/admin', adminRouter);
app.use(notFound);
app.use(errorHandler);
