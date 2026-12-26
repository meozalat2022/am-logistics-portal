-- AlterTable
ALTER TABLE "Customer" ALTER COLUMN "companyCode" SET DEFAULT ('AML-'::text || lpad(nextval('company_code_seq'::regclass)::text, 5, '0'::text));

-- AlterTable
ALTER TABLE "Operation" ALTER COLUMN "reference" SET DEFAULT ('AML-OP-'::text || lpad(nextval('operation_reference_seq'::regclass)::text, 6, '0'::text));

-- AlterTable
ALTER TABLE "Quotation" ALTER COLUMN "reference" SET DEFAULT ('AML-QT-'::text || lpad(nextval('quotation_reference_seq'::regclass)::text, 6, '0'::text));

-- AlterTable
ALTER TABLE "RFQ" ALTER COLUMN "reference" SET DEFAULT ('AML-RFQ-'::text || lpad(nextval('rfq_reference_seq'::regclass)::text, 6, '0'::text));

-- AlterTable
ALTER TABLE "SALCase" ADD COLUMN     "calendarSnapshot" JSONB;

-- CreateTable
CREATE TABLE "SALCalendarSettings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "timeZone" TEXT NOT NULL DEFAULT 'Africa/Cairo',
    "workingDays" INTEGER[] DEFAULT ARRAY[0, 1, 2, 3, 4]::INTEGER[],
    "openingTime" TEXT NOT NULL DEFAULT '09:00',
    "closingTime" TEXT NOT NULL DEFAULT '17:00',
    "createdById" TEXT NOT NULL,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SALCalendarSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SALPublicHoliday" (
    "id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "createdById" TEXT NOT NULL,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SALPublicHoliday_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SALCalendarSettings_createdById_idx" ON "SALCalendarSettings"("createdById");

-- CreateIndex
CREATE INDEX "SALCalendarSettings_updatedById_idx" ON "SALCalendarSettings"("updatedById");

-- CreateIndex
CREATE UNIQUE INDEX "SALPublicHoliday_date_key" ON "SALPublicHoliday"("date");

-- CreateIndex
CREATE INDEX "SALPublicHoliday_createdById_idx" ON "SALPublicHoliday"("createdById");

-- CreateIndex
CREATE INDEX "SALPublicHoliday_updatedById_idx" ON "SALPublicHoliday"("updatedById");

-- AddForeignKey
ALTER TABLE "SALCalendarSettings" ADD CONSTRAINT "SALCalendarSettings_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SALCalendarSettings" ADD CONSTRAINT "SALCalendarSettings_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SALPublicHoliday" ADD CONSTRAINT "SALPublicHoliday_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SALPublicHoliday" ADD CONSTRAINT "SALPublicHoliday_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
