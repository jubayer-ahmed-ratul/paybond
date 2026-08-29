import { Router } from 'express';
import healthRouter from '../modules/health/health.routes.js';
import authRouter from '../modules/auth/auth.routes.js';
import userRouter from '../modules/user/user.routes.js';
import walletRouter from '../modules/wallet/wallet.routes.js';
import transactionRouter from '../modules/transaction/transaction.routes.js';
import splitBillRouter from '../modules/split-bill/split-bill.routes.js';
import freezeRouter from '../modules/freeze/freeze.routes.js';
import scheduledTransferRouter from '../modules/scheduled-transfer/scheduled-transfer.routes.js';
import adminRouter from '../modules/admin/admin.routes.js';

const router = Router();

// ─── Public ───────────────────────────────────────────────
router.use('/health', healthRouter);

// ─── Auth (register / login / me) ────────────────────────
router.use('/auth', authRouter);

// ─── User profiles ────────────────────────────────────────
// GET    /api/v1/users/:userId
// PATCH  /api/v1/users/:userId
// DELETE /api/v1/users/:userId
router.use('/users', userRouter);

// ─── Wallets ──────────────────────────────────────────────
// GET /api/v1/wallet/me
router.use('/wallet', walletRouter);

// ─── Transactions & money requests ───────────────────────
// GET  /api/v1/transactions
// POST /api/v1/transactions/send
// GET  /api/v1/transactions/requests
// POST /api/v1/transactions/requests
// PATCH  /api/v1/transactions/requests/:requestId
// DELETE /api/v1/transactions/requests/:requestId
router.use('/transactions', transactionRouter);

// ─── Split bills ──────────────────────────────────────────
// GET  /api/v1/split-bills
// POST /api/v1/split-bills
// GET  /api/v1/split-bills/:splitBillId
router.use('/split-bills', splitBillRouter);

// ─── Emergency Freeze ─────────────────────────────────────
// GET  /api/v1/freeze/status
// POST /api/v1/freeze/activate
// POST /api/v1/freeze/deactivate
router.use('/freeze', freezeRouter);

// ─── Scheduled Transfers ──────────────────────────────────
// GET    /api/v1/scheduled-transfers
// POST   /api/v1/scheduled-transfers
// GET    /api/v1/scheduled-transfers/:scheduledTransferId
// DELETE /api/v1/scheduled-transfers/:scheduledTransferId
router.use('/scheduled-transfers', scheduledTransferRouter);

// ─── Admin (ADMIN role only) ──────────────────────────────
// GET /api/v1/admin/stats
// GET /api/v1/admin/users
// GET /api/v1/admin/users/:userId
// GET /api/v1/admin/wallets
// GET /api/v1/admin/transactions
router.use('/admin', adminRouter);

export default router;
