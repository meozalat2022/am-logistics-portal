-- Create RFQ reference sequence
CREATE SEQUENCE "rfq_reference_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
-- CreateEnum
CREATE TYPE "RFQStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'WAITING_FOR_CUSTOMER', 'READY_FOR_QUOTATION', 'QUOTED', 'CLOSED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "RFQEvidenceType" AS ENUM ('CUSTOMER_EMAIL', 'WHATSAPP', 'SIGNED_REQUEST', 'CUSTOMER_DOCUMENT', 'OTHER');

-- CreateEnum
CREATE TYPE "RFQAttachmentCategory" AS ENUM ('CUSTOMER_REQUEST_EVIDENCE', 'SUPPORTING_DOCUMENT', 'CARGO_PHOTO', 'OTHER');

-- CreateEnum
CREATE TYPE "RFQInformationRequestStatus" AS ENUM ('OPEN', 'RESPONDED', 'RESOLVED');

-- AlterTable
ALTER TABLE "Customer" ALTER COLUMN "companyCode" SET DEFAULT ('AML-'::text || lpad(nextval('company_code_seq'::regclass)::text, 5, '0'::text));

-- AlterTable
ALTER TABLE "Operation" ALTER COLUMN "reference" SET DEFAULT ('AML-OP-'::text || lpad(nextval('operation_reference_seq'::regclass)::text, 6, '0'::text));

-- AlterTable
ALTER TABLE "Quotation" ADD COLUMN     "rfqId" TEXT,
ALTER COLUMN "reference" SET DEFAULT ('AML-QT-'::text || lpad(nextval('quotation_reference_seq'::regclass)::text, 6, '0'::text));

-- CreateTable
CREATE TABLE "RFQ" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL DEFAULT ('AML-RFQ-'::text || lpad(nextval('rfq_reference_seq'::regclass)::text, 6, '0'::text)),
    "companyId" TEXT NOT NULL,
    "contactId" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "assignedToId" TEXT,
    "status" "RFQStatus" NOT NULL DEFAULT 'DRAFT',
    "subject" TEXT,
    "customerReference" TEXT,
    "submittedAt" TIMESTAMP(3),
    "lastMeaningfulActivityAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" TIMESTAMP(3),
    "closedById" TEXT,
    "closureReason" TEXT,
    "cancelledAt" TIMESTAMP(3),
    "cancellationReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RFQ_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RFQShipment" (
    "id" TEXT NOT NULL,
    "rfqId" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "origin" TEXT NOT NULL,
    "destination" TEXT NOT NULL,
    "transportMode" "TransportMode" NOT NULL,
    "cargoDescription" TEXT,
    "commodity" TEXT,
    "quantity" DECIMAL(12,3),
    "packageType" TEXT,
    "packageCount" INTEGER,
    "grossWeightKg" DECIMAL(12,3),
    "volumeCbm" DECIMAL(12,4),
    "lengthCm" DECIMAL(10,2),
    "widthCm" DECIMAL(10,2),
    "heightCm" DECIMAL(10,2),
    "cargoReadyDate" TIMESTAMP(3),
    "handlingInstructions" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RFQShipment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RFQShipmentService" (
    "id" TEXT NOT NULL,
    "shipmentId" TEXT NOT NULL,
    "serviceType" "ServiceType" NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RFQShipmentService_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RFQAttachment" (
    "id" TEXT NOT NULL,
    "rfqId" TEXT NOT NULL,
    "shipmentId" TEXT,
    "informationRequestId" TEXT,
    "category" "RFQAttachmentCategory" NOT NULL,
    "evidenceType" "RFQEvidenceType",
    "description" TEXT,
    "originalFilename" TEXT NOT NULL,
    "storagePath" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" BIGINT NOT NULL,
    "uploadedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RFQAttachment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RFQStatusHistory" (
    "id" TEXT NOT NULL,
    "rfqId" TEXT NOT NULL,
    "oldStatus" "RFQStatus",
    "newStatus" "RFQStatus" NOT NULL,
    "comments" TEXT,
    "changedById" TEXT NOT NULL,
    "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RFQStatusHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RFQRevision" (
    "id" TEXT NOT NULL,
    "rfqId" TEXT NOT NULL,
    "revisionNumber" INTEGER NOT NULL,
    "snapshotData" JSONB NOT NULL,
    "reason" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RFQRevision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RFQChangeLog" (
    "id" TEXT NOT NULL,
    "rfqId" TEXT NOT NULL,
    "fieldName" TEXT NOT NULL,
    "oldValue" JSONB,
    "newValue" JSONB,
    "reason" TEXT NOT NULL,
    "changedById" TEXT NOT NULL,
    "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RFQChangeLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RFQInformationRequest" (
    "id" TEXT NOT NULL,
    "rfqId" TEXT NOT NULL,
    "requestedById" TEXT NOT NULL,
    "respondedById" TEXT,
    "requestText" TEXT NOT NULL,
    "responseText" TEXT,
    "status" "RFQInformationRequestStatus" NOT NULL DEFAULT 'OPEN',
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "respondedAt" TIMESTAMP(3),
    "resolvedAt" TIMESTAMP(3),

    CONSTRAINT "RFQInformationRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RFQReadReceipt" (
    "id" TEXT NOT NULL,
    "rfqId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RFQReadReceipt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuotationItemRFQService" (
    "id" TEXT NOT NULL,
    "quotationItemId" TEXT NOT NULL,
    "rfqShipmentServiceId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QuotationItemRFQService_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RFQ_reference_key" ON "RFQ"("reference");

-- CreateIndex
CREATE INDEX "RFQ_companyId_idx" ON "RFQ"("companyId");

-- CreateIndex
CREATE INDEX "RFQ_contactId_idx" ON "RFQ"("contactId");

-- CreateIndex
CREATE INDEX "RFQ_createdById_idx" ON "RFQ"("createdById");

-- CreateIndex
CREATE INDEX "RFQ_assignedToId_idx" ON "RFQ"("assignedToId");

-- CreateIndex
CREATE INDEX "RFQ_status_idx" ON "RFQ"("status");

-- CreateIndex
CREATE INDEX "RFQ_submittedAt_idx" ON "RFQ"("submittedAt");

-- CreateIndex
CREATE INDEX "RFQ_lastMeaningfulActivityAt_idx" ON "RFQ"("lastMeaningfulActivityAt");

-- CreateIndex
CREATE INDEX "RFQ_createdAt_idx" ON "RFQ"("createdAt");

-- CreateIndex
CREATE INDEX "RFQShipment_rfqId_idx" ON "RFQShipment"("rfqId");

-- CreateIndex
CREATE INDEX "RFQShipment_transportMode_idx" ON "RFQShipment"("transportMode");

-- CreateIndex
CREATE INDEX "RFQShipmentService_shipmentId_idx" ON "RFQShipmentService"("shipmentId");

-- CreateIndex
CREATE INDEX "RFQShipmentService_serviceType_idx" ON "RFQShipmentService"("serviceType");

-- CreateIndex
CREATE UNIQUE INDEX "RFQShipmentService_shipmentId_serviceType_key" ON "RFQShipmentService"("shipmentId", "serviceType");

-- CreateIndex
CREATE UNIQUE INDEX "RFQAttachment_storagePath_key" ON "RFQAttachment"("storagePath");

-- CreateIndex
CREATE INDEX "RFQAttachment_rfqId_idx" ON "RFQAttachment"("rfqId");

-- CreateIndex
CREATE INDEX "RFQAttachment_shipmentId_idx" ON "RFQAttachment"("shipmentId");

-- CreateIndex
CREATE INDEX "RFQAttachment_informationRequestId_idx" ON "RFQAttachment"("informationRequestId");

-- CreateIndex
CREATE INDEX "RFQAttachment_category_idx" ON "RFQAttachment"("category");

-- CreateIndex
CREATE INDEX "RFQAttachment_uploadedById_idx" ON "RFQAttachment"("uploadedById");

-- CreateIndex
CREATE INDEX "RFQAttachment_createdAt_idx" ON "RFQAttachment"("createdAt");

-- CreateIndex
CREATE INDEX "RFQStatusHistory_rfqId_idx" ON "RFQStatusHistory"("rfqId");

-- CreateIndex
CREATE INDEX "RFQStatusHistory_changedById_idx" ON "RFQStatusHistory"("changedById");

-- CreateIndex
CREATE INDEX "RFQStatusHistory_changedAt_idx" ON "RFQStatusHistory"("changedAt");

-- CreateIndex
CREATE INDEX "RFQRevision_rfqId_idx" ON "RFQRevision"("rfqId");

-- CreateIndex
CREATE INDEX "RFQRevision_createdById_idx" ON "RFQRevision"("createdById");

-- CreateIndex
CREATE INDEX "RFQRevision_createdAt_idx" ON "RFQRevision"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "RFQRevision_rfqId_revisionNumber_key" ON "RFQRevision"("rfqId", "revisionNumber");

-- CreateIndex
CREATE INDEX "RFQChangeLog_rfqId_idx" ON "RFQChangeLog"("rfqId");

-- CreateIndex
CREATE INDEX "RFQChangeLog_changedById_idx" ON "RFQChangeLog"("changedById");

-- CreateIndex
CREATE INDEX "RFQChangeLog_changedAt_idx" ON "RFQChangeLog"("changedAt");

-- CreateIndex
CREATE INDEX "RFQChangeLog_fieldName_idx" ON "RFQChangeLog"("fieldName");

-- CreateIndex
CREATE INDEX "RFQInformationRequest_rfqId_idx" ON "RFQInformationRequest"("rfqId");

-- CreateIndex
CREATE INDEX "RFQInformationRequest_requestedById_idx" ON "RFQInformationRequest"("requestedById");

-- CreateIndex
CREATE INDEX "RFQInformationRequest_respondedById_idx" ON "RFQInformationRequest"("respondedById");

-- CreateIndex
CREATE INDEX "RFQInformationRequest_status_idx" ON "RFQInformationRequest"("status");

-- CreateIndex
CREATE INDEX "RFQInformationRequest_requestedAt_idx" ON "RFQInformationRequest"("requestedAt");

-- CreateIndex
CREATE INDEX "RFQReadReceipt_userId_idx" ON "RFQReadReceipt"("userId");

-- CreateIndex
CREATE INDEX "RFQReadReceipt_openedAt_idx" ON "RFQReadReceipt"("openedAt");

-- CreateIndex
CREATE UNIQUE INDEX "RFQReadReceipt_rfqId_userId_key" ON "RFQReadReceipt"("rfqId", "userId");

-- CreateIndex
CREATE INDEX "QuotationItemRFQService_quotationItemId_idx" ON "QuotationItemRFQService"("quotationItemId");

-- CreateIndex
CREATE INDEX "QuotationItemRFQService_rfqShipmentServiceId_idx" ON "QuotationItemRFQService"("rfqShipmentServiceId");

-- CreateIndex
CREATE UNIQUE INDEX "QuotationItemRFQService_quotationItemId_rfqShipmentServiceI_key" ON "QuotationItemRFQService"("quotationItemId", "rfqShipmentServiceId");

-- CreateIndex
CREATE INDEX "Quotation_rfqId_idx" ON "Quotation"("rfqId");

-- AddForeignKey
ALTER TABLE "RFQ" ADD CONSTRAINT "RFQ_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RFQ" ADD CONSTRAINT "RFQ_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "CustomerContact"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RFQ" ADD CONSTRAINT "RFQ_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RFQ" ADD CONSTRAINT "RFQ_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RFQ" ADD CONSTRAINT "RFQ_closedById_fkey" FOREIGN KEY ("closedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RFQShipment" ADD CONSTRAINT "RFQShipment_rfqId_fkey" FOREIGN KEY ("rfqId") REFERENCES "RFQ"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RFQShipmentService" ADD CONSTRAINT "RFQShipmentService_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "RFQShipment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RFQAttachment" ADD CONSTRAINT "RFQAttachment_rfqId_fkey" FOREIGN KEY ("rfqId") REFERENCES "RFQ"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RFQAttachment" ADD CONSTRAINT "RFQAttachment_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "RFQShipment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RFQAttachment" ADD CONSTRAINT "RFQAttachment_informationRequestId_fkey" FOREIGN KEY ("informationRequestId") REFERENCES "RFQInformationRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RFQAttachment" ADD CONSTRAINT "RFQAttachment_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RFQStatusHistory" ADD CONSTRAINT "RFQStatusHistory_rfqId_fkey" FOREIGN KEY ("rfqId") REFERENCES "RFQ"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RFQStatusHistory" ADD CONSTRAINT "RFQStatusHistory_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RFQRevision" ADD CONSTRAINT "RFQRevision_rfqId_fkey" FOREIGN KEY ("rfqId") REFERENCES "RFQ"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RFQRevision" ADD CONSTRAINT "RFQRevision_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RFQChangeLog" ADD CONSTRAINT "RFQChangeLog_rfqId_fkey" FOREIGN KEY ("rfqId") REFERENCES "RFQ"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RFQChangeLog" ADD CONSTRAINT "RFQChangeLog_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RFQInformationRequest" ADD CONSTRAINT "RFQInformationRequest_rfqId_fkey" FOREIGN KEY ("rfqId") REFERENCES "RFQ"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RFQInformationRequest" ADD CONSTRAINT "RFQInformationRequest_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RFQInformationRequest" ADD CONSTRAINT "RFQInformationRequest_respondedById_fkey" FOREIGN KEY ("respondedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RFQReadReceipt" ADD CONSTRAINT "RFQReadReceipt_rfqId_fkey" FOREIGN KEY ("rfqId") REFERENCES "RFQ"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RFQReadReceipt" ADD CONSTRAINT "RFQReadReceipt_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quotation" ADD CONSTRAINT "Quotation_rfqId_fkey" FOREIGN KEY ("rfqId") REFERENCES "RFQ"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuotationItemRFQService" ADD CONSTRAINT "QuotationItemRFQService_quotationItemId_fkey" FOREIGN KEY ("quotationItemId") REFERENCES "QuotationItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuotationItemRFQService" ADD CONSTRAINT "QuotationItemRFQService_rfqShipmentServiceId_fkey" FOREIGN KEY ("rfqShipmentServiceId") REFERENCES "RFQShipmentService"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
