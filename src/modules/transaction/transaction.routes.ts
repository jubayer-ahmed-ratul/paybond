import { Router } from 'express';
import {
  sendMoney,
  getMyTransactions,
  createMoneyRequest,
  getMyMoneyRequests,
  respondToMoneyRequest,
  cancelMoneyRequest,
} from './transaction.controller.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { validate } from '../../middlewares/validate.js';
import { requireUnfrozen } from '../../middlewares/requireUnfrozen.js';
import {
  sendMoneySchema,
  createMoneyRequestSchema,
  respondToRequestSchema,
  requestIdParamSchema,
  getTransactionsQuerySchema,
} from './transaction.schemas.js';

const router = Router();

// All transaction routes require authentication
router.use(authenticate);

// ─── Transactions ─────────────────────────────────────────
// GET  /api/v1/transactions         — own history         (read-only, no freeze block)
// POST /api/v1/transactions/send    — send money          (blocked when frozen)

router.get('/', validate(getTransactionsQuerySchema), getMyTransactions);
router.post('/send', requireUnfrozen, validate(sendMoneySchema), sendMoney);

// ─── Money requests ───────────────────────────────────────
// GET    /api/v1/transactions/requests              — own requests      (read-only)
// POST   /api/v1/transactions/requests              — create a request  (blocked when frozen)
// PATCH  /api/v1/transactions/requests/:requestId   — accept or reject  (accept debits wallet — blocked when frozen)
// DELETE /api/v1/transactions/requests/:requestId   — cancel            (no money moved, allowed)

router.get('/requests', getMyMoneyRequests);
router.post('/requests', requireUnfrozen, validate(createMoneyRequestSchema), createMoneyRequest);
router.patch('/requests/:requestId', requireUnfrozen, validate(respondToRequestSchema), respondToMoneyRequest);
router.delete('/requests/:requestId', validate(requestIdParamSchema), cancelMoneyRequest);

export default router;
