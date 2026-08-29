import { Request, Response, NextFunction } from 'express';
import { JsonWebTokenError, TokenExpiredError } from 'jsonwebtoken';
import { verifyToken } from '../utils/jwt.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Verifies the Bearer JWT in the Authorization header and populates req.user.
 * Throws 401 for missing, malformed, or expired tokens.
 */
export function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith('Bearer ')) {
    return next(ApiError.unauthorized('Missing or malformed Authorization header'));
  }

  const token = authHeader.slice(7);

  try {
    const payload = verifyToken(token);
    req.user = { id: payload.sub, email: payload.email, role: payload.role };
    next();
  } catch (err) {
    if (err instanceof TokenExpiredError) {
      return next(ApiError.unauthorized('Token has expired'));
    }
    if (err instanceof JsonWebTokenError) {
      return next(ApiError.unauthorized('Invalid token'));
    }
    next(err);
  }
}
