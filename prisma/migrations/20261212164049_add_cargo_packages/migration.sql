-- AlterTable
ALTER TABLE "Customer" ALTER COLUMN "companyCode" SET DEFAULT ('AML-'::text || lpad(nextval('company_code_seq'::regclass)::text, 5, '0'::text));

-- CreateTable
CREATE TABLE "CargoPackage" (
    "id" TEXT NOT NULL,
    "serviceId" TEXT NOT NULL,
    "packageType" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "lengthCm" DECIMAL(10,2) NOT NULL,
    "widthCm" DECIMAL(10,2) NOT NULL,
    "heightCm" DECIMAL(10,2) NOT NULL,
    "grossWeightKg" DECIMAL(12,3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CargoPackage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CargoPackage_serviceId_idx" ON "CargoPackage"("serviceId");

-- AddForeignKey
ALTER TABLE "CargoPackage" ADD CONSTRAINT "CargoPackage_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "OperationService"("id") ON DELETE CASCADE ON UPDATE CASCADE;
