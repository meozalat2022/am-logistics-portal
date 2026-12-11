-- AlterTable
ALTER TABLE "Customer" ALTER COLUMN "companyCode" SET DEFAULT ('AML-'::text || lpad(nextval('company_code_seq'::regclass)::text, 5, '0'::text));

-- AlterTable
ALTER TABLE "OperationService" ADD COLUMN     "carrierCompanyId" TEXT;

-- CreateIndex
CREATE INDEX "OperationService_carrierCompanyId_idx" ON "OperationService"("carrierCompanyId");

-- AddForeignKey
ALTER TABLE "OperationService" ADD CONSTRAINT "OperationService_carrierCompanyId_fkey" FOREIGN KEY ("carrierCompanyId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
