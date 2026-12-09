
-- Create company classification enum
CREATE TYPE "CompanyType" AS ENUM ('CUSTOMER', 'AGENT', 'CARRIER', 'SUPPLIER');

-- Create a shared sequence for permanent company codes
CREATE SEQUENCE "company_code_seq" START WITH 1 INCREMENT BY 1;

-- Add company classification and code columns
ALTER TABLE "Customer"
ADD COLUMN "companyCode" TEXT,
ADD COLUMN "companyTypes" "CompanyType"[] NOT NULL DEFAULT ARRAY['CUSTOMER']::"CompanyType"[];

-- Assign permanent codes to existing companies
WITH numbered_companies AS (
    SELECT
        "id",
        ROW_NUMBER() OVER (ORDER BY "createdAt", "id") AS sequence_number
    FROM "Customer"
)
UPDATE "Customer" AS company
SET "companyCode" =
    'AML-' || LPAD(numbered_companies.sequence_number::TEXT, 5, '0')
FROM numbered_companies
WHERE company."id" = numbered_companies."id";

-- Initialize sequence after existing company codes
SELECT setval(
    '"company_code_seq"',
    GREATEST((SELECT COUNT(*) FROM "Customer"), 1),
    (SELECT COUNT(*) > 0 FROM "Customer")
);

-- Enforce required company code and configure automatic generation
ALTER TABLE "Customer"
ALTER COLUMN "companyCode" SET NOT NULL,
ALTER COLUMN "companyCode"
SET DEFAULT ('AML-'::text || lpad(nextval('company_code_seq'::regclass)::text, 5, '0'::text));

-- Enforce unique company codes
CREATE UNIQUE INDEX "Customer_companyCode_key"
ON "Customer"("companyCode");
