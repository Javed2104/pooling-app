import type { ErrorRequestHandler, RequestHandler } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { ApiError } from '../utils/ApiError.js';

export const notFound: RequestHandler = (req, _res, next) => next(new ApiError(404, `Route ${req.method} ${req.path} was not found.`));

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  void _next;
  if (err instanceof ZodError) return res.status(422).json({ error: { message: 'Validation failed.', details: err.flatten() } });
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      return res.status(409).json({ error: { message: 'A record with one of these values already exists.' } });
    }
    if (err.code === 'P2025') {
      return res.status(404).json({ error: { message: 'The requested record was not found.' } });
    }
  }
  if (err instanceof ApiError) return res.status(err.statusCode).json({ error: { message: err.message, details: err.details } });
  console.error(err);
  return res.status(500).json({ error: { message: 'An unexpected server error occurred.' } });
};
