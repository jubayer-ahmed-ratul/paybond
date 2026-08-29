import { Request, Response, NextFunction } from 'express';
import { ZodObject, ZodRawShape, ZodError } from 'zod';
import { sendError } from '../utils/response.js';

/**
 * Validates req.body / req.params / req.query against a Zod schema.
 * Returns 400 with structured field errors on failure.
 *
 * Crucially, writes the **parsed + transformed** values back onto
 * req.body / req.params / req.query so downstream controllers always
 * receive the correct types (e.g. query strings coerced to numbers).
 *
 * The schema should have a shape like:
 *   z.object({ body: z.object({...}), params: z.object({...}), query: z.object({...}) })
 */
export function validate(schema: ZodObject<ZodRawShape>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse({
      body: req.body,
      params: req.params,
      query: req.query,
    });

    if (!result.success) {
      const messages = (result.error as ZodError).issues.map(
        (e) => `${e.path.slice(1).join('.')}: ${e.message}`
      );
      sendError(res, messages.join(', '), 400, 'VALIDATION_ERROR');
      return;
    }

    // Write transformed values back so controllers get correct types
    const parsed = result.data as { body?: unknown; params?: unknown; query?: unknown };
    if (parsed.body !== undefined) req.body = parsed.body;
    if (parsed.params !== undefined) Object.assign(req.params, parsed.params);
    if (parsed.query !== undefined) Object.assign(req.query, parsed.query);

    next();
  };
}
