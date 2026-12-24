-- AlterTable
ALTER TABLE "Customer" ALTER COLUMN "companyCode" SET DEFAULT ('AML-'::text || lpad(nextval('company_code_seq'::regclass)::text, 5, '0'::text));

-- AlterTable
ALTER TABLE "Operation" ADD COLUMN     "salesExecutiveId" TEXT,
ALTER COLUMN "reference" SET DEFAULT ('AML-OP-'::text || lpad(nextval('operation_reference_seq'::regclass)::text, 6, '0'::text));

-- AlterTable
ALTER TABLE "Quotation" ALTER COLUMN "reference" SET DEFAULT ('AML-QT-'::text || lpad(nextval('quotation_reference_seq'::regclass)::text, 6, '0'::text));

-- AlterTable
ALTER TABLE "RFQ" ALTER COLUMN "reference" SET DEFAULT ('AML-RFQ-'::text || lpad(nextval('rfq_reference_seq'::regclass)::text, 6, '0'::text));

-- CreateIndex
CREATE INDEX "Operation_salesExecutiveId_idx" ON "Operation"("salesExecutiveId");

-- AddForeignKey
ALTER TABLE "Operation" ADD CONSTRAINT "Operation_salesExecutiveId_fkey" FOREIGN KEY ("salesExecutiveId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
