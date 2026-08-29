import { z } from 'zod';

export const updateProfileSchema = z.object({
  body: z.object({
    firstName: z.string().min(1).max(50).optional(),
    lastName: z.string().min(1).max(50).optional(),
  }),
});

export const userIdParamSchema = z.object({
  params: z.object({
    userId: z.string().min(1, 'userId is required'),
  }),
});

export const searchUsersSchema = z.object({
  query: z.object({
    q: z.string().min(1, 'Search query (q) is required').max(100),
  }),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>['body'];
export type SearchUsersQuery = z.infer<typeof searchUsersSchema>['query'];
