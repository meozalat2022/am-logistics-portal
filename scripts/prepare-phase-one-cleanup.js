
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.ts";

const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DATABASE_URL,
  }),
});

// Fixed allowlist from the reviewed Phase One audit.
// Never add User, SALCalendarSettings, SALPublicHoliday,
// _prisma_migrations, or database sequences to this list.
const DELETE_TABLES = [
  "AgentEvaluation",
  "AgentInteraction",
  "CRMActivity",
  "CargoPackage",
  "CollectionAllocation",
  "CollectionTransaction",
  "CompanyKPIAssessment",
  "CompanyKPIResult",
  "Customer",
  "CustomerContact",
  "CustomerSalesAssignment",
  "Document",
  "DocumentCompanyLink",
  "DocumentOperationLink",
  "DocumentQuotationLink",
  "DocumentRFQLink",
  "KPIAssessment",
  "KPIAssessmentPeriod",
  "KPIEvidence",
  "KPIResult",
  "MonthlyExchangeRate",
  "Operation",
  "OperationFinancial",
  "OperationService",
  "OperationStatusHistory",
  "PaymentInstallment",
  "Quotation",
  "QuotationAcceptance",
  "QuotationApproval",
  "QuotationItem",
  "QuotationItemRFQService",
  "QuotationRejection",
  "QuotationSnapshot",
  "RFQ",
  "RFQAttachment",
  "RFQChangeLog",
  "RFQInformationRequest",
  "RFQReadReceipt",
  "RFQRevision",
  "RFQShipment",
  "RFQShipmentService",
  "RFQStatusHistory",
  "SALCase",
  "SALEvent",
  "ServiceStatusHistory",
];

const PRESERVED = {
  superAdminId: "cmwxy5jkb00002cttj0485z3p",
  superAdminEmail: "info@amlogistics-eg.com",
  testUserId: "cmxa9gw8f0000wkttlnn5a1px",
  testUserEmail: "sales.test@amlogistics-eg.com",
};

function quoteIdentifier(value) {
  return `"${String(value).replaceAll('"', '""')}"`;
}

function sortDeletionOrder(tables, foreignKeys) {
  const tableSet = new Set(tables);
  const indegree = new Map(tables.map((table) => [table, 0]));
  const children = new Map(tables.map((table) => [table, []]));

  const internalEdges = foreignKeys.filter(
    (fk) =>
      tableSet.has(fk.child_table) &&
      tableSet.has(fk.parent_table)
  );

  for (const fk of internalEdges) {
    if (fk.child_table === fk.parent_table) continue;

    children.get(fk.child_table).push(fk.parent_table);
    indegree.set(
      fk.parent_table,
      indegree.get(fk.parent_table) + 1
    );
  }

  const queue = tables.filter((table) => indegree.get(table) === 0);
  const order = [];

  while (queue.length > 0) {
    const current = queue.shift();
    order.push(current);

    for (const parent of children.get(current)) {
      indegree.set(parent, indegree.get(parent) - 1);

      if (indegree.get(parent) === 0) {
        queue.push(parent);
      }
    }
  }

  const unresolved = tables.filter(
    (table) => !order.includes(table)
  );

  const selfReferences = internalEdges.filter(
    (fk) => fk.child_table === fk.parent_table
  );

  return {
    order,
    unresolved,
    selfReferences,
    internalEdges,
  };
}

async function main() {
  console.log("\nAM LOGISTICS - PHASE ONE CLEANUP PLANNER");
  console.log("MODE: READ ONLY - NO DELETION\n");

  const auditPath = path.join(
    process.cwd(),
    "backups",
    "phase-one-cleanup-dry-run.json"
  );

  if (!fs.existsSync(auditPath)) {
    throw new Error(
      "Original DRY RUN report not found: " + auditPath
    );
  }

  const previousAudit = JSON.parse(
    fs.readFileSync(auditPath, "utf8")
  );

  if (previousAudit.mode !== "DRY_RUN_READ_ONLY") {
    throw new Error("Unexpected original audit report mode.");
  }

  // Confirm the two expected users still exist.
  const users = await prisma.$queryRaw`
    SELECT id, name, email, role, "isActive"
    FROM public."User"
    WHERE id IN (${PRESERVED.superAdminId}, ${PRESERVED.testUserId})
    ORDER BY email
  `;

  const superAdmin = users.find(
    (user) => user.id === PRESERVED.superAdminId
  );

  const testUser = users.find(
    (user) => user.id === PRESERVED.testUserId
  );

  if (
    !superAdmin ||
    superAdmin.email !== PRESERVED.superAdminEmail ||
    superAdmin.role !== "SUPER_ADMIN"
  ) {
    throw new Error(
      "STOP: Expected Super Admin was not verified."
    );
  }

  if (
    !testUser ||
    testUser.email !== PRESERVED.testUserEmail ||
    testUser.role !== "SALES_EXECUTIVE"
  ) {
    throw new Error(
      "STOP: Expected Sales Test User was not verified."
    );
  }

  // Verify all allowlisted tables still exist.
  const existingTables = await prisma.$queryRaw`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_type = 'BASE TABLE'
  `;

  const existingNames = new Set(
    existingTables.map((row) => row.table_name)
  );

  const missingTables = DELETE_TABLES.filter(
    (table) => !existingNames.has(table)
  );

  if (missingTables.length > 0) {
    throw new Error(
      "STOP: Allowlisted tables missing: " +
        missingTables.join(", ")
    );
  }

  // Read current counts. No data is modified.
  const counts = [];

  for (const table of DELETE_TABLES) {
    const sql = `SELECT COUNT(*)::int AS count FROM public.${quoteIdentifier(table)}`;
    const result = await prisma.$queryRawUnsafe(sql);

    counts.push({
      table,
      count: result[0].count,
    });
  }

  // Read actual live foreign-key metadata.
  const foreignKeys = await prisma.$queryRaw`
    SELECT
      child.relname AS child_table,
      parent.relname AS parent_table,
      con.conname AS constraint_name,
      con.condeferrable AS is_deferrable,
      con.condeferred AS initially_deferred,
con.confdeltype::text AS delete_action,
      child_ns.nspname AS child_schema,
      parent_ns.nspname AS parent_schema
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
    ORDER BY child.relname, parent.relname, con.conname
  `;

  const deletion = sortDeletionOrder(
    DELETE_TABLES,
    foreignKeys
  );

  // Check all foreign-key references to the test user.
  // This identifies references that may prevent deleting that account.
  const userReferences = foreignKeys.filter(
    (fk) => fk.parent_table === "User"
  );

  const testUserReferences = [];

  for (const fk of userReferences) {
    const sql = `
      SELECT COUNT(*)::int AS count
      FROM public.${quoteIdentifier(fk.child_table)}
      WHERE ${quoteIdentifier(fk.constraint_name
        .replace(/_fkey$/, "")
        .replace(`${fk.child_table}_`, "")
      )} IS NULL
    `;

    // The exact referencing column is retrieved separately below.
    // Do not use guessed column names for a deletion decision.
  }

  const detailedUserFKs = await prisma.$queryRaw`
    SELECT
      child.relname AS child_table,
      child_column.attname AS child_column,
      con.conname AS constraint_name
    FROM pg_constraint con
    JOIN pg_class child
      ON child.oid = con.conrelid
    JOIN pg_namespace ns
      ON ns.oid = child.relnamespace
    JOIN pg_class parent
      ON parent.oid = con.confrelid
    JOIN pg_attribute child_column
      ON child_column.attrelid = child.oid
     AND child_column.attnum = con.conkey[1]
    WHERE con.contype = 'f'
      AND ns.nspname = 'public'
      AND parent.relname = 'User'
  `;

  for (const fk of detailedUserFKs) {
    const sql = `
      SELECT COUNT(*)::int AS count
      FROM public.${quoteIdentifier(fk.child_table)}
      WHERE ${quoteIdentifier(fk.child_column)} = $1
    `;

    const result = await prisma.$queryRawUnsafe(
      sql,
      PRESERVED.testUserId
    );

    if (result[0].count > 0) {
      testUserReferences.push({
        table: fk.child_table,
        column: fk.child_column,
        count: result[0].count,
        includedInDeletion: DELETE_TABLES.includes(
          fk.child_table
        ),
      });
    }
  }

  // Identify foreign keys from tables outside the allowlist
  // that point into tables we intend to delete.
  const externalReferences = foreignKeys.filter(
    (fk) =>
      DELETE_TABLES.includes(fk.parent_table) &&
      !DELETE_TABLES.includes(fk.child_table)
  );

  const preservedTableCounts = await prisma.$queryRaw`
    SELECT
      (SELECT COUNT(*)::int FROM public."SALCalendarSettings")
        AS calendar_settings,
      (SELECT COUNT(*)::int FROM public."SALPublicHoliday")
        AS public_holidays,
      (SELECT COUNT(*)::int FROM public."_prisma_migrations")
        AS migrations,
      (SELECT COUNT(*)::int FROM public."User")
        AS users
  `;

  const totalCandidateRecords = counts.reduce(
    (sum, row) => sum + row.count,
    0
  );

  const report = {
    generatedAt: new Date().toISOString(),
    mode: "READ_ONLY_CLEANUP_PLAN",
    deletionExecuted: false,
    storageDeletionExecuted: false,
    preserved: PRESERVED,
    totalCandidateRecords,
    tableCounts: counts,
    deletionOrder: deletion.order,
    unresolvedTables: deletion.unresolved,
    selfReferences: deletion.selfReferences,
    foreignKeyCount: foreignKeys.length,
    testUserReferences,
    externalReferences,
    preservedTableCounts: preservedTableCounts[0],
    safetyChecks: {
      superAdminVerified: true,
      testUserVerified: true,
      allAllowlistedTablesExist: missingTables.length === 0,
      unresolvedDependencyCycles:
        deletion.unresolved.length > 0,
      selfReferencesFound:
        deletion.selfReferences.length > 0,
      testUserHasReferences:
        testUserReferences.length > 0,
      externalReferencesFound:
        externalReferences.length > 0,
      deletionExecuted: false,
      storageDeletionExecuted: false,
      sequencesChanged: false,
      schemaChanged: false,
    },
  };

  const outputPath = path.join(
    process.cwd(),
    "backups",
    "phase-one-cleanup-plan.json"
  );

  fs.mkdirSync(path.dirname(outputPath), {
    recursive: true,
  });

  fs.writeFileSync(
    outputPath,
    JSON.stringify(report, null, 2),
    "utf8"
  );

  console.log("VERIFIED USERS:");
  console.log(
    `Preserve: ${superAdmin.email} (${superAdmin.role})`
  );
  console.log(
    `Candidate for removal: ${testUser.email} (${testUser.role})`
  );

  console.log("\nCANDIDATE RECORD COUNTS:");
  for (const row of counts) {
    console.log(`${row.table}: ${row.count}`);
  }

  console.log(
    `\nTOTAL CANDIDATE RECORDS: ${totalCandidateRecords}`
  );

  console.log("\nPROPOSED DELETION ORDER:");
  deletion.order.forEach((table, index) => {
    console.log(`${index + 1}. ${table}`);
  });

  console.log("\nDEPENDENCY WARNINGS:");
  console.log(
    "Unresolved tables:",
    deletion.unresolved.length
  );
  console.log(
    "Self-referencing constraints:",
    deletion.selfReferences.length
  );
  console.log(
    "Test-user references:",
    testUserReferences.length
  );
  console.log(
    "External references into deletion scope:",
    externalReferences.length
  );

  console.log("\nPRESERVED TABLE COUNTS:");
  console.log(preservedTableCounts[0]);

  console.log("\nREPORT SAVED:");
  console.log(outputPath);

  console.log(
    "\nNo database or storage records were modified."
  );
}

main()
  .catch((error) => {
    console.error("\nCLEANUP PLANNER STOPPED:");
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
