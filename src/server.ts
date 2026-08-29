import { env } from './config/env';
import { createApp } from './app';
import { prisma } from './prisma/client';
import {
  startScheduledTransferJob,
  stopScheduledTransferJob,
} from './jobs/scheduledTransfer.job';

async function bootstrap(): Promise<void> {
  // Verify database connectivity before accepting traffic
  try {
    await prisma.$connect();
    console.log('Database connected');
  } catch (error) {
    console.error('  Failed to connect to database:', error);
    process.exit(1);
  }

  const app = createApp();

  // Start the scheduled-transfer poller after the DB is confirmed reachable
  startScheduledTransferJob();

  const server = app.listen(env.PORT, () => {
    console.log(`  Server running on http://localhost:${env.PORT}`);
    console.log(`  Environment: ${env.NODE_ENV}`);
    console.log(`  Health check: http://localhost:${env.PORT}/api/v1/health`);
  });

  // ─── Graceful shutdown ────────────────────────────────
  async function shutdown(signal: string): Promise<void> {
    console.log(`\n${signal} received — shutting down gracefully…`);
    stopScheduledTransferJob();
    server.close(async () => {
      await prisma.$disconnect();
      console.log('Database disconnected. Bye! ');
      process.exit(0);
    });
  }

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  // Catch unhandled promise rejections — log and exit rather than silently ignore
  process.on('unhandledRejection', (reason) => {
    console.error('Unhandled Rejection:', reason);
    process.exit(1);
  });
}

bootstrap();
