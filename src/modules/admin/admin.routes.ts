import { Router } from 'express';
import {
  getAllUsers,
  getUserById,
  getUserTransactions,
  getAllWallets,
  getAllTransactions,
  getTransactionById,
  getSystemStats,
  getUserFreezeStatus,
  getAuditLogs,
} from './admin.controller.js';
import {
  adminFreezeUser,
  adminUnfreezeUser,
  getAdminFreezeLog,
} from '../freeze/freeze.controller.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { authorize } from '../../middlewares/authorize.js';
import { validate } from '../../middlewares/validate.js';
import { adminFreezeSchema } from '../freeze/freeze.schemas.js';
import { Role } from '../../generated/prisma/enums.js';

const router = Router();

// Every admin route requires a valid JWT AND the ADMIN role
router.use(authenticate, authorize(Role.ADMIN));

// ─── Dashboard stats ──────────────────────────────────────
// GET /api/v1/admin/stats
router.get('/stats', getSystemStats);

// ─── User management ─────────────────────────────────────
// GET /api/v1/admin/users           — paginated list, supports ?search= ?frozen= ?page= ?pageSize=
// GET /api/v1/admin/users/:userId   — single user with wallet
router.get('/users', getAllUsers);
router.get('/users/:userId', getUserById);

// ─── User transaction history ─────────────────────────────
// GET /api/v1/admin/users/:userId/transactions
router.get('/users/:userId/transactions', getUserTransactions);

// ─── Wallet overview ─────────────────────────────────────
// GET /api/v1/admin/wallets
router.get('/wallets', getAllWallets);

// ─── Transaction monitoring ───────────────────────────────
// GET  /api/v1/admin/transactions           — paginated, supports ?search= ?status= ?page= ?pageSize=
// GET  /api/v1/admin/transactions/:id       — single transaction detail
router.get('/transactions', getAllTransactions);
router.get('/transactions/:transactionId', getTransactionById);

// ─── Audit logs ───────────────────────────────────────────
// GET /api/v1/admin/audit-logs
router.get('/audit-logs', getAuditLogs);

// ─── Freeze controls ──────────────────────────────────────
// GET  /api/v1/admin/users/:userId/freeze-status
// POST /api/v1/admin/users/:userId/freeze
// POST /api/v1/admin/users/:userId/unfreeze
// GET  /api/v1/admin/users/:userId/freeze-log
router.get('/users/:userId/freeze-status', getUserFreezeStatus);
router.post('/users/:userId/freeze', validate(adminFreezeSchema), adminFreezeUser);
router.post('/users/:userId/unfreeze', validate(adminFreezeSchema), adminUnfreezeUser);
router.get('/users/:userId/freeze-log', getAdminFreezeLog);

export default router;
