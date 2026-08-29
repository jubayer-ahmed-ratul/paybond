import { Router } from 'express';
import {
  getUserProfile,
  updateUserProfile,
  deleteUserAccount,
  searchUsers,
} from './user.controller.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { requireOwner } from '../../middlewares/requireOwner.js';
import { validate } from '../../middlewares/validate.js';
import {
  updateProfileSchema,
  userIdParamSchema,
  searchUsersSchema,
} from './user.schemas.js';

const router = Router();

// All user routes require authentication
router.use(authenticate);

// GET /api/v1/users/search?q=  — search users by name or email (any authenticated user)
// NOTE: must be registered BEFORE /:userId so "search" isn't treated as a userId param
router.get(
  '/search',
  validate(searchUsersSchema),
  searchUsers
);

// GET  /api/v1/users/:userId  — owner or admin
router.get(
  '/:userId',
  validate(userIdParamSchema),
  requireOwner,
  getUserProfile
);

// PATCH /api/v1/users/:userId  — owner only
router.patch(
  '/:userId',
  validate(userIdParamSchema.merge(updateProfileSchema)),
  requireOwner,
  updateUserProfile
);

// DELETE /api/v1/users/:userId  — owner only
router.delete(
  '/:userId',
  validate(userIdParamSchema),
  requireOwner,
  deleteUserAccount
);

export default router;
