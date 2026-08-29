import { prisma } from '../prisma/client.js';
import { executeTransfer } from '../services/transfer.service.js';
import { ApiError } from '../utils/ApiError.js';

// ─── Configuration ────────────────────────────────────────

// How often the poller wakes up (milliseconds). 60 s is fine for a hackathon;
// lower it if you need sub-minute precision.
const POLL_INTERVAL_MS = 60_000;

// Maximum transfers processed per tick — prevents a burst of overdue rows
// from blocking the event loop for too long.
const BATCH_SIZE = 10;

// ─── Core tick ────────────────────────────────────────────

/**
 * One polling tick:
 *  1. Find up to BATCH_SIZE transfers that are SCHEDULED and due.
 *  2. For each, attempt to atomically claim it (SCHEDULED → PROCESSING).
 *     The claim uses an UPDATE WHERE status = 'SCHEDULED' so concurrent
 *     processes cannot double-execute the same row.
 *  3. Execute the transfer via the shared atomic service.
 *  4. Mark COMPLETED on success or FAILED (with reason) on error.
 *     A frozen sender is skipped — the row stays SCHEDULED and will be
 *     retried on the next tick after the account is unfrozen.
 */
async function tick(): Promise<void> {
  const now = new Date();

  // Fetch candidate rows — no lock taken here, just a read
  const due = await prisma.scheduledTransfer.findMany({
    where: {
      status: 'SCHEDULED',
      scheduledAt: { lte: now },
    },
    orderBy: { scheduledAt: 'asc' },
    take: BATCH_SIZE,
    select: {
      id: true,
      senderId: true,
      receiverId: true,
      amount: true,
      description: true,
    },
  });

  if (due.length === 0) return;

  console.log(`[ScheduledTransfer] ${due.length} transfer(s) due — processing…`);

  for (const transfer of due) {
    // ── Claim: atomically flip SCHEDULED → PROCESSING ─────────────────────
    // updateMany returns { count: 0 } if another process already claimed this
    // row between the read above and this update — safe to skip.
    const claim = await prisma.scheduledTransfer.updateMany({
      where: { id: transfer.id, status: 'SCHEDULED' },
      data: { status: 'PROCESSING' },
    });

    if (claim.count === 0) {
      // Already claimed by a concurrent process — skip
      continue;
    }

    // ── Freeze check — skip frozen senders, leave row SCHEDULED ───────────
    const sender = await prisma.user.findUnique({
      where: { id: transfer.senderId },
      select: { isFrozen: true },
    });

    if (sender?.isFrozen) {
      // Roll back to SCHEDULED so it retries after unfreeze
      await prisma.scheduledTransfer.update({
        where: { id: transfer.id },
        data: { status: 'SCHEDULED' },
      });
      console.log(
        `[ScheduledTransfer] Skipped ${transfer.id} — sender account is frozen`
      );
      continue;
    }

    // ── Execute transfer ──────────────────────────────────────────────────
    try {
      await executeTransfer({
        senderId: transfer.senderId,
        receiverId: transfer.receiverId,
        amount: transfer.amount.toString(),
        description: transfer.description ?? undefined,
      });

      await prisma.scheduledTransfer.update({
        where: { id: transfer.id },
        data: { status: 'COMPLETED' },
      });

      console.log(`[ScheduledTransfer] Completed ${transfer.id}`);
    } catch (err) {
      // Determine a human-readable failure reason
      const reason =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unknown error';

      await prisma.scheduledTransfer.update({
        where: { id: transfer.id },
        data: { status: 'FAILED', failureReason: reason },
      });

      console.error(`[ScheduledTransfer] Failed ${transfer.id}: ${reason}`);
    }
  }
}

// ─── Poller lifecycle ─────────────────────────────────────

let timer: ReturnType<typeof setInterval> | null = null;

/**
 * Start the poller. Runs an immediate tick then repeats every POLL_INTERVAL_MS.
 * Safe to call multiple times — subsequent calls are no-ops.
 */
export function startScheduledTransferJob(): void {
  if (timer !== null) return; // already running

  // Run immediately on startup so overdue transfers from a server restart
  // are picked up without waiting a full interval
  tick().catch((err) =>
    console.error('[ScheduledTransfer] Tick error:', err)
  );

  timer = setInterval(() => {
    tick().catch((err) =>
      console.error('[ScheduledTransfer] Tick error:', err)
    );
  }, POLL_INTERVAL_MS);

  // setInterval keeps the event loop alive; unref() lets the process exit
  // cleanly when there is no other work (useful in tests / dev restarts)
  timer.unref();

  console.log(
    `[ScheduledTransfer] Poller started — checking every ${POLL_INTERVAL_MS / 1000}s`
  );
}

/**
 * Stop the poller gracefully. Called during server shutdown.
 */
export function stopScheduledTransferJob(): void {
  if (timer === null) return;
  clearInterval(timer);
  timer = null;
  console.log('[ScheduledTransfer] Poller stopped');
}
