-- AlterTable
ALTER TABLE "Customer" ALTER COLUMN "companyCode" SET DEFAULT ('AML-'::text || lpad(nextval('company_code_seq'::regclass)::text, 5, '0'::text));

-- AlterTable
ALTER TABLE "Operation" ALTER COLUMN "reference" SET DEFAULT ('AML-OP-'::text || lpad(nextval('operation_reference_seq'::regclass)::text, 6, '0'::text));

-- CreateTable
CREATE TABLE "OperationStatusHistory" (
    "id" TEXT NOT NULL,
    "operationId" TEXT NOT NULL,
    "status" "OperationStatus" NOT NULL,
    "note" TEXT,
    "changedById" TEXT NOT NULL,
    "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OperationStatusHistory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "OperationStatusHistory_operationId_idx" ON "OperationStatusHistory"("operationId");

-- CreateIndex
CREATE INDEX "OperationStatusHistory_changedAt_idx" ON "OperationStatusHistory"("changedAt");

-- CreateIndex
CREATE INDEX "OperationStatusHistory_changedById_idx" ON "OperationStatusHistory"("changedById");

-- AddForeignKey
ALTER TABLE "OperationStatusHistory" ADD CONSTRAINT "OperationStatusHistory_operationId_fkey" FOREIGN KEY ("operationId") REFERENCES "Operation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OperationStatusHistory" ADD CONSTRAINT "OperationStatusHistory_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
