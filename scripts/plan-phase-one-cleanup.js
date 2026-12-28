
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.ts";
const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});

const prisma = new PrismaClient({ adapter });

const TEST_USER_EMAIL = "sales.test@amlogistics-eg.com";
const SUPER_ADMIN_EMAIL = "info@amlogistics-eg.com";

const OUTPUT_DIR = path.join(process.cwd(), "backups");
const OUTPUT_FILE = path.join(
  OUTPUT_DIR,
  "phase-one-cleanup-dry-run.json"
);

function quoteIdentifier(value) {
  return `"${String(value).replace(/"/g, '""')}"`;
}

async function getTableCounts() {
  const tables = await prisma.$queryRaw`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_type = 'BASE TABLE'
    ORDER BY table_name
  `;

  const results = [];

  for (const table of tables) {
    const tableName = table.table_name;
    const sql = `SELECT COUNT(*)::bigint AS count FROM public.${quoteIdentifier(tableName)}`;

    const rows = await prisma.$queryRawUnsafe(sql);

    results.push({
      table: tableName,
      count: Number(rows[0].count),
    });
  }

  return results;
}

async function getUsers() {
  return prisma.$queryRaw`
    SELECT
      id,
      name,
      email,
      role::text AS role,
      "isActive",
      "createdAt"
    FROM public."User"
    ORDER BY "createdAt"
  `;
}

async function getForeignKeys() {
  return prisma.$queryRaw`
    SELECT
      child_ns.nspname AS child_schema,
      child.relname AS child_table,
      child_col.attname AS child_column,
      parent_ns.nspname AS parent_schema,
      parent.relname AS parent_table,
      parent_col.attname AS parent_column,
      con.conname AS constraint_name,
      CASE con.confdeltype
        WHEN 'a' THEN 'NO ACTION'
        WHEN 'r' THEN 'RESTRICT'
        WHEN 'c' THEN 'CASCADE'
        WHEN 'n' THEN 'SET NULL'
        WHEN 'd' THEN 'SET DEFAULT'
        ELSE 'UNKNOWN'
      END AS on_delete
    FROM pg_constraint con
    JOIN pg_class child ON child.oid = con.conrelid
    JOIN pg_namespace child_ns ON child_ns.oid = child.relnamespace
    JOIN pg_class parent ON parent.oid = con.confrelid
    JOIN pg_namespace parent_ns ON parent_ns.oid = parent.relnamespace
    JOIN LATERAL unnest(con.conkey) WITH ORDINALITY child_key(attnum, ord)
      ON true
    JOIN LATERAL unnest(con.confkey) WITH ORDINALITY parent_key(attnum, ord)
      ON parent_key.ord = child_key.ord
    JOIN pg_attribute child_col
      ON child_col.attrelid = child.oid
     AND child_col.attnum = child_key.attnum
    JOIN pg_attribute parent_col
      ON parent_col.attrelid = parent.oid
     AND parent_col.attnum = parent_key.attnum
    WHERE con.contype = 'f'
      AND child_ns.nspname = 'public'
    ORDER BY parent.relname, child.relname, con.conname
  `;
}

async function getStorageReferences() {
  const rfqAttachments = await prisma.$queryRaw`
    SELECT
      id,
      "rfqId",
      "originalFilename",
      "storagePath"
    FROM public."RFQAttachment"
    ORDER BY id
  `;

  const documents = await prisma.$queryRaw`
    SELECT
      id,
      title,
      category::text AS category,
      "storagePath"
    FROM public."Document"
    ORDER BY id
  `;

  return {
    rfqAttachments,
    documents,
  };
}

async function getPreservedConfiguration() {
  const calendarSettings = await prisma.$queryRaw`
    SELECT *
    FROM public."SALCalendarSettings"
  `;

  const publicHolidays = await prisma.$queryRaw`
    SELECT *
    FROM public."SALPublicHoliday"
    ORDER BY date
  `;

  const exchangeRates = await prisma.$queryRaw`
    SELECT
      id,
      currency,
      year,
      month,
      "rateToUSD",
      "createdAt"
    FROM public."MonthlyExchangeRate"
    ORDER BY year, month, currency
  `;

  return {
    calendarSettings,
    publicHolidays,
    exchangeRates,
  };
}

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is missing.");
  }

  console.log("\n========================================");
  console.log("AM LOGISTICS - PHASE ONE CLEANUP AUDIT");
  console.log("MODE: DRY RUN - READ ONLY");
  console.log("========================================\n");

  const [tableCounts, users, foreignKeys, storage, configuration] =
    await Promise.all([
      getTableCounts(),
      getUsers(),
      getForeignKeys(),
      getStorageReferences(),
      getPreservedConfiguration(),
    ]);

  const testUser = users.find(
    (user) => user.email.toLowerCase() === TEST_USER_EMAIL
  );

  const superAdmin = users.find(
    (user) => user.email.toLowerCase() === SUPER_ADMIN_EMAIL
  );

  const report = {
    generatedAt: new Date().toISOString(),
    mode: "DRY_RUN_READ_ONLY",
    database: "Supabase PostgreSQL",
    users: {
      all: users,
      intendedRemoval: testUser || null,
      intendedPreservation: superAdmin || null,
    },
    tableCounts,
    foreignKeys,
    storageReferences: storage,
    configurationToReview: configuration,
    safetyChecks: {
      testUserFound: Boolean(testUser),
      superAdminFound: Boolean(superAdmin),
      superAdminRoleValid: superAdmin?.role === "SUPER_ADMIN",
      schemaChanges: false,
      databaseDeletes: false,
      databaseUpdates: false,
      tableTruncation: false,
      sequenceResets: false,
      storageDeletes: false,
    },
  };

  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  fs.writeFileSync(
    OUTPUT_FILE,
    JSON.stringify(report, null, 2),
    "utf8"
  );

  console.log("\n--- USERS ---");
  console.table(
    users.map(({ id, name, email, role, isActive }) => ({
      id,
      name,
      email,
      role,
      isActive,
    }))
  );

  console.log("\n--- TABLE COUNTS ---");
  console.table(tableCounts);

  console.log("\n--- STORAGE REFERENCES ---");
  console.log(
    "RFQ attachments:",
    storage.rfqAttachments.length
  );
  console.log(
    "Central documents:",
    storage.documents.length
  );

  console.log("\n--- CONFIGURATION TO REVIEW ---");
  console.log(
    "SAL Calendar Settings:",
    configuration.calendarSettings.length
  );
  console.log(
    "SAL Public Holidays:",
    configuration.publicHolidays.length
  );
  console.log(
    "Monthly Exchange Rates:",
    configuration.exchangeRates.length
  );

  console.log("\n--- SAFETY CHECKS ---");
  console.table(report.safetyChecks);

  console.log("\n--- FOREIGN KEY RELATIONSHIPS ---");
  console.log("Relationships inspected:", foreignKeys.length);

  console.log("\nReport saved to:");
  console.log(OUTPUT_FILE);

  console.log("\nNo database or storage records were modified.");
}

main()
  .catch((error) => {
    console.error("\nDRY RUN FAILED:");
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
