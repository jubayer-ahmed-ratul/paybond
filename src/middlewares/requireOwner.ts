import { Request, Response, NextFunction } from 'express';
import { Role } from '../generated/prisma/enums.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Ensures the authenticated user is either the resource owner (req.params.userId)
 * or an ADMIN.
 *
 * Must be used after `authenticate`.
 *
 * @example
 *   router.get('/:userId/wallet', authenticate, requireOwner, handler)
 */
export function requireOwner(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    return next(ApiError.unauthorized());
  }

  const isAdmin = req.user.role === Role.ADMIN;
  const isOwner = req.user.id === req.params['userId'];

  if (!isAdmin && !isOwner) {
    return next(ApiError.forbidden('You do not have access to this resource'));
  }

  next();
}
