
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.ts";

const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DATABASE_URL,
  }),
});

async function main() {
  const results = await prisma.$queryRaw`
    SELECT
      table_name,
      column_name,
      column_default,
      is_nullable,
      data_type
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND (
        (table_name = 'Customer' AND column_name = 'companyCode')
        OR (table_name = 'Operation' AND column_name = 'reference')
        OR (table_name = 'Quotation' AND column_name = 'reference')
        OR (table_name = 'RFQ' AND column_name = 'reference')
      )
    ORDER BY table_name, column_name
  `;

  console.log("\nCURRENT DATABASE DEFAULTS:");
  console.table(results);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
