
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.ts";

const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DATABASE_URL,
  }),
});

async function main() {
  console.log("\nQUOTATION REVISION CHAIN AUDIT");
  console.log("MODE: READ ONLY\n");

  const quotations = await prisma.$queryRaw`
    SELECT
      q.id,
      q.reference,
      q."revisionNumber",
      q."revisionRootId",
      root.reference AS root_reference,
      q."previousQuotationId",
      previous.reference AS previous_reference,
      (
        SELECT COUNT(*)::int
        FROM public."Quotation" child
        WHERE child."previousQuotationId" = q.id
      ) AS previous_revision_children,
      (
        SELECT COUNT(*)::int
        FROM public."Quotation" child
        WHERE child."revisionRootId" = q.id
      ) AS revision_root_children
    FROM public."Quotation" q
    LEFT JOIN public."Quotation" root
      ON root.id = q."revisionRootId"
    LEFT JOIN public."Quotation" previous
      ON previous.id = q."previousQuotationId"
    ORDER BY
      COALESCE(q."revisionRootId", q.id),
      q."revisionNumber",
      q."createdAt"
  `;

  console.log("TOTAL QUOTATIONS:", quotations.length);
  console.log("\nREVISION RELATIONSHIPS:");

  console.table(quotations);

  const summary = await prisma.$queryRaw`
    SELECT
      COUNT(*)::int AS total_quotations,
      COUNT(*) FILTER (
        WHERE "previousQuotationId" IS NOT NULL
      )::int AS quotations_with_previous,
      COUNT(*) FILTER (
        WHERE "revisionRootId" IS NOT NULL
      )::int AS quotations_with_root,
      COUNT(*) FILTER (
        WHERE "previousQuotationId" IS NULL
          AND "revisionRootId" IS NULL
      )::int AS standalone_quotations
    FROM public."Quotation"
  `;

  console.log("\nREVISION SUMMARY:");
  console.table(summary);

  console.log("\nNo database records were modified.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
