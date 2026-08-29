import { Request, Response, NextFunction } from 'express';
import { prisma } from '../../prisma/client.js';
import { ApiError } from '../../utils/ApiError.js';
import { sendSuccess } from '../../utils/response.js';
import type { CreateScheduledTransferInput } from './scheduled-transfer.schemas.js';

// ─── Shared select shape ─────────────────────────────────

const scheduledTransferSelect = {
  id: true,
  amount: true,
  description: true,
  scheduledAt: true,
  status: true,
  failureReason: true,
  createdAt: true,
  updatedAt: true,
  sender: {
    select: { id: true, firstName: true, lastName: true, email: true },
  },
  receiver: {
    select: { id: true, firstName: true, lastName: true, email: true },
  },
} as const;

// ─── POST /scheduled-transfers ────────────────────────────

export async function createScheduledTransfer(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const senderId = req.user!.id;
    const { receiverId, amount, scheduledAt, description } =
      req.body as CreateScheduledTransferInput;

    // ── Business-rule validations ─────────────────────────

    if (senderId === receiverId) {
      return next(ApiError.badRequest('You cannot schedule a transfer to yourself'));
    }

    const scheduledDate = new Date(scheduledAt);

    // Reject past timestamps with a clear message
    if (scheduledDate <= new Date()) {
      return next(ApiError.badRequest('scheduledAt must be a future date and time'));
    }

    // Receiver must exist
    const receiver = await prisma.user.findUnique({
      where: { id: receiverId },
      select: { id: true },
    });

    if (!receiver) {
      return next(ApiError.notFound('Recipient not found'));
    }

    // ── Create the record — no money moves yet ────────────
    const scheduled = await prisma.scheduledTransfer.create({
      data: {
        senderId,
        receiverId,
        amount,
        description: description ?? null,
        scheduledAt: scheduledDate,
        status: 'SCHEDULED',
      },
      select: scheduledTransferSelect,
    });

    sendSuccess(res, scheduled, 'Transfer scheduled successfully', 201);
  } catch (err) {
    next(err);
  }
}

// ─── GET /scheduled-transfers ─────────────────────────────
// Returns all scheduled transfers where the user is the sender.

export async function getMyScheduledTransfers(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const senderId = req.user!.id;

    const transfers = await prisma.scheduledTransfer.findMany({
      where: { senderId },
      orderBy: { scheduledAt: 'asc' },
      select: scheduledTransferSelect,
    });

    sendSuccess(res, transfers);
  } catch (err) {
    next(err);
  }
}

// ─── GET /scheduled-transfers/:scheduledTransferId ────────

export async function getScheduledTransferById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { scheduledTransferId } = req.params as { scheduledTransferId: string };
    const userId = req.user!.id;

    const transfer = await prisma.scheduledTransfer.findUnique({
      where: { id: scheduledTransferId },
      select: scheduledTransferSelect,
    });

    if (!transfer) return next(ApiError.notFound('Scheduled transfer not found'));

    // Only the sender can view their own scheduled transfer
    if (transfer.sender.id !== userId) {
      return next(ApiError.forbidden('You do not have access to this scheduled transfer'));
    }

    sendSuccess(res, transfer);
  } catch (err) {
    next(err);
  }
}

// ─── DELETE /scheduled-transfers/:scheduledTransferId ─────
// Only the sender can cancel their own SCHEDULED transfer.

export async function cancelScheduledTransfer(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { scheduledTransferId } = req.params as { scheduledTransferId: string };
    const userId = req.user!.id;

    const transfer = await prisma.scheduledTransfer.findUnique({
      where: { id: scheduledTransferId },
      select: { id: true, senderId: true, status: true },
    });

    if (!transfer) return next(ApiError.notFound('Scheduled transfer not found'));

    if (transfer.senderId !== userId) {
      return next(ApiError.forbidden('You can only cancel your own scheduled transfers'));
    }

    if (transfer.status !== 'SCHEDULED') {
      return next(
        ApiError.badRequest(
          `Cannot cancel a transfer that is already ${transfer.status.toLowerCase()}`
        )
      );
    }

    const updated = await prisma.scheduledTransfer.update({
      where: { id: scheduledTransferId },
      data: { status: 'CANCELLED' },
      select: scheduledTransferSelect,
    });

    sendSuccess(res, updated, 'Scheduled transfer cancelled');
  } catch (err) {
    next(err);
  }
}
