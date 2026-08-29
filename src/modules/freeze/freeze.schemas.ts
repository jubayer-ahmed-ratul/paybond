import { z } from 'zod';

// ─── Admin freeze/unfreeze body ───────────────────────────

export const adminFreezeSchema = z.object({
  params: z.object({
    userId: z.string().min(1, 'userId is required'),
  }),
  body: z.object({
    reason: z.string().max(500).optional(),
  }),
});

// ─── Types ────────────────────────────────────────────────

export type AdminFreezeInput = z.infer<typeof adminFreezeSchema>;
