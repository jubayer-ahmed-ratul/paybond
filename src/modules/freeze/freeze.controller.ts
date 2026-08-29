import { Request, Response, NextFunction } from 'express';
import { prisma } from '../../prisma/client.js';
import { ApiError } from '../../utils/ApiError.js';
import { sendSuccess } from '../../utils/response.js';
import type { AdminFreezeInput } from './freeze.schemas.js';

// ─── Shared helper ────────────────────────────────────────
// Applies a freeze/unfreeze and writes an audit log row atomically.

async function applyFreezeAction(
  userId: string,
  actorId: string,
  freeze: boolean,
  reason?: string
) {
  return prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: { isFrozen: freeze },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        isFrozen: true,
      },
    }),
    prisma.freezeAuditLog.create({
      data: {
        userId,
        actorId,
        action: freeze ? 'FROZEN' : 'UNFROZEN',
        reason: reason ?? null,
      },
    }),
  ]);
}

// ─── GET /freeze/status ───────────────────────────────────
// User views their own freeze status.

export async function getFreezeStatus(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: { id: true, isFrozen: true },
    });

    if (!user) return next(ApiError.notFound('User not found'));

    sendSuccess(res, { isFrozen: user.isFrozen });
  } catch (err) {
    next(err);
  }
}

// ─── POST /freeze/activate ────────────────────────────────
// User freezes their own account (idempotent — already frozen is fine).

export async function activateFreeze(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { isFrozen: true },
    });

    if (!user) return next(ApiError.notFound('User not found'));

    // Idempotent — already frozen, nothing to do
    if (user.isFrozen) {
      sendSuccess(res, { isFrozen: true }, 'Account is already frozen');
      return;
    }

    const [updated] = await applyFreezeAction(userId, userId, true);

    sendSuccess(res, { isFrozen: updated.isFrozen }, 'Account frozen successfully');
  } catch (err) {
    next(err);
  }
}

// ─── POST /freeze/deactivate ──────────────────────────────
// User unfreezes their own account.
// Authentication is sufficient verification for a hackathon — the user must
// hold a valid JWT to reach this endpoint, which already proves identity.

export async function deactivateFreeze(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { isFrozen: true },
    });

    if (!user) return next(ApiError.notFound('User not found'));

    // Idempotent — already unfrozen, nothing to do
    if (!user.isFrozen) {
      sendSuccess(res, { isFrozen: false }, 'Account is already active');
      return;
    }

    const [updated] = await applyFreezeAction(userId, userId, false);

    sendSuccess(res, { isFrozen: updated.isFrozen }, 'Account unfrozen successfully');
  } catch (err) {
    next(err);
  }
}

// ─── POST /admin/users/:userId/freeze ────────────────────
// Admin freezes a user account.

export async function adminFreezeUser(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { userId } = req.params as AdminFreezeInput['params'];
    const { reason } = req.body as AdminFreezeInput['body'];
    const actorId = req.user!.id;

    const target = await prisma.user.findUnique({
      where: { id: userId },
      select: { isFrozen: true },
    });

    if (!target) return next(ApiError.notFound('User not found'));

    // Idempotent
    if (target.isFrozen) {
      sendSuccess(res, { isFrozen: true }, 'Account is already frozen');
      return;
    }

    const [updated] = await applyFreezeAction(userId, actorId, true, reason);

    sendSuccess(res, { userId, isFrozen: updated.isFrozen }, 'User account frozen');
  } catch (err) {
    next(err);
  }
}

// ─── POST /admin/users/:userId/unfreeze ──────────────────
// Admin unfreezes a user account.

export async function adminUnfreezeUser(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { userId } = req.params as AdminFreezeInput['params'];
    const { reason } = req.body as AdminFreezeInput['body'];
    const actorId = req.user!.id;

    const target = await prisma.user.findUnique({
      where: { id: userId },
      select: { isFrozen: true },
    });

    if (!target) return next(ApiError.notFound('User not found'));

    // Idempotent
    if (!target.isFrozen) {
      sendSuccess(res, { isFrozen: false }, 'Account is already active');
      return;
    }

    const [updated] = await applyFreezeAction(userId, actorId, false, reason);

    sendSuccess(res, { userId, isFrozen: updated.isFrozen }, 'User account unfrozen');
  } catch (err) {
    next(err);
  }
}

// ─── GET /admin/users/:userId/freeze-log ─────────────────
// Admin views the full audit trail for a user account.

export async function getAdminFreezeLog(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { userId } = req.params as { userId: string };

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });

    if (!user) return next(ApiError.notFound('User not found'));

    const logs = await prisma.freezeAuditLog.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        action: true,
        reason: true,
        actorId: true,
        createdAt: true,
      },
    });

    sendSuccess(res, logs);
  } catch (err) {
    next(err);
  }
}
