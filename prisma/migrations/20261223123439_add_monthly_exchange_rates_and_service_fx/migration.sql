-- AlterTable
ALTER TABLE "Customer" ALTER COLUMN "companyCode" SET DEFAULT ('AML-'::text || lpad(nextval('company_code_seq'::regclass)::text, 5, '0'::text));

-- AlterTable
ALTER TABLE "Operation" ALTER COLUMN "reference" SET DEFAULT ('AML-OP-'::text || lpad(nextval('operation_reference_seq'::regclass)::text, 6, '0'::text));

-- AlterTable
ALTER TABLE "OperationService" ADD COLUMN     "costExchangeRate" DECIMAL(18,8),
ADD COLUMN     "costExchangeRateAppliedAt" TIMESTAMP(3),
ADD COLUMN     "costInUSD" DECIMAL(18,2),
ADD COLUMN     "costRecordedAt" TIMESTAMP(3),
ADD COLUMN     "revenueExchangeRate" DECIMAL(18,8),
ADD COLUMN     "revenueExchangeRateAppliedAt" TIMESTAMP(3),
ADD COLUMN     "revenueInUSD" DECIMAL(18,2),
ADD COLUMN     "revenueRecordedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Quotation" ALTER COLUMN "reference" SET DEFAULT ('AML-QT-'::text || lpad(nextval('quotation_reference_seq'::regclass)::text, 6, '0'::text));

-- AlterTable
ALTER TABLE "RFQ" ALTER COLUMN "reference" SET DEFAULT ('AML-RFQ-'::text || lpad(nextval('rfq_reference_seq'::regclass)::text, 6, '0'::text));

-- CreateTable
CREATE TABLE "MonthlyExchangeRate" (
    "id" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "rateToUSD" DECIMAL(18,8) NOT NULL,
    "createdById" TEXT NOT NULL,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MonthlyExchangeRate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MonthlyExchangeRate_createdById_idx" ON "MonthlyExchangeRate"("createdById");

-- CreateIndex
CREATE INDEX "MonthlyExchangeRate_updatedById_idx" ON "MonthlyExchangeRate"("updatedById");

-- CreateIndex
CREATE UNIQUE INDEX "MonthlyExchangeRate_currency_year_month_key" ON "MonthlyExchangeRate"("currency", "year", "month");

-- AddForeignKey
ALTER TABLE "MonthlyExchangeRate" ADD CONSTRAINT "MonthlyExchangeRate_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MonthlyExchangeRate" ADD CONSTRAINT "MonthlyExchangeRate_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
