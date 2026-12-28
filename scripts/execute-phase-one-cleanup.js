
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.ts";

const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DATABASE_URL,
  }),
});

const EXECUTE_MODE = process.argv.includes("--execute");

const SUPER_ADMIN = {
  id: "cmwxy5jkb00002cttj0485z3p",
  email: "info@amlogistics-eg.com",
  role: "SUPER_ADMIN",
};

const TEST_USER = {
  id: "cmxa9gw8f0000wkttlnn5a1px",
  email: "sales.test@amlogistics-eg.com",
  role: "SALES_EXECUTIVE",
};

// Exact counts from the approved read-only cleanup report.
const EXPECTED_COUNTS = {
  AgentEvaluation: 2,
  AgentInteraction: 2,
  CRMActivity: 4,
  CargoPackage: 12,
  CollectionAllocation: 4,
  CollectionTransaction: 5,
  CompanyKPIAssessment: 0,
  CompanyKPIResult: 0,
  Customer: 17,
  CustomerContact: 14,
  CustomerSalesAssignment: 2,
  Document: 1,
  DocumentCompanyLink: 1,
  DocumentOperationLink: 0,
  DocumentQuotationLink: 0,
  DocumentRFQLink: 1,
  KPIAssessment: 0,
  KPIAssessmentPeriod: 0,
  KPIEvidence: 0,
  KPIResult: 0,
  MonthlyExchangeRate: 1,
  Operation: 19,
  OperationFinancial: 2,
  OperationService: 23,
  OperationStatusHistory: 2,
  PaymentInstallment: 4,
  Quotation: 18,
  QuotationAcceptance: 5,
  QuotationApproval: 2,
  QuotationItem: 20,
  QuotationItemRFQService: 8,
  QuotationRejection: 1,
  QuotationSnapshot: 6,
  RFQ: 9,
  RFQAttachment: 4,
  RFQChangeLog: 0,
  RFQInformationRequest: 1,
  RFQReadReceipt: 0,
  RFQRevision: 4,
  RFQShipment: 10,
  RFQShipmentService: 10,
  RFQStatusHistory: 18,
  SALCase: 6,
  SALEvent: 18,
  ServiceStatusHistory: 26,
};

// Child records must be deleted before their referenced parents.
// Quotation is handled separately because it has two restrictive
// self-referencing foreign keys.
const DELETE_ORDER = [
  "AgentEvaluation",
  "CRMActivity",
  "CargoPackage",
  "CollectionAllocation",
  "CustomerSalesAssignment",
  "DocumentCompanyLink",
  "DocumentOperationLink",
  "DocumentQuotationLink",
  "DocumentRFQLink",
  "KPIEvidence",
  "MonthlyExchangeRate",
  "QuotationAcceptance",
  "QuotationApproval",
  "QuotationItemRFQService",
  "QuotationRejection",
  "QuotationSnapshot",
  "RFQAttachment",
  "RFQChangeLog",
  "RFQReadReceipt",
  "RFQRevision",
  "RFQStatusHistory",
  "SALEvent",
  "ServiceStatusHistory",
  "AgentInteraction",
  "CollectionTransaction",
  "PaymentInstallment",
  "Document",
  "CompanyKPIResult",
  "KPIResult",
  "QuotationItem",
  "RFQInformationRequest",
  "SALCase",
  "OperationService",
  "OperationFinancial",
  "CompanyKPIAssessment",
  "KPIAssessment",
  "RFQShipmentService",
  "OperationStatusHistory",
  "Operation",
  "KPIAssessmentPeriod",
  "RFQShipment",
  "Quotation",
  "RFQ",
  "CustomerContact",
  "Customer",
];

const PRESERVED_TABLES = [
  "SALCalendarSettings",
  "SALPublicHoliday",
  "_prisma_migrations",
];

function quoteIdentifier(value) {
  return `"${String(value).replaceAll('"', '""')}"`;
}

async function getCount(db, table) {
  const result = await db.$queryRawUnsafe(
    `SELECT COUNT(*)::int AS count FROM public.${quoteIdentifier(table)}`
  );

  return result[0].count;
}




async function verifyTestUserReferences(db, deletionTables) {
  const references = await db.$queryRaw`
    SELECT
      child.relname AS child_table,
      child_att.attname AS child_column
    FROM pg_constraint con
    JOIN pg_class child
      ON child.oid = con.conrelid
    JOIN pg_namespace child_ns
      ON child_ns.oid = child.relnamespace
    JOIN pg_class parent
      ON parent.oid = con.confrelid
    JOIN pg_namespace parent_ns
      ON parent_ns.oid = parent.relnamespace
    JOIN LATERAL unnest(con.conkey)
      WITH ORDINALITY AS child_key(attnum, ord)
      ON TRUE
    JOIN LATERAL unnest(con.confkey)
      WITH ORDINALITY AS parent_key(attnum, ord)
      ON parent_key.ord = child_key.ord
    JOIN pg_attribute child_att
      ON child_att.attrelid = child.oid
      AND child_att.attnum = child_key.attnum
    JOIN pg_attribute parent_att
      ON parent_att.attrelid = parent.oid
      AND parent_att.attnum = parent_key.attnum
    WHERE con.contype = 'f'
      AND child_ns.nspname = 'public'
      AND parent_ns.nspname = 'public'
      AND parent.relname = 'User'
      AND parent_att.attname = 'id'
  `;

  const remainingReferences = [];

  for (const reference of references) {
    const count = await db.$queryRawUnsafe(
      `SELECT COUNT(*)::int AS count
       FROM public.${quoteIdentifier(reference.child_table)}
       WHERE ${quoteIdentifier(reference.child_column)} = $1`,
      TEST_USER.id
    );

    if (
      count[0].count > 0 &&
      !deletionTables.has(reference.child_table)
    ) {
      remainingReferences.push({
        ...reference,
        count: count[0].count,
      });
    }
  }

  if (remainingReferences.length > 0) {
    throw new Error(
      "STOP: The test user is referenced by records outside the deletion scope: " +
      JSON.stringify(remainingReferences)
    );
  }

  console.log("Test user references verified against deletion scope.");
}

async function verifyInitialState(db) {
  console.log("\nCHECKING DATABASE STATE...");

  const users = await db.$queryRaw`
    SELECT id, email, role, "isActive"
    FROM public."User"
    ORDER BY email
  `;

  if (users.length !== 2) {
    throw new Error(
      `STOP: Expected exactly 2 users; found ${users.length}.`
    );
  }

  const admin = users.find(
    (user) => user.id === SUPER_ADMIN.id
  );

  const testUser = users.find(
    (user) => user.id === TEST_USER.id
  );

  if (
    !admin ||
    admin.email !== SUPER_ADMIN.email ||
    admin.role !== SUPER_ADMIN.role ||
    !admin.isActive
  ) {
    throw new Error("STOP: Super Admin verification failed.");
  }

  if (
    !testUser ||
    testUser.email !== TEST_USER.email ||
    testUser.role !== TEST_USER.role
  ) {
    throw new Error("STOP: Test user verification failed.");
  }

  const liveCounts = {};

  for (const [table, expected] of Object.entries(EXPECTED_COUNTS)) {
    const actual = await getCount(db, table);
    liveCounts[table] = actual;

    if (actual !== expected) {
      throw new Error(
        `STOP: ${table} expected ${expected}, found ${actual}.`
      );
    }
  }

  const preservedCounts = {
    SALCalendarSettings: await getCount(db, "SALCalendarSettings"),
    SALPublicHoliday: await getCount(db, "SALPublicHoliday"),
    _prisma_migrations: await getCount(db, "_prisma_migrations"),
  };

  if (
    preservedCounts.SALCalendarSettings !== 1 ||
    preservedCounts.SALPublicHoliday !== 0 ||
    preservedCounts._prisma_migrations !== 30
  ) {
    throw new Error(
      "STOP: Preserved configuration or migration counts changed."
    );
  }

  // Check that no table outside the deletion allowlist references
  // a table scheduled for deletion.
  const foreignKeys = await db.$queryRaw`
    SELECT
      child.relname AS child_table,
      parent.relname AS parent_table,
      child_ns.nspname AS child_schema,
      parent_ns.nspname AS parent_schema,
      con.conname AS constraint_name
    FROM pg_constraint con
    JOIN pg_class child
      ON child.oid = con.conrelid
    JOIN pg_namespace child_ns
      ON child_ns.oid = child.relnamespace
    JOIN pg_class parent
      ON parent.oid = con.confrelid
    JOIN pg_namespace parent_ns
      ON parent_ns.oid = parent.relnamespace
    WHERE con.contype = 'f'
      AND child_ns.nspname = 'public'
      AND parent_ns.nspname = 'public'
  `;

  const deletionTables = new Set(Object.keys(EXPECTED_COUNTS));

  await verifyTestUserReferences(db, deletionTables);

  const externalReferences = foreignKeys.filter(
    (fk) =>
      deletionTables.has(fk.parent_table) &&
      !deletionTables.has(fk.child_table)
  );

  if (externalReferences.length > 0) {
    throw new Error(
      "STOP: External foreign-key references were found: " +
        JSON.stringify(externalReferences)
    );
  }

  // Verify the known quotation revision relationship.
  const revisionRows = await db.$queryRaw`
    SELECT
      id,
      reference,
      "previousQuotationId",
      "revisionRootId"
    FROM public."Quotation"
    WHERE id IN (
      'cmy1cmmcd00097wttq5o6kqqn',
      'cmy1cmmvk000a7wttb8u9yv2c'
    )
    ORDER BY "revisionNumber"
  `;

  if (
    revisionRows.length !== 2 ||
    revisionRows[0].reference !== "TEST-QT-CONV-004-01" ||
    revisionRows[1].reference !== "TEST-QT-CONV-004-02" ||
    revisionRows[1].previousQuotationId !== revisionRows[0].id ||
    revisionRows[1].revisionRootId !== revisionRows[0].id
  ) {
    throw new Error(
      "STOP: Expected quotation revision chain does not match."
    );
  }

  console.log("Super Admin verified.");
  console.log("Test user verified.");
  console.log("All 45 business-table counts match.");
  console.log("Preserved configuration verified.");
  console.log("No external foreign-key references found.");
  console.log("Quotation revision chain verified.");

  return {
    users,
    liveCounts,
    preservedCounts,
    foreignKeyCount: foreignKeys.length,
  };
}

async function captureStorageReferences(db) {
  const rfqFiles = await db.$queryRaw`
    SELECT
      id,
      "storagePath"
    FROM public."RFQAttachment"
    ORDER BY id
  `;

  const documentFiles = await db.$queryRaw`
    SELECT
      id,
      "storagePath"
    FROM public."Document"
    ORDER BY id
  `;

  return {
    rfqBucket: "rfq-documents",
    companyBucket: "company-documents",
    rfqFiles,
    documentFiles,
    totalFiles: rfqFiles.length + documentFiles.length,
  };
}

async function deleteBusinessData(tx) {
  const results = [];

  for (const table of DELETE_ORDER) {
    if (table === "Quotation") {
      // Remove the revised quotation first. This releases both
      // restrictive references to the original quotation.
      const revised = await tx.$executeRaw`
        DELETE FROM public."Quotation"
        WHERE id = 'cmy1cmmvk000a7wttb8u9yv2c'
      `;

      const remaining = await tx.$executeRaw`
        DELETE FROM public."Quotation"
      `;

      results.push({
        table: "Quotation",
        revisedQuotationDeleted: revised,
        remainingQuotationsDeleted: remaining,
        totalDeleted: revised + remaining,
      });

      continue;
    }

    const deleted = await tx.$executeRawUnsafe(
      `DELETE FROM public.${quoteIdentifier(table)}`
    );

    results.push({
      table,
      deleted,
    });
  }

  // Delete the test user only after all business records.
  const deletedUsers = await tx.$executeRaw`
    DELETE FROM public."User"
    WHERE id = ${TEST_USER.id}
      AND email = ${TEST_USER.email}
      AND role = 'SALES_EXECUTIVE'
  `;

  if (deletedUsers !== 1) {
    throw new Error(
      `STOP: Expected to delete exactly one test user; deleted ${deletedUsers}.`
    );
  }

  results.push({
    table: "User",
    deleted: deletedUsers,
  });

  return results;
}

async function verifyFinalState(db) {
  const remaining = {};

  for (const table of Object.keys(EXPECTED_COUNTS)) {
    remaining[table] = await getCount(db, table);

    if (remaining[table] !== 0) {
      throw new Error(
        `Verification failed: ${table} still contains ${remaining[table]} records.`
      );
    }
  }

  const users = await db.$queryRaw`
    SELECT id, email, role, "isActive"
    FROM public."User"
  `;

  if (
    users.length !== 1 ||
    users[0].id !== SUPER_ADMIN.id ||
    users[0].email !== SUPER_ADMIN.email ||
    users[0].role !== SUPER_ADMIN.role ||
    !users[0].isActive
  ) {
    throw new Error(
      "Final verification failed: Super Admin state is incorrect."
    );
  }

  const calendarCount = await getCount(db, "SALCalendarSettings");
  const holidayCount = await getCount(db, "SALPublicHoliday");
  const migrationCount = await getCount(db, "_prisma_migrations");

  if (
    calendarCount !== 1 ||
    holidayCount !== 0 ||
    migrationCount !== 30
  ) {
    throw new Error(
      "Final verification failed: Preserved records changed."
    );
  }

  return {
    remainingBusinessRecords: remaining,
    users,
    calendarCount,
    holidayCount,
    migrationCount,
  };
}

async function main() {
  console.log("\nAM LOGISTICS - PHASE ONE CLEANUP");
  console.log(
    EXECUTE_MODE
      ? "MODE: EXECUTION REQUESTED"
      : "MODE: DRY RUN - READ ONLY"
  );

  const initial = await verifyInitialState(prisma);
  const storageReferences = await captureStorageReferences(prisma);

  console.log("\nEXPECTED DELETION:");
  console.log(
    "Business records:",
    Object.values(EXPECTED_COUNTS).reduce(
      (sum, count) => sum + count,
      0
    )
  );
  console.log("Test user: 1");
  console.log("Total database records: 283");
  console.log("Storage objects to handle later:", storageReferences.totalFiles);

  console.log("\nPRESERVED:");
  console.log("Super Admin:", SUPER_ADMIN.email);
  console.log("SAL Calendar Settings: 1");
  console.log("SAL Public Holidays: 0");
  console.log("Prisma migrations: 30");
  console.log("All database sequences.");
  console.log("Database schema.");

  if (!EXECUTE_MODE) {
    console.log("\nDRY RUN COMPLETED.");
    console.log("No database records were modified.");
    console.log("To request execution, a separate confirmation is required.");
    return;
  }

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  try {
    console.log("\nWARNING: THIS WILL PERMANENTLY DELETE TEST DATA.");
    const answer = await rl.question(
      'Type exactly "DELETE PHASE ONE TEST DATA" to continue: '
    );

    if (answer !== "DELETE PHASE ONE TEST DATA") {
      console.log("\nConfirmation did not match. No deletion performed.");
      return;
    }
  } finally {
    rl.close();
  }

  console.log("\nStarting database transaction...");

  const deletionResults = await prisma.$transaction(
    async (tx) => {
      // Re-check counts inside the transaction immediately before deletion.
      await verifyInitialState(tx);

      const deleted = await deleteBusinessData(tx);
      const finalState = await verifyFinalState(tx);

      return {
        deleted,
        finalState,
      };
    },
    {
      maxWait: 10000,
      timeout: 60000,
    }
  );

  console.log("\nDATABASE CLEANUP COMMITTED.");

  const report = {
    generatedAt: new Date().toISOString(),
    mode: "EXECUTED",
    initial,
    deletionResults: deletionResults.deleted,
    finalState: deletionResults.finalState,
    storageReferences,
    storageDeletionExecuted: false,
    sequencesChanged: false,
    schemaChanged: false,
  };

  const outputPath = path.join(
    process.cwd(),
    "backups",
    "phase-one-cleanup-execution-report.json"
  );

  fs.mkdirSync(path.dirname(outputPath), {
    recursive: true,
  });

  fs.writeFileSync(
    outputPath,
    JSON.stringify(report, null, 2),
    "utf8"
  );

  console.log("\nEXECUTION REPORT SAVED:");
  console.log(outputPath);

  console.log("\nSTORAGE FILES HAVE NOT BEEN DELETED.");
  console.log("They will be handled in a separate verified step.");
}

main()
  .catch((error) => {
    console.error("\nCLEANUP STOPPED:");
    console.error(error);
    console.error(
      "\nIf the transaction failed, PostgreSQL should have rolled back its database changes."
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
