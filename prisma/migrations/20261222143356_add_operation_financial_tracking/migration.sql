-- CreateEnum
CREATE TYPE "CollectionPaymentMethod" AS ENUM ('CASH', 'BANK_TRANSFER', 'CHEQUE', 'CARD', 'OTHER');

-- CreateEnum
CREATE TYPE "CollectionStatus" AS ENUM ('POSTED', 'VOIDED');

-- CreateTable
CREATE TABLE "OperationFinancial" (
    "id" TEXT NOT NULL,
    "operationId" TEXT NOT NULL,
    "totalAmountDue" DECIMAL(18,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "notes" TEXT,
    "createdById" TEXT NOT NULL,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OperationFinancial_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaymentInstallment" (
    "id" TEXT NOT NULL,
    "operationFinancialId" TEXT NOT NULL,
    "description" TEXT,
    "amount" DECIMAL(18,2) NOT NULL,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PaymentInstallment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CollectionTransaction" (
    "id" TEXT NOT NULL,
    "operationFinancialId" TEXT NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "collectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paymentMethod" "CollectionPaymentMethod" NOT NULL DEFAULT 'OTHER',
    "reference" TEXT,
    "notes" TEXT,
    "status" "CollectionStatus" NOT NULL DEFAULT 'POSTED',
    "createdById" TEXT NOT NULL,
    "voidedById" TEXT,
    "voidedAt" TIMESTAMP(3),
    "voidReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CollectionTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CollectionAllocation" (
    "id" TEXT NOT NULL,
    "collectionTransactionId" TEXT NOT NULL,
    "paymentInstallmentId" TEXT NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CollectionAllocation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "OperationFinancial_operationId_key" ON "OperationFinancial"("operationId");

-- CreateIndex
CREATE INDEX "OperationFinancial_createdById_idx" ON "OperationFinancial"("createdById");

-- CreateIndex
CREATE INDEX "OperationFinancial_updatedById_idx" ON "OperationFinancial"("updatedById");

-- CreateIndex
CREATE INDEX "OperationFinancial_createdAt_idx" ON "OperationFinancial"("createdAt");

-- CreateIndex
CREATE INDEX "PaymentInstallment_operationFinancialId_idx" ON "PaymentInstallment"("operationFinancialId");

-- CreateIndex
CREATE INDEX "PaymentInstallment_dueDate_idx" ON "PaymentInstallment"("dueDate");

-- CreateIndex
CREATE INDEX "CollectionTransaction_operationFinancialId_idx" ON "CollectionTransaction"("operationFinancialId");

-- CreateIndex
CREATE INDEX "CollectionTransaction_collectedAt_idx" ON "CollectionTransaction"("collectedAt");

-- CreateIndex
CREATE INDEX "CollectionTransaction_status_idx" ON "CollectionTransaction"("status");

-- CreateIndex
CREATE INDEX "CollectionTransaction_createdById_idx" ON "CollectionTransaction"("createdById");

-- CreateIndex
CREATE INDEX "CollectionTransaction_voidedById_idx" ON "CollectionTransaction"("voidedById");

-- CreateIndex
CREATE INDEX "CollectionAllocation_collectionTransactionId_idx" ON "CollectionAllocation"("collectionTransactionId");

-- CreateIndex
CREATE INDEX "CollectionAllocation_paymentInstallmentId_idx" ON "CollectionAllocation"("paymentInstallmentId");

-- CreateIndex
CREATE UNIQUE INDEX "CollectionAllocation_collectionTransactionId_paymentInstall_key" ON "CollectionAllocation"("collectionTransactionId", "paymentInstallmentId");

-- AddForeignKey
ALTER TABLE "OperationFinancial" ADD CONSTRAINT "OperationFinancial_operationId_fkey" FOREIGN KEY ("operationId") REFERENCES "Operation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OperationFinancial" ADD CONSTRAINT "OperationFinancial_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OperationFinancial" ADD CONSTRAINT "OperationFinancial_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentInstallment" ADD CONSTRAINT "PaymentInstallment_operationFinancialId_fkey" FOREIGN KEY ("operationFinancialId") REFERENCES "OperationFinancial"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CollectionTransaction" ADD CONSTRAINT "CollectionTransaction_operationFinancialId_fkey" FOREIGN KEY ("operationFinancialId") REFERENCES "OperationFinancial"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CollectionTransaction" ADD CONSTRAINT "CollectionTransaction_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CollectionTransaction" ADD CONSTRAINT "CollectionTransaction_voidedById_fkey" FOREIGN KEY ("voidedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CollectionAllocation" ADD CONSTRAINT "CollectionAllocation_collectionTransactionId_fkey" FOREIGN KEY ("collectionTransactionId") REFERENCES "CollectionTransaction"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CollectionAllocation" ADD CONSTRAINT "CollectionAllocation_paymentInstallmentId_fkey" FOREIGN KEY ("paymentInstallmentId") REFERENCES "PaymentInstallment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
