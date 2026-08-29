import { prisma } from '../prisma/client.js';
import { Prisma } from '../generated/prisma/client.js';
import { ApiError } from '../utils/ApiError.js';

const Decimal = Prisma.Decimal;

export interface ExecuteTransferOptions {
  senderId: string;
  receiverId: string;
  amount: number | string; // accepts raw number from HTTP body or Decimal string from DB
  description?: string;
  idempotencyKey?: string;
}

export interface TransferResult {
  id: string;
  senderId: string;
  receiverId: string;
  amount: Prisma.Decimal;
  type: string;
  status: string;
  description: string | null;
  createdAt: Date;
  sender: { id: string; firstName: string; lastName: string; email: string };
  receiver: { id: string; firstName: string; lastName: string; email: string };
}

/**
 * Atomically transfers money from sender to receiver.
 *
 * - Acquires a row-level FOR UPDATE lock on the sender wallet to prevent
 *   double-spend race conditions.
 * - Validates balance at execution time (not at schedule time).
 * - Creates a Transaction record and returns it.
 * - Throws ApiError on any business-rule violation; the caller is responsible
 *   for catching and handling these (e.g. marking a scheduled transfer FAILED).
 *
 * Both sendMoney (HTTP) and the scheduled-transfer poller call this function —
 * the actual money-movement logic lives here exactly once.
 */
export async function executeTransfer(
  opts: ExecuteTransferOptions
): Promise<TransferResult> {
  const { senderId, receiverId, amount, description, idempotencyKey } = opts;
  const decimalAmount = new Decimal(amount);

  return prisma.$transaction(
    async (tx) => {
      // ── Row-level lock on sender wallet ──────────────────────────────────
      const lockedWallets = await tx.$queryRaw<{ id: string; balance: string }[]>`
        SELECT id, balance
        FROM wallets
        WHERE "userId" = ${senderId}
        FOR UPDATE
      `;

      const senderWallet = lockedWallets[0];

      if (!senderWallet) {
        throw ApiError.notFound('Sender wallet not found');
      }

      if (new Decimal(senderWallet.balance).lessThan(decimalAmount)) {
        throw ApiError.badRequest(
          `Insufficient balance. Available: ${senderWallet.balance} BDT`
        );
      }

      // Verify receiver wallet exists
      const receiverWallet = await tx.wallet.findUnique({
        where: { userId: receiverId },
        select: { id: true },
      });

      if (!receiverWallet) {
        throw ApiError.notFound('Recipient not found or does not have a wallet');
      }

      // Debit sender
      await tx.wallet.update({
        where: { userId: senderId },
        data: { balance: { decrement: decimalAmount } },
      });

      // Credit receiver
      await tx.wallet.update({
        where: { userId: receiverId },
        data: { balance: { increment: decimalAmount } },
      });

      // Record transaction
      const transaction = await tx.transaction.create({
        data: {
          senderId,
          receiverId,
          amount: decimalAmount,
          type: 'SEND',
          status: 'COMPLETED',
          description: description ?? null,
          ...(idempotencyKey && { idempotencyKey }),
        },
        select: {
          id: true,
          senderId: true,
          receiverId: true,
          amount: true,
          type: true,
          status: true,
          description: true,
          createdAt: true,
          sender: { select: { id: true, firstName: true, lastName: true, email: true } },
          receiver: { select: { id: true, firstName: true, lastName: true, email: true } },
        },
      });

      return transaction;
    },
    {
      // SERIALIZABLE ensures balance read + write is fully isolated from
      // other concurrent transactions on the same rows
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    }
  );
}
