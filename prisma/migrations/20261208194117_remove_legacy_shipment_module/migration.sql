/*
  Warnings:

  - You are about to drop the `Shipment` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `ShipmentStatusHistory` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "Shipment" DROP CONSTRAINT "Shipment_createdById_fkey";

-- DropForeignKey
ALTER TABLE "Shipment" DROP CONSTRAINT "Shipment_customerId_fkey";

-- DropForeignKey
ALTER TABLE "ShipmentStatusHistory" DROP CONSTRAINT "ShipmentStatusHistory_changedById_fkey";

-- DropForeignKey
ALTER TABLE "ShipmentStatusHistory" DROP CONSTRAINT "ShipmentStatusHistory_shipmentId_fkey";

-- AlterTable
ALTER TABLE "Customer" ALTER COLUMN "companyCode" SET DEFAULT ('AML-'::text || lpad(nextval('company_code_seq'::regclass)::text, 5, '0'::text));

-- DropTable
DROP TABLE "Shipment";

-- DropTable
DROP TABLE "ShipmentStatusHistory";

-- DropEnum
DROP TYPE "ShipmentMode";

-- DropEnum
DROP TYPE "ShipmentStatus";
