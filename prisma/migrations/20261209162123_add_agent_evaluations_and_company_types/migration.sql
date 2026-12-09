-- CreateEnum
CREATE TYPE "AgentEvaluationSource" AS ENUM ('MANUAL', 'INTERACTION_PROMPT');

-- CreateEnum
CREATE TYPE "AgentInteractionType" AS ENUM ('GENERAL', 'QUOTATION_RESPONSE', 'OPERATION_COMPLETION');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "CompanyType" ADD VALUE 'SHIPPING_LINE';
ALTER TYPE "CompanyType" ADD VALUE 'INLAND_CONTRACTOR';
ALTER TYPE "CompanyType" ADD VALUE 'CUSTOMS_CLEARANCE_AGENT';

-- AlterTable
ALTER TABLE "Customer" ALTER COLUMN "companyCode" SET DEFAULT ('AML-'::text || lpad(nextval('company_code_seq'::regclass)::text, 5, '0'::text));

-- CreateTable
CREATE TABLE "AgentEvaluation" (
    "id" TEXT NOT NULL,
    "agentCompanyId" TEXT NOT NULL,
    "operationId" TEXT,
    "createdById" TEXT NOT NULL,
    "source" "AgentEvaluationSource" NOT NULL DEFAULT 'MANUAL',
    "interactionType" "AgentInteractionType" NOT NULL DEFAULT 'GENERAL',
    "interactionDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "responseSpeed" INTEGER NOT NULL,
    "cooperation" INTEGER NOT NULL,
    "quotationTimeliness" INTEGER NOT NULL,
    "quotationQuality" INTEGER NOT NULL,
    "reliability" INTEGER NOT NULL,
    "comments" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AgentEvaluation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AgentEvaluation_agentCompanyId_idx" ON "AgentEvaluation"("agentCompanyId");

-- CreateIndex
CREATE INDEX "AgentEvaluation_operationId_idx" ON "AgentEvaluation"("operationId");

-- CreateIndex
CREATE INDEX "AgentEvaluation_createdById_idx" ON "AgentEvaluation"("createdById");

-- CreateIndex
CREATE INDEX "AgentEvaluation_interactionDate_idx" ON "AgentEvaluation"("interactionDate");

-- AddForeignKey
ALTER TABLE "AgentEvaluation" ADD CONSTRAINT "AgentEvaluation_agentCompanyId_fkey" FOREIGN KEY ("agentCompanyId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentEvaluation" ADD CONSTRAINT "AgentEvaluation_operationId_fkey" FOREIGN KEY ("operationId") REFERENCES "Operation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentEvaluation" ADD CONSTRAINT "AgentEvaluation_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
