-- AlterTable
ALTER TABLE "Customer" ALTER COLUMN "companyCode" SET DEFAULT ('AML-'::text || lpad(nextval('company_code_seq'::regclass)::text, 5, '0'::text));

-- AlterTable
ALTER TABLE "OperationService" ADD COLUMN     "agentCompanyId" TEXT;

-- CreateIndex
CREATE INDEX "OperationService_agentCompanyId_idx" ON "OperationService"("agentCompanyId");

-- AddForeignKey
ALTER TABLE "OperationService" ADD CONSTRAINT "OperationService_agentCompanyId_fkey" FOREIGN KEY ("agentCompanyId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
