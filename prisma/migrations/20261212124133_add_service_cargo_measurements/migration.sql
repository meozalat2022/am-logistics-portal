-- AlterTable
ALTER TABLE "Customer" ALTER COLUMN "companyCode" SET DEFAULT ('AML-'::text || lpad(nextval('company_code_seq'::regclass)::text, 5, '0'::text));

-- AlterTable
ALTER TABLE "OperationService" ADD COLUMN     "chargeableWeightKg" DECIMAL(12,3),
ADD COLUMN     "grossWeightKg" DECIMAL(12,3),
ADD COLUMN     "volumeCbm" DECIMAL(12,4),
ADD COLUMN     "volumetricFactor" DECIMAL(8,2),
ADD COLUMN     "volumetricWeightKg" DECIMAL(12,3);
