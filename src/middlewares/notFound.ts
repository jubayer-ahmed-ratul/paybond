import { Request, Response, NextFunction } from 'express';
import { ApiError } from '../utils/ApiError';

/**
 * Catches any request that doesn't match a registered route
 * and forwards a 404 ApiError to the global error handler.
 */
export function notFound(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}
