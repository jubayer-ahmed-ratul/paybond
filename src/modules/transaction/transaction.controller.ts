import { Request, Response, NextFunction } from 'express';
import { prisma } from '../../prisma/client.js';
import { Prisma } from '../../generated/prisma/client.js';

const Decimal = Prisma.Decimal;
import { ApiError } from '../../utils/ApiError.js';
import { sendSuccess } from '../../utils/response.js';
import { executeTransfer } from '../../services/transfer.service.js';
import type {
  SendMoneyInput,
  CreateMoneyRequestInput,
  RespondToRequestInput,
  GetTransactionsQuery,
} from './transaction.schemas.js';

// ─── POST /transactions/send ─────────────────────────────

export async function sendMoney(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const senderId = req.user!.id;
    const { receiverId, amount, description, idempotencyKey } =
      req.body as SendMoneyInput;

    if (senderId === receiverId) {
      return next(ApiError.badRequest('You cannot send money to yourself'));
    }

    // ── Idempotency check — return existing tx if key was already used ────
    if (idempotencyKey) {
      const existing = await prisma.transaction.findUnique({
        where: { idempotencyKey },
        select: {
          id: true, senderId: true, receiverId: true, amount: true,
          type: true, status: true, description: true, createdAt: true,
          sender: { select: { id: true, firstName: true, lastName: true, email: true } },
          receiver: { select: { id: true, firstName: true, lastName: true, email: true } },
        },
      });

      if (existing) {
        if (existing.senderId !== senderId) {
          return next(ApiError.forbidden('Idempotency key does not belong to you'));
        }
        sendSuccess(res, existing, 'Money sent successfully (duplicate request)', 200);
        return;
      }
    }

    // ── Delegate to shared atomic transfer service ────────────────────────
    const result = await executeTransfer({ senderId, receiverId, amount, description, idempotencyKey });

    sendSuccess(res, result, 'Money sent successfully', 201);
  } catch (err) {
    // Unique constraint race on idempotencyKey — two identical requests slipped
    // through the pre-check simultaneously; fetch and return the winner
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === 'P2002'
    ) {
      const existing = await prisma.transaction.findUnique({
        where: { idempotencyKey: (req.body as SendMoneyInput).idempotencyKey },
        select: {
          id: true, senderId: true, receiverId: true, amount: true,
          type: true, status: true, description: true, createdAt: true,
          sender: { select: { id: true, firstName: true, lastName: true, email: true } },
          receiver: { select: { id: true, firstName: true, lastName: true, email: true } },
        },
      });
      sendSuccess(res, existing, 'Money sent successfully (duplicate request)', 200);
      return;
    }
    next(err);
  }
}

// ─── GET /transactions ────────────────────────────────────

export async function getMyTransactions(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const rawQuery = req.query as unknown as GetTransactionsQuery;

    // Always coerce to numbers — query strings arrive as strings even after
    // Zod validation because req.query is a plain object that can't be fully
    // replaced by the validate middleware in all environments.
    const filter = (rawQuery.filter as string) || 'ALL';
    const page = Math.max(1, parseInt(String(rawQuery.page ?? '1'), 10) || 1);
    const pageSize = Math.min(100, Math.max(1, parseInt(String(rawQuery.pageSize ?? '10'), 10) || 10));

    // ── Build the WHERE clause based on filter ────────────
    // SENT     → only transactions the user initiated
    // RECEIVED → only transactions the user received
    // ALL      → either side (default)
    let where: Prisma.TransactionWhereInput;

    if (filter === 'SENT') {
      where = { senderId: userId };
    } else if (filter === 'RECEIVED') {
      where = { receiverId: userId };
    } else {
      where = { OR: [{ senderId: userId }, { receiverId: userId }] };
    }

    // ── Run count + page in parallel ─────────────────────
    const skip = (page - 1) * pageSize;

    const [total, transactions] = await Promise.all([
      prisma.transaction.count({ where }),
      prisma.transaction.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
        select: {
          id: true,
          amount: true,
          type: true,
          status: true,
          description: true,
          createdAt: true,
          senderId: true,
          receiverId: true,
          sender: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
          receiver: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
        },
      }),
    ]);

    // ── Annotate each transaction with SENT / RECEIVED ───
    const annotated = transactions.map((tx) => ({
      id: tx.id,
      sender: tx.sender,
      receiver: tx.receiver,
      amount: tx.amount,
      // Perspective-aware label: if the current user is the sender it's SENT,
      // otherwise they must be the receiver so it's RECEIVED.
      direction: tx.senderId === userId ? 'SENT' : 'RECEIVED',
      type: tx.type,
      status: tx.status,
      note: tx.description ?? null,
      createdAt: tx.createdAt,
    }));

    const totalPages = Math.ceil(total / pageSize);

    sendSuccess(res, {
      transactions: annotated,
      pagination: {
        currentPage: page,
        pageSize,
        totalTransactions: total,
        totalPages,
      },
    });
  } catch (err) {
    next(err);
  }
}

// ─── POST /transactions/requests ─────────────────────────

export async function createMoneyRequest(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const requesterId = req.user!.id;
    const { requesteeId, amount, description } = req.body as CreateMoneyRequestInput;

    if (requesterId === requesteeId) {
      return next(ApiError.badRequest('You cannot request money from yourself'));
    }

    const requestee = await prisma.user.findUnique({ where: { id: requesteeId } });
    if (!requestee) return next(ApiError.notFound('Requestee not found'));

    const moneyRequest = await prisma.moneyRequest.create({
      data: {
        requesterId,
        requesteeId,
        amount: new Decimal(amount),
        description,
      },
    });

    sendSuccess(res, moneyRequest, 'Money request created', 201);
  } catch (err) {
    next(err);
  }
}

// ─── GET /transactions/requests ──────────────────────────

export async function getMyMoneyRequests(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;

    const requests = await prisma.moneyRequest.findMany({
      where: {
        OR: [{ requesterId: userId }, { requesteeId: userId }],
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        amount: true,
        status: true,
        description: true,
        createdAt: true,
        requester: { select: { id: true, firstName: true, lastName: true, email: true } },
        requestee: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    });

    sendSuccess(res, requests);
  } catch (err) {
    next(err);
  }
}

// ─── PATCH /transactions/requests/:requestId ─────────────

export async function respondToMoneyRequest(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const { requestId } = req.params as { requestId: string };
    const { action } = req.body as RespondToRequestInput;

    const moneyRequest = await prisma.moneyRequest.findUnique({
      where: { id: requestId },
    });

    if (!moneyRequest) return next(ApiError.notFound('Money request not found'));

    // Only the requestee (the one being asked to pay) can accept or reject
    if (moneyRequest.requesteeId !== userId) {
      return next(ApiError.forbidden('You are not the requestee of this request'));
    }

    if (moneyRequest.status !== 'PENDING') {
      return next(ApiError.badRequest(`Request is already ${moneyRequest.status.toLowerCase()}`));
    }

    if (action === 'reject') {
      const updated = await prisma.moneyRequest.update({
        where: { id: requestId },
        data: { status: 'REJECTED' },
      });
      return sendSuccess(res, updated, 'Request rejected');
    }

    // accept — execute the transfer in a transaction
    const updated = await prisma.$transaction(async (tx) => {
      const payerWallet = await tx.wallet.findUnique({ where: { userId } });
      if (!payerWallet) throw ApiError.notFound('Your wallet not found');

      if (new Decimal(payerWallet.balance).lessThan(new Decimal(moneyRequest.amount))) {
        throw ApiError.badRequest('Insufficient balance to fulfil this request');
      }

      const requesterWallet = await tx.wallet.findUnique({
        where: { userId: moneyRequest.requesterId },
      });
      if (!requesterWallet) throw ApiError.notFound('Requester wallet not found');

      await tx.wallet.update({
        where: { userId },
        data: { balance: { decrement: new Decimal(moneyRequest.amount) } },
      });

      await tx.wallet.update({
        where: { userId: moneyRequest.requesterId },
        data: { balance: { increment: new Decimal(moneyRequest.amount) } },
      });

      await tx.transaction.create({
        data: {
          senderId: userId,
          receiverId: moneyRequest.requesterId,
          amount: new Decimal(moneyRequest.amount),
          type: 'SEND',
          status: 'COMPLETED',
          description: moneyRequest.description ?? undefined,
        },
      });

      return tx.moneyRequest.update({
        where: { id: requestId },
        data: { status: 'ACCEPTED' },
      });
    });

    sendSuccess(res, updated, 'Request accepted and payment processed');
  } catch (err) {
    next(err);
  }
}

// ─── DELETE /transactions/requests/:requestId ────────────
// Only the requester (creator) can cancel their own pending request

export async function cancelMoneyRequest(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const { requestId } = req.params as { requestId: string };

    const moneyRequest = await prisma.moneyRequest.findUnique({
      where: { id: requestId },
    });

    if (!moneyRequest) return next(ApiError.notFound('Money request not found'));

    if (moneyRequest.requesterId !== userId) {
      return next(ApiError.forbidden('You can only cancel your own requests'));
    }

    if (moneyRequest.status !== 'PENDING') {
      return next(ApiError.badRequest(`Cannot cancel a request that is already ${moneyRequest.status.toLowerCase()}`));
    }

    const updated = await prisma.moneyRequest.update({
      where: { id: requestId },
      data: { status: 'CANCELLED' },
    });

    sendSuccess(res, updated, 'Request cancelled');
  } catch (err) {
    next(err);
  }
}
