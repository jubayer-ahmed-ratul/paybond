import { Request, Response, NextFunction } from 'express';
import { prisma } from '../../prisma/client.js';
import { ApiError } from '../../utils/ApiError.js';
import { sendSuccess } from '../../utils/response.js';

// ─── GET /wallet/me ───────────────────────────────────────
// Returns the logged-in user's own wallet.
// The user id comes from the verified JWT — no param spoofing possible.

export async function getMyWallet(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const wallet = await prisma.wallet.findUnique({
      where: { userId: req.user!.id },
      include: {
        user: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    });

    if (!wallet) return next(ApiError.notFound('Wallet not found'));

    sendSuccess(res, {
      id: wallet.id,
      balance: wallet.balance,
      currency: wallet.currency,
      owner: wallet.user,
      createdAt: wallet.createdAt,
      updatedAt: wallet.updatedAt,
    });
  } catch (err) {
    next(err);
  }
}
