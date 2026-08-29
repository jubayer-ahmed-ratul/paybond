import { z } from 'zod';

// ─── POST /scheduled-transfers ────────────────────────────

export const createScheduledTransferSchema = z.object({
  body: z.object({
    receiverId: z.string().min(1, 'receiverId is required'),

    amount: z
      .number({ error: 'amount must be a positive number' })
      .positive('amount must be greater than 0')
      .multipleOf(0.01, 'amount can have at most 2 decimal places'),

    // ISO-8601 string; must be a future timestamp (validated in controller
    // after parsing so the error message is clear)
    scheduledAt: z
      .string({ error: 'scheduledAt is required' })
      .datetime({ message: 'scheduledAt must be a valid ISO-8601 datetime (e.g. 2026-09-01T14:00:00Z)' }),

    description: z.string().max(255).optional(),
  }),
});

// ─── DELETE /scheduled-transfers/:scheduledTransferId ─────

export const scheduledTransferIdParamSchema = z.object({
  params: z.object({
    scheduledTransferId: z.string().min(1, 'scheduledTransferId is required'),
  }),
});

// ─── Types ────────────────────────────────────────────────

export type CreateScheduledTransferInput = z.infer<
  typeof createScheduledTransferSchema
>['body'];
