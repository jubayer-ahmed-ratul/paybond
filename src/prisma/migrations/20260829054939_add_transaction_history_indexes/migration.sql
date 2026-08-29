-- CreateIndex
CREATE INDEX "transactions_senderId_createdAt_idx" ON "transactions"("senderId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "transactions_receiverId_createdAt_idx" ON "transactions"("receiverId", "createdAt" DESC);
