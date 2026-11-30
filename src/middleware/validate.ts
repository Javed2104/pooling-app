import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';

export const validate = (schema: ZodType): RequestHandler => (req, _res, next) => {
  try {
    const data = schema.parse({ body: req.body, params: req.params, query: req.query }) as Record<string, unknown>;
    if (data && typeof data === 'object') {
      if ('body' in data && data.body !== undefined) req.body = data.body;
      if ('params' in data && data.params !== undefined) req.params = data.params as typeof req.params;
      if ('query' in data && data.query !== undefined) {
        Object.defineProperty(req, 'query', {
          value: data.query,
          configurable: true,
          enumerable: true,
          writable: true,
        });
      }
    }
    next();
  } catch (error) { next(error); }
};
