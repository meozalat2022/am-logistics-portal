-- CreateEnum
CREATE TYPE "OperationStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'COMPLETED', 'ON_HOLD', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ServiceType" AS ENUM ('FCL', 'LCL', 'AIR_FREIGHT', 'LAND_TRANSPORTATION', 'CUSTOMS_CLEARANCE', 'IOR');

-- CreateEnum
CREATE TYPE "TransportMode" AS ENUM ('SEA', 'AIR', 'LAND', 'NOT_APPLICABLE');

-- CreateEnum
CREATE TYPE "ServiceStatus" AS ENUM ('PENDING', 'BOOKED', 'IN_PROGRESS', 'ARRIVED', 'CUSTOMS_CLEARANCE', 'OUT_FOR_DELIVERY', 'COMPLETED', 'ON_HOLD', 'CANCELLED');

-- CreateTable
CREATE TABLE "Operation" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "title" TEXT,
    "status" "OperationStatus" NOT NULL DEFAULT 'OPEN',
    "description" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Operation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OperationService" (
    "id" TEXT NOT NULL,
    "operationId" TEXT NOT NULL,
    "serviceType" "ServiceType" NOT NULL,
    "transportMode" "TransportMode" NOT NULL DEFAULT 'NOT_APPLICABLE',
    "status" "ServiceStatus" NOT NULL DEFAULT 'PENDING',
    "assignedToId" TEXT,
    "origin" TEXT,
    "destination" TEXT,
    "carrier" TEXT,
    "agent" TEXT,
    "bookingNumber" TEXT,
    "containerNumber" TEXT,
    "etd" TIMESTAMP(3),
    "eta" TIMESTAMP(3),
    "revenue" DECIMAL(12,2),
    "cost" DECIMAL(12,2),
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OperationService_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceStatusHistory" (
    "id" TEXT NOT NULL,
    "serviceId" TEXT NOT NULL,
    "status" "ServiceStatus" NOT NULL,
    "note" TEXT,
    "changedById" TEXT NOT NULL,
    "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ServiceStatusHistory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Operation_reference_key" ON "Operation"("reference");

-- CreateIndex
CREATE INDEX "Operation_customerId_idx" ON "Operation"("customerId");

-- CreateIndex
CREATE INDEX "Operation_status_idx" ON "Operation"("status");

-- CreateIndex
CREATE INDEX "Operation_createdById_idx" ON "Operation"("createdById");

-- CreateIndex
CREATE INDEX "Operation_createdAt_idx" ON "Operation"("createdAt");

-- CreateIndex
CREATE INDEX "OperationService_operationId_idx" ON "OperationService"("operationId");

-- CreateIndex
CREATE INDEX "OperationService_serviceType_idx" ON "OperationService"("serviceType");

-- CreateIndex
CREATE INDEX "OperationService_status_idx" ON "OperationService"("status");

-- CreateIndex
CREATE INDEX "OperationService_assignedToId_idx" ON "OperationService"("assignedToId");

-- CreateIndex
CREATE INDEX "OperationService_etd_idx" ON "OperationService"("etd");

-- CreateIndex
CREATE INDEX "OperationService_eta_idx" ON "OperationService"("eta");

-- CreateIndex
CREATE INDEX "ServiceStatusHistory_serviceId_idx" ON "ServiceStatusHistory"("serviceId");

-- CreateIndex
CREATE INDEX "ServiceStatusHistory_changedAt_idx" ON "ServiceStatusHistory"("changedAt");

-- AddForeignKey
ALTER TABLE "Operation" ADD CONSTRAINT "Operation_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Operation" ADD CONSTRAINT "Operation_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OperationService" ADD CONSTRAINT "OperationService_operationId_fkey" FOREIGN KEY ("operationId") REFERENCES "Operation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OperationService" ADD CONSTRAINT "OperationService_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceStatusHistory" ADD CONSTRAINT "ServiceStatusHistory_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "OperationService"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceStatusHistory" ADD CONSTRAINT "ServiceStatusHistory_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
