import { Router } from 'express';
import {
  createSplitBill,
  getSplitBill,
  getMySplitBills,
} from './split-bill.controller.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { validate } from '../../middlewares/validate.js';
import { requireUnfrozen } from '../../middlewares/requireUnfrozen.js';
import {
  createSplitBillSchema,
  splitBillIdParamSchema,
} from './split-bill.schemas.js';

const router = Router();

// All split-bill routes require authentication
router.use(authenticate);

// GET  /api/v1/split-bills                — all bills the user is involved in  (read-only)
// POST /api/v1/split-bills                — create a new split bill             (blocked when frozen)
// GET  /api/v1/split-bills/:splitBillId   — detail view (creator or participant only)

router.get('/', getMySplitBills);
router.post('/', requireUnfrozen, validate(createSplitBillSchema), createSplitBill);
router.get('/:splitBillId', validate(splitBillIdParamSchema), getSplitBill);

export default router;
