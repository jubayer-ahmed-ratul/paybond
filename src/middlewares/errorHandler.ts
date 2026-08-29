import { NextFunction, Request, Response } from 'express';
import { ApiError } from '../utils/ApiError';
import { sendError } from '../utils/response';
import { env } from '../config/env';

/**
 * Global error-handling middleware.
 *
 * Must be registered LAST (after all routes) in app.ts.
 * Express identifies it as an error handler by its 4-argument signature.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  // Known, operational errors — safe to expose to the client
  if (err instanceof ApiError) {
    sendError(res, err.message, err.statusCode);
    return;
  }

  // Unexpected errors — log internally, return a generic message
  console.error('[Unhandled Error]', err);

  sendError(
    res,
    env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
    500
  );
}
