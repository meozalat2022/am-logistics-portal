-- AlterTable
ALTER TABLE "Customer" ALTER COLUMN "companyCode" SET DEFAULT ('AML-'::text || lpad(nextval('company_code_seq'::regclass)::text, 5, '0'::text));

-- AlterTable
ALTER TABLE "Operation" ALTER COLUMN "reference" SET DEFAULT ('AML-OP-'::text || lpad(nextval('operation_reference_seq'::regclass)::text, 6, '0'::text));

-- AlterTable
ALTER TABLE "Quotation" ALTER COLUMN "reference" SET DEFAULT ('AML-QT-'::text || lpad(nextval('quotation_reference_seq'::regclass)::text, 6, '0'::text));

-- CreateTable
CREATE TABLE "QuotationRejection" (
    "id" TEXT NOT NULL,
    "quotationId" TEXT NOT NULL,
    "rejectedByName" TEXT NOT NULL,
    "rejectedByEmail" TEXT,
    "rejectionReason" TEXT NOT NULL,
    "rejectionDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "recordedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QuotationRejection_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "QuotationRejection_quotationId_key" ON "QuotationRejection"("quotationId");

-- CreateIndex
CREATE INDEX "QuotationRejection_rejectionDate_idx" ON "QuotationRejection"("rejectionDate");

-- CreateIndex
CREATE INDEX "QuotationRejection_recordedById_idx" ON "QuotationRejection"("recordedById");

-- AddForeignKey
ALTER TABLE "QuotationRejection" ADD CONSTRAINT "QuotationRejection_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "Quotation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuotationRejection" ADD CONSTRAINT "QuotationRejection_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
