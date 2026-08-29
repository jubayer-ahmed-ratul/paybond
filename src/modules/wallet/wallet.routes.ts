import { Router } from 'express';
import { getMyWallet } from './wallet.controller.js';
import { authenticate } from '../../middlewares/authenticate.js';

const router = Router();

// All wallet routes require a valid JWT
router.use(authenticate);

// GET /api/v1/wallet/me
// Returns the wallet of the currently authenticated user.
// No userId param — identity comes from the JWT, so cross-user access is impossible.
router.get('/me', getMyWallet);

export default router;
