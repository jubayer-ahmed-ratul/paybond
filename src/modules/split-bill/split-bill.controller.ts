import { Request, Response, NextFunction } from 'express';
import { prisma } from '../../prisma/client.js';
import { Prisma } from '../../generated/prisma/client.js';
import { ApiError } from '../../utils/ApiError.js';
import { sendSuccess } from '../../utils/response.js';
import type { CreateSplitBillInput } from './split-bill.schemas.js';

const Decimal = Prisma.Decimal;

// ─── Shared select shape ─────────────────────────────────
// Reused across all three handlers for a consistent response shape.

const participantSelect = {
  id: true,
  userId: true,
  moneyRequestId: true,
  user: {
    select: { id: true, firstName: true, lastName: true, email: true },
  },
  moneyRequest: {
    select: { id: true, status: true, amount: true },
  },
} as const;

const splitBillSelect = {
  id: true,
  title: true,
  totalAmount: true,
  shareAmount: true,
  createdAt: true,
  creator: {
    select: { id: true, firstName: true, lastName: true, email: true },
  },
  participants: {
    select: participantSelect,
  },
} as const;

// ─── POST /split-bills ────────────────────────────────────

export async function createSplitBill(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const creatorId = req.user!.id;
    const { title, totalAmount, participantIds } =
      req.body as CreateSplitBillInput;

    // ── 1. Deduplicate the supplied participant list ───────
    const uniqueOtherIds = [...new Set(participantIds)];

    // ── 2. Creator must not appear in participantIds ──────
    if (uniqueOtherIds.includes(creatorId)) {
      return next(
        ApiError.badRequest(
          'You are automatically included as a participant — do not add yourself to participantIds'
        )
      );
    }

    // ── 3. All participants must be registered users ──────
    const foundUsers = await prisma.user.findMany({
      where: { id: { in: uniqueOtherIds } },
      select: { id: true },
    });

    if (foundUsers.length !== uniqueOtherIds.length) {
      const foundIds = new Set(foundUsers.map((u) => u.id));
      const missing = uniqueOtherIds.filter((id) => !foundIds.has(id));
      return next(
        ApiError.badRequest(`Unknown participant user IDs: ${missing.join(', ')}`)
      );
    }

    // ── 4. Calculate share using Decimal — no float errors ─
    // Total participants = other participants + creator
    const totalParticipants = uniqueOtherIds.length + 1;
    const decimalTotal = new Decimal(totalAmount);

    // Divide and round down to 2 dp; give the remainder to the creator
    // so the sum always equals totalAmount exactly.
    const shareAmount = decimalTotal
      .div(totalParticipants)
      .toDecimalPlaces(2, Decimal.ROUND_DOWN);

    // Creator absorbs any rounding remainder (e.g. 100 / 3 = 33.33 each,
    // creator pays 33.34 to make up the full 100.00).
    const creatorShare = decimalTotal.minus(
      shareAmount.mul(uniqueOtherIds.length)
    );

    // ── 5. Create everything in one atomic transaction ─────
    const splitBill = await prisma.$transaction(async (tx) => {
      // Create the SplitBill record
      const bill = await tx.splitBill.create({
        data: {
          creatorId,
          title,
          totalAmount: decimalTotal,
          shareAmount,
        },
      });

      // Creator row — no MoneyRequest (they owe to themselves)
      await tx.splitBillParticipant.create({
        data: {
          splitBillId: bill.id,
          userId: creatorId,
          // moneyRequestId stays null
        },
      });

      // One MoneyRequest per other participant, then link it
      for (const participantId of uniqueOtherIds) {
        const moneyRequest = await tx.moneyRequest.create({
          data: {
            requesterId: creatorId,      // creator is owed the money
            requesteeId: participantId,  // participant must pay
            amount: shareAmount,
            description: `Split bill: ${title}`,
          },
        });

        await tx.splitBillParticipant.create({
          data: {
            splitBillId: bill.id,
            userId: participantId,
            moneyRequestId: moneyRequest.id,
          },
        });
      }

      // Return the full bill with participants
      return tx.splitBill.findUniqueOrThrow({
        where: { id: bill.id },
        select: splitBillSelect,
      });
    });

    // Attach the creator's share separately for clarity
    sendSuccess(
      res,
      { ...splitBill, creatorShare },
      'Split bill created',
      201
    );
  } catch (err) {
    next(err);
  }
}

// ─── GET /split-bills/:splitBillId ───────────────────────
// Accessible by the creator or any participant.

export async function getSplitBill(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const { splitBillId } = req.params as { splitBillId: string };

    const bill = await prisma.splitBill.findUnique({
      where: { id: splitBillId },
      select: splitBillSelect,
    });

    if (!bill) return next(ApiError.notFound('Split bill not found'));

    // Access control: must be creator or a participant
    const isInvolved =
      bill.creator.id === userId ||
      bill.participants.some((p) => p.user.id === userId);

    if (!isInvolved) {
      return next(ApiError.forbidden('You are not part of this split bill'));
    }

    sendSuccess(res, bill);
  } catch (err) {
    next(err);
  }
}

// ─── GET /split-bills ─────────────────────────────────────
// Returns all bills where the user is creator or participant.

export async function getMySplitBills(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;

    const bills = await prisma.splitBill.findMany({
      where: {
        OR: [
          { creatorId: userId },
          { participants: { some: { userId } } },
        ],
      },
      orderBy: { createdAt: 'desc' },
      select: splitBillSelect,
    });

    sendSuccess(res, bills);
  } catch (err) {
    next(err);
  }
}
