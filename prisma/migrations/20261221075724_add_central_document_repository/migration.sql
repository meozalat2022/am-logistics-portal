-- CreateEnum
CREATE TYPE "DocumentCategory" AS ENUM ('CUSTOMER_DOCUMENT', 'COMMERCIAL_DOCUMENT', 'SHIPPING_DOCUMENT', 'CUSTOMS_DOCUMENT', 'FINANCIAL_DOCUMENT', 'LEGAL_DOCUMENT', 'INTERNAL_DOCUMENT', 'OTHER');

-- AlterTable
ALTER TABLE "Customer" ALTER COLUMN "companyCode" SET DEFAULT ('AML-'::text || lpad(nextval('company_code_seq'::regclass)::text, 5, '0'::text));

-- AlterTable
ALTER TABLE "Operation" ALTER COLUMN "reference" SET DEFAULT ('AML-OP-'::text || lpad(nextval('operation_reference_seq'::regclass)::text, 6, '0'::text));

-- AlterTable
ALTER TABLE "Quotation" ALTER COLUMN "reference" SET DEFAULT ('AML-QT-'::text || lpad(nextval('quotation_reference_seq'::regclass)::text, 6, '0'::text));

-- AlterTable
ALTER TABLE "RFQ" ALTER COLUMN "reference" SET DEFAULT ('AML-RFQ-'::text || lpad(nextval('rfq_reference_seq'::regclass)::text, 6, '0'::text));

-- CreateTable
CREATE TABLE "Document" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "category" "DocumentCategory" NOT NULL,
    "originalFilename" TEXT NOT NULL,
    "storagePath" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" BIGINT NOT NULL,
    "uploadedById" TEXT NOT NULL,
    "isArchived" BOOLEAN NOT NULL DEFAULT false,
    "archivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Document_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DocumentCompanyLink" (
    "documentId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DocumentCompanyLink_pkey" PRIMARY KEY ("documentId","companyId")
);

-- CreateTable
CREATE TABLE "DocumentRFQLink" (
    "documentId" TEXT NOT NULL,
    "rfqId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DocumentRFQLink_pkey" PRIMARY KEY ("documentId","rfqId")
);

-- CreateTable
CREATE TABLE "DocumentQuotationLink" (
    "documentId" TEXT NOT NULL,
    "quotationId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DocumentQuotationLink_pkey" PRIMARY KEY ("documentId","quotationId")
);

-- CreateTable
CREATE TABLE "DocumentOperationLink" (
    "documentId" TEXT NOT NULL,
    "operationId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DocumentOperationLink_pkey" PRIMARY KEY ("documentId","operationId")
);

-- CreateIndex
CREATE UNIQUE INDEX "Document_storagePath_key" ON "Document"("storagePath");

-- CreateIndex
CREATE INDEX "Document_title_idx" ON "Document"("title");

-- CreateIndex
CREATE INDEX "Document_category_idx" ON "Document"("category");

-- CreateIndex
CREATE INDEX "Document_isArchived_idx" ON "Document"("isArchived");

-- CreateIndex
CREATE INDEX "Document_uploadedById_idx" ON "Document"("uploadedById");

-- CreateIndex
CREATE INDEX "Document_createdAt_idx" ON "Document"("createdAt");

-- CreateIndex
CREATE INDEX "DocumentCompanyLink_companyId_idx" ON "DocumentCompanyLink"("companyId");

-- CreateIndex
CREATE INDEX "DocumentRFQLink_rfqId_idx" ON "DocumentRFQLink"("rfqId");

-- CreateIndex
CREATE INDEX "DocumentQuotationLink_quotationId_idx" ON "DocumentQuotationLink"("quotationId");

-- CreateIndex
CREATE INDEX "DocumentOperationLink_operationId_idx" ON "DocumentOperationLink"("operationId");

-- AddForeignKey
ALTER TABLE "Document" ADD CONSTRAINT "Document_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentCompanyLink" ADD CONSTRAINT "DocumentCompanyLink_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "Document"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentCompanyLink" ADD CONSTRAINT "DocumentCompanyLink_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentRFQLink" ADD CONSTRAINT "DocumentRFQLink_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "Document"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentRFQLink" ADD CONSTRAINT "DocumentRFQLink_rfqId_fkey" FOREIGN KEY ("rfqId") REFERENCES "RFQ"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentQuotationLink" ADD CONSTRAINT "DocumentQuotationLink_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "Document"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentQuotationLink" ADD CONSTRAINT "DocumentQuotationLink_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "Quotation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentOperationLink" ADD CONSTRAINT "DocumentOperationLink_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "Document"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentOperationLink" ADD CONSTRAINT "DocumentOperationLink_operationId_fkey" FOREIGN KEY ("operationId") REFERENCES "Operation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
