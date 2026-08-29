import { Router } from 'express';
import {
  getFreezeStatus,
  activateFreeze,
  deactivateFreeze,
} from './freeze.controller.js';
import { authenticate } from '../../middlewares/authenticate.js';

const router = Router();

// All freeze routes require authentication
router.use(authenticate);

// GET  /api/v1/freeze/status      — is my account frozen?
// POST /api/v1/freeze/activate    — emergency self-freeze
// POST /api/v1/freeze/deactivate  — self-unfreeze (JWT = sufficient verification)

router.get('/status', getFreezeStatus);
router.post('/activate', activateFreeze);
router.post('/deactivate', deactivateFreeze);

export default router;
