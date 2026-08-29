import { Request, Response, NextFunction } from 'express';
import { Role } from '../generated/prisma/enums.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Restricts a route to users with one of the specified roles.
 * Must be used after `authenticate`.
 *
 * @example
 *   router.get('/admin/users', authenticate, authorize(Role.ADMIN), handler)
 */
export function authorize(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(ApiError.unauthorized());
    }

    if (!roles.includes(req.user.role)) {
      return next(ApiError.forbidden('You do not have permission to access this resource'));
    }

    next();
  };
}
