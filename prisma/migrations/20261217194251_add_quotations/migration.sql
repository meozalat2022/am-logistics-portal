CREATE SEQUENCE IF NOT EXISTS "quotation_reference_seq" START WITH 1 INCREMENT BY 1;

/*
  Warnings:

  - A unique constraint covering the columns `[sourceQuotationId]` on the table `Operation` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateEnum
CREATE TYPE "QuotationStatus" AS ENUM ('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'ISSUED', 'ACCEPTED', 'REJECTED', 'EXPIRED', 'SUPERSEDED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "QuotationApprovalDecision" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "QuotationApprover" AS ENUM ('CEO', 'COO');

-- CreateEnum
CREATE TYPE "QuotationAcceptanceMethod" AS ENUM ('EMAIL', 'SIGNED_DOCUMENT', 'CUSTOMER_PORTAL', 'WHATSAPP', 'OTHER');

-- AlterTable
ALTER TABLE "Customer" ALTER COLUMN "companyCode" SET DEFAULT ('AML-'::text || lpad(nextval('company_code_seq'::regclass)::text, 5, '0'::text));

-- AlterTable
ALTER TABLE "Operation" ADD COLUMN     "sourceQuotationId" TEXT,
ALTER COLUMN "reference" SET DEFAULT ('AML-OP-'::text || lpad(nextval('operation_reference_seq'::regclass)::text, 6, '0'::text));

-- CreateTable
CREATE TABLE "Quotation" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL DEFAULT ('AML-QT-'::text || lpad(nextval('quotation_reference_seq'::regclass)::text, 6, '0'::text)),
    "companyId" TEXT NOT NULL,
    "contactId" TEXT,
    "createdById" TEXT NOT NULL,
    "status" "QuotationStatus" NOT NULL DEFAULT 'DRAFT',
    "revisionRootId" TEXT,
    "previousQuotationId" TEXT,
    "revisionNumber" INTEGER NOT NULL DEFAULT 1,
    "revisionReason" TEXT,
    "validityDays" INTEGER NOT NULL DEFAULT 7,
    "issuedAt" TIMESTAMP(3),
    "validUntil" TIMESTAMP(3),
    "calculationCurrency" TEXT NOT NULL DEFAULT 'USD',
    "subtotal" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "discountAmount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "taxAmount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "totalAmount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "totalCostBase" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "totalRevenueBase" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "grossProfitBase" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "grossProfitMargin" DECIMAL(9,4) NOT NULL DEFAULT 0,
    "customerNameSnapshot" TEXT,
    "contactNameSnapshot" TEXT,
    "contactEmailSnapshot" TEXT,
    "customerAddressSnapshot" TEXT,
    "paymentTerms" TEXT,
    "customerTerms" TEXT,
    "internalNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Quotation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuotationItem" (
    "id" TEXT NOT NULL,
    "quotationId" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "serviceType" "ServiceType" NOT NULL,
    "transportMode" "TransportMode" NOT NULL DEFAULT 'NOT_APPLICABLE',
    "description" TEXT NOT NULL,
    "origin" TEXT,
    "destination" TEXT,
    "quantity" DECIMAL(12,3) NOT NULL DEFAULT 1,
    "packageType" TEXT,
    "packageCount" INTEGER,
    "grossWeightKg" DECIMAL(12,3),
    "volumeCbm" DECIMAL(12,4),
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "unitCost" DECIMAL(18,4) NOT NULL DEFAULT 0,
    "unitSellingPrice" DECIMAL(18,4) NOT NULL DEFAULT 0,
    "totalCost" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "totalSellingPrice" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "exchangeRateToCalculationCurrency" DECIMAL(18,8) NOT NULL DEFAULT 1,
    "costInCalculationCurrency" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "revenueInCalculationCurrency" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "grossProfit" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "grossProfitMargin" DECIMAL(9,4) NOT NULL DEFAULT 0,
    "internalNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "QuotationItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuotationApproval" (
    "id" TEXT NOT NULL,
    "quotationId" TEXT NOT NULL,
    "requiredApprover" "QuotationApprover" NOT NULL,
    "assignedToId" TEXT,
    "decidedById" TEXT,
    "decision" "QuotationApprovalDecision" NOT NULL DEFAULT 'PENDING',
    "comments" TEXT,
    "decisionDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "QuotationApproval_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuotationAcceptance" (
    "id" TEXT NOT NULL,
    "quotationId" TEXT NOT NULL,
    "acceptedByName" TEXT NOT NULL,
    "acceptedByEmail" TEXT,
    "acceptanceDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acceptanceMethod" "QuotationAcceptanceMethod" NOT NULL,
    "acceptanceReference" TEXT,
    "acceptanceNotes" TEXT,
    "recordedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QuotationAcceptance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuotationSnapshot" (
    "id" TEXT NOT NULL,
    "quotationId" TEXT NOT NULL,
    "snapshotVersion" INTEGER NOT NULL DEFAULT 1,
    "snapshotData" JSONB NOT NULL,
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "pdfUrl" TEXT,

    CONSTRAINT "QuotationSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Quotation_reference_key" ON "Quotation"("reference");

-- CreateIndex
CREATE INDEX "Quotation_companyId_idx" ON "Quotation"("companyId");

-- CreateIndex
CREATE INDEX "Quotation_contactId_idx" ON "Quotation"("contactId");

-- CreateIndex
CREATE INDEX "Quotation_createdById_idx" ON "Quotation"("createdById");

-- CreateIndex
CREATE INDEX "Quotation_status_idx" ON "Quotation"("status");

-- CreateIndex
CREATE INDEX "Quotation_createdAt_idx" ON "Quotation"("createdAt");

-- CreateIndex
CREATE INDEX "Quotation_validUntil_idx" ON "Quotation"("validUntil");

-- CreateIndex
CREATE INDEX "Quotation_revisionRootId_idx" ON "Quotation"("revisionRootId");

-- CreateIndex
CREATE INDEX "Quotation_previousQuotationId_idx" ON "Quotation"("previousQuotationId");

-- CreateIndex
CREATE UNIQUE INDEX "Quotation_revisionRootId_revisionNumber_key" ON "Quotation"("revisionRootId", "revisionNumber");

-- CreateIndex
CREATE INDEX "QuotationItem_quotationId_idx" ON "QuotationItem"("quotationId");

-- CreateIndex
CREATE INDEX "QuotationItem_serviceType_idx" ON "QuotationItem"("serviceType");

-- CreateIndex
CREATE INDEX "QuotationApproval_quotationId_idx" ON "QuotationApproval"("quotationId");

-- CreateIndex
CREATE INDEX "QuotationApproval_assignedToId_idx" ON "QuotationApproval"("assignedToId");

-- CreateIndex
CREATE INDEX "QuotationApproval_decidedById_idx" ON "QuotationApproval"("decidedById");

-- CreateIndex
CREATE INDEX "QuotationApproval_decision_idx" ON "QuotationApproval"("decision");

-- CreateIndex
CREATE UNIQUE INDEX "QuotationApproval_quotationId_requiredApprover_key" ON "QuotationApproval"("quotationId", "requiredApprover");

-- CreateIndex
CREATE UNIQUE INDEX "QuotationAcceptance_quotationId_key" ON "QuotationAcceptance"("quotationId");

-- CreateIndex
CREATE INDEX "QuotationAcceptance_acceptanceDate_idx" ON "QuotationAcceptance"("acceptanceDate");

-- CreateIndex
CREATE INDEX "QuotationAcceptance_recordedById_idx" ON "QuotationAcceptance"("recordedById");

-- CreateIndex
CREATE UNIQUE INDEX "QuotationSnapshot_quotationId_key" ON "QuotationSnapshot"("quotationId");

-- CreateIndex
CREATE INDEX "QuotationSnapshot_generatedAt_idx" ON "QuotationSnapshot"("generatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Operation_sourceQuotationId_key" ON "Operation"("sourceQuotationId");

-- AddForeignKey
ALTER TABLE "Operation" ADD CONSTRAINT "Operation_sourceQuotationId_fkey" FOREIGN KEY ("sourceQuotationId") REFERENCES "Quotation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quotation" ADD CONSTRAINT "Quotation_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quotation" ADD CONSTRAINT "Quotation_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "CustomerContact"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quotation" ADD CONSTRAINT "Quotation_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quotation" ADD CONSTRAINT "Quotation_revisionRootId_fkey" FOREIGN KEY ("revisionRootId") REFERENCES "Quotation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quotation" ADD CONSTRAINT "Quotation_previousQuotationId_fkey" FOREIGN KEY ("previousQuotationId") REFERENCES "Quotation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuotationItem" ADD CONSTRAINT "QuotationItem_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "Quotation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuotationApproval" ADD CONSTRAINT "QuotationApproval_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "Quotation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuotationApproval" ADD CONSTRAINT "QuotationApproval_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuotationApproval" ADD CONSTRAINT "QuotationApproval_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuotationAcceptance" ADD CONSTRAINT "QuotationAcceptance_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "Quotation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuotationAcceptance" ADD CONSTRAINT "QuotationAcceptance_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuotationSnapshot" ADD CONSTRAINT "QuotationSnapshot_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "Quotation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
