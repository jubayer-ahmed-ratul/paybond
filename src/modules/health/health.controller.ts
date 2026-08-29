import { Request, Response, NextFunction } from 'express';
import { prisma } from '../../prisma/client';
import { sendSuccess } from '../../utils/response';

/**
 * GET /api/v1/health
 *
 * Returns application status plus a live database connectivity check.
 */
export async function healthCheck(
  _req: Request,
  res: Response,
  _next: NextFunction
): Promise<void> {
  try {
    // Lightweight DB ping — executes a raw SQL query
    await prisma.$queryRaw`SELECT 1`;

    sendSuccess(res, {
      status: 'ok',
      timestamp: new Date().toISOString(),
      database: 'connected',
      uptime: process.uptime(),
    });
  } catch (error) {
    // Don't throw — return a degraded status so load balancers can detect it
    sendSuccess(
      res,
      {
        status: 'degraded',
        timestamp: new Date().toISOString(),
        database: 'unreachable',
        uptime: process.uptime(),
      },
      undefined,
      503
    );
  }
}
