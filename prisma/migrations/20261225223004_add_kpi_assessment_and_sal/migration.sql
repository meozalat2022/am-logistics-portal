-- CreateEnum
CREATE TYPE "KPIPeriodType" AS ENUM ('MONTHLY', 'QUARTERLY');

-- CreateEnum
CREATE TYPE "KPIPeriodStatus" AS ENUM ('DRAFT', 'OPEN', 'CLOSED');

-- CreateEnum
CREATE TYPE "KPIAssessmentStatus" AS ENUM ('DRAFT', 'CALCULATED', 'SUBMITTED', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "IndividualKPIType" AS ENUM ('RATE_SOURCING_TURNAROUND', 'QUOTATION_ACCURACY', 'ASSIGNED_SHIPMENT_EXECUTION', 'CUSTOMER_SERVICE_EXCEPTION_MANAGEMENT', 'COST_CONTROL_FILE_COMPLETION');

-- CreateEnum
CREATE TYPE "CompanyKPIType" AS ENUM ('COMPANY_GROSS_PROFIT', 'COMPANY_CASH_COLLECTION', 'COMPANY_SERVICE_QUALITY');

-- CreateEnum
CREATE TYPE "SALServiceCategory" AS ENUM ('AIR_FREIGHT', 'SEA_FREIGHT', 'INLAND_TRANSPORTATION', 'CUSTOMS_CLEARANCE', 'IOR');

-- CreateEnum
CREATE TYPE "SALClockType" AS ENUM ('WORKING_HOURS', 'CONTINUOUS_HOURS', 'NOT_APPLICABLE');

-- CreateEnum
CREATE TYPE "SALCaseStatus" AS ENUM ('PENDING_INFORMATION', 'READY', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'EXCEPTION_PENDING', 'EXCEPTION_APPROVED', 'EXCEPTION_REJECTED');

-- CreateEnum
CREATE TYPE "SALEventType" AS ENUM ('CASE_CREATED', 'INFORMATION_REQUESTED', 'INFORMATION_RECEIVED', 'COMPLETE_REQUEST_RECEIVED', 'ASSIGNMENT_CHANGED', 'QUOTATION_DELIVERED', 'CANCELLATION_REQUESTED', 'EXCEPTION_SUBMITTED', 'EXCEPTION_APPROVED', 'EXCEPTION_REJECTED');

-- CreateEnum
CREATE TYPE "KPIEvidenceSourceType" AS ENUM ('SAL_CASE', 'QUOTATION', 'OPERATION_SERVICE', 'CUSTOMER_CASE', 'FINANCIAL_RECORD', 'DOCUMENT', 'OTHER');


-- CreateTable
CREATE TABLE "KPIAssessmentPeriod" (
    "id" TEXT NOT NULL,
    "periodType" "KPIPeriodType" NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "status" "KPIPeriodStatus" NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "KPIAssessmentPeriod_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "KPIAssessment" (
    "id" TEXT NOT NULL,
    "periodId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "status" "KPIAssessmentStatus" NOT NULL DEFAULT 'DRAFT',
    "totalIndividualScore" DECIMAL(8,4),
    "companyScore" DECIMAL(8,4),
    "finalScore" DECIMAL(8,4),
    "calculationSnapshot" JSONB,
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "approvedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "reviewComments" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "KPIAssessment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "KPIResult" (
    "id" TEXT NOT NULL,
    "assessmentId" TEXT NOT NULL,
    "kpiType" "IndividualKPIType" NOT NULL,
    "weight" DECIMAL(6,3) NOT NULL,
    "targetValue" DECIMAL(12,4),
    "actualValue" DECIMAL(12,4),
    "achievementRate" DECIMAL(8,4),
    "cappedAchievement" DECIMAL(8,4),
    "weightedScore" DECIMAL(8,4),
    "calculationSnapshot" JSONB,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "KPIResult_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompanyKPIAssessment" (
    "id" TEXT NOT NULL,
    "periodId" TEXT NOT NULL,
    "status" "KPIAssessmentStatus" NOT NULL DEFAULT 'DRAFT',
    "totalCompanyScore" DECIMAL(8,4),
    "calculationSnapshot" JSONB,
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "approvedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "reviewComments" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CompanyKPIAssessment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompanyKPIResult" (
    "id" TEXT NOT NULL,
    "companyAssessmentId" TEXT NOT NULL,
    "kpiType" "CompanyKPIType" NOT NULL,
    "weight" DECIMAL(6,3) NOT NULL,
    "targetValue" DECIMAL(12,4),
    "actualValue" DECIMAL(12,4),
    "achievementRate" DECIMAL(8,4),
    "cappedAchievement" DECIMAL(8,4),
    "weightedScore" DECIMAL(8,4),
    "calculationSnapshot" JSONB,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CompanyKPIResult_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SALCase" (
    "id" TEXT NOT NULL,
    "rfqShipmentServiceId" TEXT NOT NULL,
    "assignedToId" TEXT,
    "serviceCategory" "SALServiceCategory" NOT NULL,
    "clockType" "SALClockType" NOT NULL DEFAULT 'NOT_APPLICABLE',
    "slaTargetMinutes" INTEGER,
    "completeReceivedAt" TIMESTAMP(3),
    "deadlineAt" TIMESTAMP(3),
    "deliveredAt" TIMESTAMP(3),
    "status" "SALCaseStatus" NOT NULL DEFAULT 'PENDING_INFORMATION',
    "exclusionReason" TEXT,
    "exceptionApprovedById" TEXT,
    "exceptionApprovedAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SALCase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SALEvent" (
    "id" TEXT NOT NULL,
    "salCaseId" TEXT NOT NULL,
    "eventType" "SALEventType" NOT NULL,
    "eventAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actorId" TEXT,
    "notes" TEXT,
    "details" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SALEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "KPIEvidence" (
    "id" TEXT NOT NULL,
    "individualResultId" TEXT,
    "companyResultId" TEXT,
    "sourceType" "KPIEvidenceSourceType" NOT NULL,
    "sourceId" TEXT,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "KPIEvidence_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "KPIAssessmentPeriod_startDate_endDate_idx" ON "KPIAssessmentPeriod"("startDate", "endDate");

-- CreateIndex
CREATE INDEX "KPIAssessmentPeriod_status_idx" ON "KPIAssessmentPeriod"("status");

-- CreateIndex
CREATE UNIQUE INDEX "KPIAssessmentPeriod_periodType_startDate_endDate_key" ON "KPIAssessmentPeriod"("periodType", "startDate", "endDate");

-- CreateIndex
CREATE INDEX "KPIAssessment_employeeId_idx" ON "KPIAssessment"("employeeId");

-- CreateIndex
CREATE INDEX "KPIAssessment_status_idx" ON "KPIAssessment"("status");

-- CreateIndex
CREATE UNIQUE INDEX "KPIAssessment_periodId_employeeId_key" ON "KPIAssessment"("periodId", "employeeId");

-- CreateIndex
CREATE INDEX "KPIResult_kpiType_idx" ON "KPIResult"("kpiType");

-- CreateIndex
CREATE UNIQUE INDEX "KPIResult_assessmentId_kpiType_key" ON "KPIResult"("assessmentId", "kpiType");

-- CreateIndex
CREATE UNIQUE INDEX "CompanyKPIAssessment_periodId_key" ON "CompanyKPIAssessment"("periodId");

-- CreateIndex
CREATE INDEX "CompanyKPIResult_kpiType_idx" ON "CompanyKPIResult"("kpiType");

-- CreateIndex
CREATE UNIQUE INDEX "CompanyKPIResult_companyAssessmentId_kpiType_key" ON "CompanyKPIResult"("companyAssessmentId", "kpiType");

-- CreateIndex
CREATE INDEX "SALCase_rfqShipmentServiceId_idx" ON "SALCase"("rfqShipmentServiceId");

-- CreateIndex
CREATE INDEX "SALCase_assignedToId_idx" ON "SALCase"("assignedToId");

-- CreateIndex
CREATE INDEX "SALCase_serviceCategory_idx" ON "SALCase"("serviceCategory");

-- CreateIndex
CREATE INDEX "SALCase_status_idx" ON "SALCase"("status");

-- CreateIndex
CREATE INDEX "SALCase_completeReceivedAt_idx" ON "SALCase"("completeReceivedAt");

-- CreateIndex
CREATE INDEX "SALCase_deadlineAt_idx" ON "SALCase"("deadlineAt");

-- CreateIndex
CREATE INDEX "SALEvent_salCaseId_eventAt_idx" ON "SALEvent"("salCaseId", "eventAt");

-- CreateIndex
CREATE INDEX "SALEvent_eventType_idx" ON "SALEvent"("eventType");

-- CreateIndex
CREATE INDEX "SALEvent_actorId_idx" ON "SALEvent"("actorId");

-- CreateIndex
CREATE INDEX "KPIEvidence_individualResultId_idx" ON "KPIEvidence"("individualResultId");

-- CreateIndex
CREATE INDEX "KPIEvidence_companyResultId_idx" ON "KPIEvidence"("companyResultId");

-- CreateIndex
CREATE INDEX "KPIEvidence_sourceType_sourceId_idx" ON "KPIEvidence"("sourceType", "sourceId");

-- AddForeignKey
ALTER TABLE "KPIAssessment" ADD CONSTRAINT "KPIAssessment_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "KPIAssessmentPeriod"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KPIAssessment" ADD CONSTRAINT "KPIAssessment_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KPIAssessment" ADD CONSTRAINT "KPIAssessment_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KPIAssessment" ADD CONSTRAINT "KPIAssessment_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KPIResult" ADD CONSTRAINT "KPIResult_assessmentId_fkey" FOREIGN KEY ("assessmentId") REFERENCES "KPIAssessment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompanyKPIAssessment" ADD CONSTRAINT "CompanyKPIAssessment_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "KPIAssessmentPeriod"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompanyKPIAssessment" ADD CONSTRAINT "CompanyKPIAssessment_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompanyKPIAssessment" ADD CONSTRAINT "CompanyKPIAssessment_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompanyKPIResult" ADD CONSTRAINT "CompanyKPIResult_companyAssessmentId_fkey" FOREIGN KEY ("companyAssessmentId") REFERENCES "CompanyKPIAssessment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SALCase" ADD CONSTRAINT "SALCase_rfqShipmentServiceId_fkey" FOREIGN KEY ("rfqShipmentServiceId") REFERENCES "RFQShipmentService"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SALCase" ADD CONSTRAINT "SALCase_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SALCase" ADD CONSTRAINT "SALCase_exceptionApprovedById_fkey" FOREIGN KEY ("exceptionApprovedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SALEvent" ADD CONSTRAINT "SALEvent_salCaseId_fkey" FOREIGN KEY ("salCaseId") REFERENCES "SALCase"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SALEvent" ADD CONSTRAINT "SALEvent_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KPIEvidence" ADD CONSTRAINT "KPIEvidence_individualResultId_fkey" FOREIGN KEY ("individualResultId") REFERENCES "KPIResult"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KPIEvidence" ADD CONSTRAINT "KPIEvidence_companyResultId_fkey" FOREIGN KEY ("companyResultId") REFERENCES "CompanyKPIResult"("id") ON DELETE CASCADE ON UPDATE CASCADE;
