import { Request, Response, NextFunction } from 'express';
import { prisma } from '../../prisma/client.js';
import { Prisma } from '../../generated/prisma/client.js';
import { ApiError } from '../../utils/ApiError.js';
import { sendSuccess } from '../../utils/response.js';

// ─── Helpers ──────────────────────────────────────────────

function parsePagination(query: Record<string, unknown>) {
  const page = Math.max(1, parseInt(String(query['page'] ?? '1'), 10) || 1);
  const pageSize = Math.min(100, Math.max(1, parseInt(String(query['pageSize'] ?? '20'), 10) || 20));
  const skip = (page - 1) * pageSize;
  return { page, pageSize, skip };
}

// ─── GET /admin/stats ─────────────────────────────────────

export async function getSystemStats(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const [
      totalUsers,
      frozenUsers,
      totalTransactions,
      completedTransactions,
      failedTransactions,
      pendingMoneyRequests,
      totalAmountResult,
      recentTransactions,
      recentUsers,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { isFrozen: true } }),
      prisma.transaction.count(),
      prisma.transaction.count({ where: { status: 'COMPLETED' } }),
      prisma.transaction.count({ where: { status: 'FAILED' } }),
      prisma.moneyRequest.count({ where: { status: 'PENDING' } }),
      prisma.transaction.aggregate({
        _sum: { amount: true },
        where: { status: 'COMPLETED' },
      }),
      prisma.transaction.findMany({
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: {
          id: true,
          amount: true,
          type: true,
          status: true,
          description: true,
          createdAt: true,
          sender: { select: { id: true, firstName: true, lastName: true, email: true } },
          receiver: { select: { id: true, firstName: true, lastName: true, email: true } },
        },
      }),
      prisma.user.findMany({
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          role: true,
          isFrozen: true,
          createdAt: true,
        },
      }),
    ]);

    const activeUsers = totalUsers - frozenUsers;

    sendSuccess(res, {
      users: {
        total: totalUsers,
        active: activeUsers,
        frozen: frozenUsers,
      },
      transactions: {
        total: totalTransactions,
        completed: completedTransactions,
        failed: failedTransactions,
        totalAmountTransferred: totalAmountResult._sum.amount ?? '0',
      },
      moneyRequests: {
        pending: pendingMoneyRequests,
      },
      recent: {
        transactions: recentTransactions,
        users: recentUsers,
      },
    });
  } catch (err) {
    next(err);
  }
}

// ─── GET /admin/users ─────────────────────────────────────
// Supports: ?search=, ?page=, ?pageSize=, ?frozen=

export async function getAllUsers(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { page, pageSize, skip } = parsePagination(req.query as Record<string, unknown>);
    const search = String(req.query['search'] ?? '').trim();
    const frozen = req.query['frozen'];

    const where: Prisma.UserWhereInput = {};

    if (search) {
      where.OR = [
        { email: { contains: search, mode: 'insensitive' } },
        { firstName: { contains: search, mode: 'insensitive' } },
        { lastName: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (frozen === 'true') where.isFrozen = true;
    else if (frozen === 'false') where.isFrozen = false;

    const [total, users] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          role: true,
          isFrozen: true,
          createdAt: true,
          updatedAt: true,
          wallet: { select: { balance: true, currency: true } },
        },
      }),
    ]);

    sendSuccess(res, {
      users,
      pagination: {
        currentPage: page,
        pageSize,
        totalUsers: total,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  } catch (err) {
    next(err);
  }
}

// ─── GET /admin/users/:userId ─────────────────────────────

export async function getUserById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.params['userId'] as string },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        isFrozen: true,
        createdAt: true,
        updatedAt: true,
        wallet: {
          select: { id: true, balance: true, currency: true, updatedAt: true },
        },
      },
    });

    if (!user) return next(ApiError.notFound('User not found'));

    sendSuccess(res, user);
  } catch (err) {
    next(err);
  }
}

// ─── GET /admin/users/:userId/transactions ────────────────
// Paginated transaction history for a specific user (admin view)

export async function getUserTransactions(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { userId } = req.params as { userId: string };
    const { page, pageSize, skip } = parsePagination(req.query as Record<string, unknown>);

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });
    if (!user) return next(ApiError.notFound('User not found'));

    const where: Prisma.TransactionWhereInput = {
      OR: [{ senderId: userId }, { receiverId: userId }],
    };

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
          sender: { select: { id: true, firstName: true, lastName: true, email: true } },
          receiver: { select: { id: true, firstName: true, lastName: true, email: true } },
        },
      }),
    ]);

    const annotated = transactions.map((tx) => ({
      ...tx,
      direction: tx.senderId === userId ? 'SENT' : 'RECEIVED',
    }));

    sendSuccess(res, {
      transactions: annotated,
      pagination: {
        currentPage: page,
        pageSize,
        totalTransactions: total,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  } catch (err) {
    next(err);
  }
}

// ─── GET /admin/wallets ───────────────────────────────────

export async function getAllWallets(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const wallets = await prisma.wallet.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        balance: true,
        currency: true,
        createdAt: true,
        updatedAt: true,
        user: { select: { id: true, email: true, firstName: true, lastName: true } },
      },
    });

    sendSuccess(res, wallets);
  } catch (err) {
    next(err);
  }
}

// ─── GET /admin/transactions ──────────────────────────────
// Supports: ?search=, ?status=, ?page=, ?pageSize=

export async function getAllTransactions(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { page, pageSize, skip } = parsePagination(req.query as Record<string, unknown>);
    const search = String(req.query['search'] ?? '').trim();
    const status = req.query['status'] as string | undefined;

    const where: Prisma.TransactionWhereInput = {};

    // Filter by status
    if (status && ['PENDING', 'COMPLETED', 'FAILED', 'CANCELLED'].includes(status)) {
      where.status = status as Prisma.EnumTransactionStatusFilter;
    }

    // Search by transaction ID or user email/name
    if (search) {
      where.OR = [
        { id: { contains: search, mode: 'insensitive' } },
        { sender: { email: { contains: search, mode: 'insensitive' } } },
        { sender: { firstName: { contains: search, mode: 'insensitive' } } },
        { sender: { lastName: { contains: search, mode: 'insensitive' } } },
        { receiver: { email: { contains: search, mode: 'insensitive' } } },
        { receiver: { firstName: { contains: search, mode: 'insensitive' } } },
        { receiver: { lastName: { contains: search, mode: 'insensitive' } } },
      ];
    }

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
          updatedAt: true,
          sender: { select: { id: true, email: true, firstName: true, lastName: true } },
          receiver: { select: { id: true, email: true, firstName: true, lastName: true } },
        },
      }),
    ]);

    sendSuccess(res, {
      transactions,
      pagination: {
        currentPage: page,
        pageSize,
        totalTransactions: total,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  } catch (err) {
    next(err);
  }
}

// ─── GET /admin/transactions/:transactionId ───────────────

export async function getTransactionById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const transaction = await prisma.transaction.findUnique({
      where: { id: req.params['transactionId'] as string },
      select: {
        id: true,
        amount: true,
        type: true,
        status: true,
        description: true,
        idempotencyKey: true,
        createdAt: true,
        updatedAt: true,
        sender: { select: { id: true, email: true, firstName: true, lastName: true } },
        receiver: { select: { id: true, email: true, firstName: true, lastName: true } },
      },
    });

    if (!transaction) return next(ApiError.notFound('Transaction not found'));

    sendSuccess(res, transaction);
  } catch (err) {
    next(err);
  }
}

// ─── GET /admin/audit-logs ────────────────────────────────
// Supports: ?page=, ?pageSize=

export async function getAuditLogs(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { page, pageSize, skip } = parsePagination(req.query as Record<string, unknown>);

    const [total, logs] = await Promise.all([
      prisma.freezeAuditLog.count(),
      prisma.freezeAuditLog.findMany({
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
        select: {
          id: true,
          action: true,
          reason: true,
          createdAt: true,
          userId: true,
          actorId: true,
          user: { select: { id: true, firstName: true, lastName: true, email: true } },
        },
      }),
    ]);

    sendSuccess(res, {
      logs,
      pagination: {
        currentPage: page,
        pageSize,
        totalLogs: total,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  } catch (err) {
    next(err);
  }
}

// ─── GET /admin/users/:userId/freeze-status ───────────────

export async function getUserFreezeStatus(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.params['userId'] as string },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        isFrozen: true,
      },
    });

    if (!user) return next(ApiError.notFound('User not found'));

    sendSuccess(res, user);
  } catch (err) {
    next(err);
  }
}
