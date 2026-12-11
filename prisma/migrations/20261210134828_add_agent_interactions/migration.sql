/*
  Warnings:

  - A unique constraint covering the columns `[interactionId]` on the table `AgentEvaluation` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateEnum
CREATE TYPE "AgentInteractionPromptStatus" AS ENUM ('PENDING', 'DISMISSED', 'EVALUATED');

-- AlterTable
ALTER TABLE "AgentEvaluation" ADD COLUMN     "interactionId" TEXT;

-- AlterTable
ALTER TABLE "Customer" ALTER COLUMN "companyCode" SET DEFAULT ('AML-'::text || lpad(nextval('company_code_seq'::regclass)::text, 5, '0'::text));

-- CreateTable
CREATE TABLE "AgentInteraction" (
    "id" TEXT NOT NULL,
    "agentCompanyId" TEXT NOT NULL,
    "operationId" TEXT,
    "serviceId" TEXT,
    "createdById" TEXT NOT NULL,
    "interactionType" "AgentInteractionType" NOT NULL,
    "interactionDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notes" TEXT,
    "promptStatus" "AgentInteractionPromptStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AgentInteraction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AgentInteraction_agentCompanyId_idx" ON "AgentInteraction"("agentCompanyId");

-- CreateIndex
CREATE INDEX "AgentInteraction_operationId_idx" ON "AgentInteraction"("operationId");

-- CreateIndex
CREATE INDEX "AgentInteraction_serviceId_idx" ON "AgentInteraction"("serviceId");

-- CreateIndex
CREATE INDEX "AgentInteraction_createdById_idx" ON "AgentInteraction"("createdById");

-- CreateIndex
CREATE INDEX "AgentInteraction_interactionType_idx" ON "AgentInteraction"("interactionType");

-- CreateIndex
CREATE INDEX "AgentInteraction_interactionDate_idx" ON "AgentInteraction"("interactionDate");

-- CreateIndex
CREATE INDEX "AgentInteraction_promptStatus_idx" ON "AgentInteraction"("promptStatus");

-- CreateIndex
CREATE UNIQUE INDEX "AgentEvaluation_interactionId_key" ON "AgentEvaluation"("interactionId");

-- AddForeignKey
ALTER TABLE "AgentEvaluation" ADD CONSTRAINT "AgentEvaluation_interactionId_fkey" FOREIGN KEY ("interactionId") REFERENCES "AgentInteraction"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentInteraction" ADD CONSTRAINT "AgentInteraction_agentCompanyId_fkey" FOREIGN KEY ("agentCompanyId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentInteraction" ADD CONSTRAINT "AgentInteraction_operationId_fkey" FOREIGN KEY ("operationId") REFERENCES "Operation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentInteraction" ADD CONSTRAINT "AgentInteraction_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "OperationService"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentInteraction" ADD CONSTRAINT "AgentInteraction_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
