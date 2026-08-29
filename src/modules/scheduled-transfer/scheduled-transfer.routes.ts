import { Router } from 'express';
import {
  createScheduledTransfer,
  getMyScheduledTransfers,
  getScheduledTransferById,
  cancelScheduledTransfer,
} from './scheduled-transfer.controller.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { requireUnfrozen } from '../../middlewares/requireUnfrozen.js';
import { validate } from '../../middlewares/validate.js';
import {
  createScheduledTransferSchema,
  scheduledTransferIdParamSchema,
} from './scheduled-transfer.schemas.js';

const router = Router();

router.use(authenticate);

// GET    /api/v1/scheduled-transfers                        — sender's list
// POST   /api/v1/scheduled-transfers                        — schedule (blocked when frozen)
// GET    /api/v1/scheduled-transfers/:scheduledTransferId   — single detail
// DELETE /api/v1/scheduled-transfers/:scheduledTransferId   — cancel (SCHEDULED only)

router.get('/', getMyScheduledTransfers);
router.post('/', requireUnfrozen, validate(createScheduledTransferSchema), createScheduledTransfer);
router.get('/:scheduledTransferId', validate(scheduledTransferIdParamSchema), getScheduledTransferById);
router.delete('/:scheduledTransferId', validate(scheduledTransferIdParamSchema), cancelScheduledTransfer);

export default router;
