-- CreateTable
CREATE TABLE "split_bills" (
    "id" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "totalAmount" DECIMAL(18,2) NOT NULL,
    "shareAmount" DECIMAL(18,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "split_bills_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "split_bill_participants" (
    "id" TEXT NOT NULL,
    "splitBillId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "moneyRequestId" TEXT,

    CONSTRAINT "split_bill_participants_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "split_bills_creatorId_idx" ON "split_bills"("creatorId");

-- CreateIndex
CREATE UNIQUE INDEX "split_bill_participants_moneyRequestId_key" ON "split_bill_participants"("moneyRequestId");

-- CreateIndex
CREATE INDEX "split_bill_participants_userId_idx" ON "split_bill_participants"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "split_bill_participants_splitBillId_userId_key" ON "split_bill_participants"("splitBillId", "userId");

-- AddForeignKey
ALTER TABLE "split_bills" ADD CONSTRAINT "split_bills_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "split_bill_participants" ADD CONSTRAINT "split_bill_participants_splitBillId_fkey" FOREIGN KEY ("splitBillId") REFERENCES "split_bills"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "split_bill_participants" ADD CONSTRAINT "split_bill_participants_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "split_bill_participants" ADD CONSTRAINT "split_bill_participants_moneyRequestId_fkey" FOREIGN KEY ("moneyRequestId") REFERENCES "money_requests"("id") ON DELETE SET NULL ON UPDATE CASCADE;
