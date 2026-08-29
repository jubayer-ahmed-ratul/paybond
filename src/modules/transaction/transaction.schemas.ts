import { z } from 'zod';

// ─── GET /transactions query params ──────────────────────

export const getTransactionsQuerySchema = z.object({
  query: z.object({
    // filter: SENT | RECEIVED | ALL (default ALL)
    filter: z
      .enum(['SENT', 'RECEIVED', 'ALL'] as const, {
        error: 'filter must be SENT, RECEIVED, or ALL',
      })
      .default('ALL'),

    // page: positive integer (default 1)
    page: z
      .string()
      .optional()
      .default('1')
      .transform((v) => parseInt(v, 10))
      .pipe(
        z.number().int().min(1, 'page must be at least 1')
      ),

    // pageSize: 1–100 (default 10)
    pageSize: z
      .string()
      .optional()
      .default('10')
      .transform((v) => parseInt(v, 10))
      .pipe(
        z.number().int().min(1, 'pageSize must be at least 1').max(100, 'pageSize cannot exceed 100')
      ),
  }),
});

export type GetTransactionsQuery = z.infer<typeof getTransactionsQuerySchema>['query'];

export const sendMoneySchema = z.object({
  body: z.object({
    receiverId: z.string().min(1, 'receiverId is required'),
    amount: z
      .number({ error: 'amount must be a positive number' })
      .positive('amount must be positive')
      .multipleOf(0.01, 'amount can have at most 2 decimal places'),
    description: z.string().max(255).optional(),
    idempotencyKey: z.string().min(1).max(128).optional(),
  }),
});

export const createMoneyRequestSchema = z.object({
  body: z.object({
    requesteeId: z.string().min(1, 'requesteeId is required'),
    amount: z
      .number({ error: 'amount must be a positive number' })
      .positive('amount must be positive')
      .multipleOf(0.01, 'amount can have at most 2 decimal places'),
    description: z.string().max(255).optional(),
  }),
});

export const respondToRequestSchema = z.object({
  params: z.object({
    requestId: z.string().min(1, 'requestId is required'),
  }),
  body: z.object({
    action: z.enum(['accept', 'reject'] as const, {
      error: 'action must be "accept" or "reject"',
    }),
  }),
});

export const requestIdParamSchema = z.object({
  params: z.object({
    requestId: z.string().min(1, 'requestId is required'),
  }),
});

export type SendMoneyInput = z.infer<typeof sendMoneySchema>['body'];
export type CreateMoneyRequestInput = z.infer<typeof createMoneyRequestSchema>['body'];
export type RespondToRequestInput = z.infer<typeof respondToRequestSchema>['body'];
