import { Request, Response, NextFunction } from 'express';
import { prisma } from '../../prisma/client.js';
import { ApiError } from '../../utils/ApiError.js';
import { sendSuccess } from '../../utils/response.js';
import type { UpdateProfileInput, SearchUsersQuery } from './user.schemas.js';

// ─── Helpers ─────────────────────────────────────────────

function safeUser(user: {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  createdAt: Date;
  updatedAt: Date;
}) {
  const { id, email, firstName, lastName, role, createdAt, updatedAt } = user;
  return { id, email, firstName, lastName, role, createdAt, updatedAt };
}

function getUserId(req: Request): string {
  return req.params['userId'] as string;
}

// ─── GET /users/:userId ───────────────────────────────────

export async function getUserProfile(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = await prisma.user.findUnique({
      where: { id: getUserId(req) },
    });

    if (!user) return next(ApiError.notFound('User not found'));

    sendSuccess(res, safeUser(user));
  } catch (err) {
    next(err);
  }
}

// ─── PATCH /users/:userId ─────────────────────────────────

export async function updateUserProfile(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getUserId(req);
    const { firstName, lastName } = req.body as UpdateProfileInput;

    const existing = await prisma.user.findUnique({ where: { id: userId } });
    if (!existing) return next(ApiError.notFound('User not found'));

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(firstName !== undefined && { firstName }),
        ...(lastName !== undefined && { lastName }),
      },
    });

    sendSuccess(res, safeUser(updated), 'Profile updated');
  } catch (err) {
    next(err);
  }
}

// ─── DELETE /users/:userId ────────────────────────────────

export async function deleteUserAccount(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getUserId(req);

    const existing = await prisma.user.findUnique({ where: { id: userId } });
    if (!existing) return next(ApiError.notFound('User not found'));

    await prisma.user.delete({ where: { id: userId } });

    sendSuccess(res, null, 'Account deleted');
  } catch (err) {
    next(err);
  }
}

// ─── GET /users/search?q= ─────────────────────────────────
// Allows authenticated users to find others by email or name.
// Excludes the requesting user from results (can't send to yourself).
// Returns only safe public fields — no password, no isFrozen, no role detail.

export async function searchUsers(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const requesterId = req.user!.id;
    const { q } = req.query as unknown as SearchUsersQuery;

    const users = await prisma.user.findMany({
      where: {
        id: { not: requesterId }, // exclude self
        OR: [
          { email: { contains: q, mode: 'insensitive' } },
          { firstName: { contains: q, mode: 'insensitive' } },
          { lastName: { contains: q, mode: 'insensitive' } },
        ],
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
      },
      take: 10, // cap results to avoid large accidental dumps
    });

    sendSuccess(res, users);
  } catch (err) {
    next(err);
  }
}
