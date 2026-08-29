-- CreateEnum
CREATE TYPE "FreezeAction" AS ENUM ('FROZEN', 'UNFROZEN');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "isFrozen" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "freeze_audit_logs" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "action" "FreezeAction" NOT NULL,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "freeze_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "freeze_audit_logs_userId_idx" ON "freeze_audit_logs"("userId");

-- AddForeignKey
ALTER TABLE "freeze_audit_logs" ADD CONSTRAINT "freeze_audit_logs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
