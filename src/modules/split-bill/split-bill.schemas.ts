import { z } from 'zod';

// ─── POST /split-bills ────────────────────────────────────

export const createSplitBillSchema = z.object({
  body: z.object({
    title: z.string().min(1, 'title is required').max(255),

    totalAmount: z
      .number({ error: 'totalAmount must be a positive number' })
      .positive('totalAmount must be greater than 0')
      .multipleOf(0.01, 'totalAmount can have at most 2 decimal places'),

    // participantIds must not be empty; duplicates and self-inclusion are
    // validated in the controller after the JWT userId is known
    participantIds: z
      .array(z.string().min(1))
      .min(1, 'at least one other participant is required'),
  }),
});

// ─── GET /split-bills/:splitBillId ───────────────────────

export const splitBillIdParamSchema = z.object({
  params: z.object({
    splitBillId: z.string().min(1, 'splitBillId is required'),
  }),
});

// ─── Types ────────────────────────────────────────────────

export type CreateSplitBillInput = z.infer<typeof createSplitBillSchema>['body'];
