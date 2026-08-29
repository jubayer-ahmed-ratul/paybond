import { Request, Response, NextFunction } from 'express';
import { prisma } from '../prisma/client.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Blocks the request if the authenticated user's account is frozen.
 *
 * Must be used after `authenticate`.
 *
 * The check is always done against the live DB row — never the JWT payload —
 * so a freeze takes effect immediately without waiting for token expiry.
 *
 * Incoming transfers (someone else sending to a frozen account) are intentionally
 * NOT blocked here; this middleware only guards the actor/sender side.
 *
 * @example
 *   router.post('/send', authenticate, requireUnfrozen, validate(schema), handler)
 */
export async function requireUnfrozen(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: { isFrozen: true },
    });

    if (!user) {
      return next(ApiError.unauthorized('User account not found'));
    }

    if (user.isFrozen) {
      return next(
        ApiError.forbidden(
          'Your account is currently frozen. Unfreeze your account to perform this action.'
        )
      );
    }

    next();
  } catch (err) {
    next(err);
  }
}
