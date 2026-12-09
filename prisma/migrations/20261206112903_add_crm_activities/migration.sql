-- CreateEnum
CREATE TYPE "CRMActivityType" AS ENUM ('VISIT', 'CALL', 'EMAIL', 'MEETING', 'FOLLOW_UP');

-- CreateEnum
CREATE TYPE "CRMActivityStatus" AS ENUM ('OPEN', 'COMPLETED', 'CANCELLED');

-- CreateTable
CREATE TABLE "CRMActivity" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "contactId" TEXT,
    "createdById" TEXT NOT NULL,
    "activityType" "CRMActivityType" NOT NULL,
    "subject" TEXT NOT NULL,
    "activityDate" TIMESTAMP(3) NOT NULL,
    "notes" TEXT,
    "outcome" TEXT,
    "nextFollowUpAt" TIMESTAMP(3),
    "status" "CRMActivityStatus" NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CRMActivity_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CRMActivity_customerId_idx" ON "CRMActivity"("customerId");

-- CreateIndex
CREATE INDEX "CRMActivity_contactId_idx" ON "CRMActivity"("contactId");

-- CreateIndex
CREATE INDEX "CRMActivity_createdById_idx" ON "CRMActivity"("createdById");

-- CreateIndex
CREATE INDEX "CRMActivity_activityDate_idx" ON "CRMActivity"("activityDate");

-- CreateIndex
CREATE INDEX "CRMActivity_nextFollowUpAt_idx" ON "CRMActivity"("nextFollowUpAt");

-- CreateIndex
CREATE INDEX "CRMActivity_status_idx" ON "CRMActivity"("status");

-- CreateIndex
CREATE INDEX "CRMActivity_activityType_idx" ON "CRMActivity"("activityType");

-- AddForeignKey
ALTER TABLE "CRMActivity" ADD CONSTRAINT "CRMActivity_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CRMActivity" ADD CONSTRAINT "CRMActivity_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "CustomerContact"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CRMActivity" ADD CONSTRAINT "CRMActivity_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
