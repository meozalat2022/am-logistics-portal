
-- CreateTable
CREATE TABLE "CustomerSalesAssignment" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "salesExecutiveId" TEXT NOT NULL,
    "assignedById" TEXT NOT NULL,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "unassignedById" TEXT,
    "unassignedAt" TIMESTAMP(3),

    CONSTRAINT "CustomerSalesAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CustomerSalesAssignment_companyId_idx"
ON "CustomerSalesAssignment"("companyId");

CREATE INDEX "CustomerSalesAssignment_salesExecutiveId_idx"
ON "CustomerSalesAssignment"("salesExecutiveId");

CREATE INDEX "CustomerSalesAssignment_assignedById_idx"
ON "CustomerSalesAssignment"("assignedById");

CREATE INDEX "CustomerSalesAssignment_unassignedById_idx"
ON "CustomerSalesAssignment"("unassignedById");

CREATE INDEX "CustomerSalesAssignment_unassignedAt_idx"
ON "CustomerSalesAssignment"("unassignedAt");

-- Prevent duplicate active assignments while preserving assignment history
CREATE UNIQUE INDEX "CustomerSalesAssignment_active_unique"
ON "CustomerSalesAssignment"("companyId", "salesExecutiveId")
WHERE "unassignedAt" IS NULL;

-- AddForeignKey
ALTER TABLE "CustomerSalesAssignment"
ADD CONSTRAINT "CustomerSalesAssignment_companyId_fkey"
FOREIGN KEY ("companyId") REFERENCES "Customer"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "CustomerSalesAssignment"
ADD CONSTRAINT "CustomerSalesAssignment_salesExecutiveId_fkey"
FOREIGN KEY ("salesExecutiveId") REFERENCES "User"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "CustomerSalesAssignment"
ADD CONSTRAINT "CustomerSalesAssignment_assignedById_fkey"
FOREIGN KEY ("assignedById") REFERENCES "User"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "CustomerSalesAssignment"
ADD CONSTRAINT "CustomerSalesAssignment_unassignedById_fkey"
FOREIGN KEY ("unassignedById") REFERENCES "User"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
