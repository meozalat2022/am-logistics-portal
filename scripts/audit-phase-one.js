
import dotenv from "dotenv";

// Load local environment variables without displaying them.
dotenv.config({ path: ".env.local" });
dotenv.config();

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not configured.");
  }

  // Import only after loading environment variables.
const { PrismaPg } = await import("@prisma/adapter-pg");
const { PrismaClient } = await import("../src/generated/prisma/client.ts");
const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});

const prisma = new PrismaClient({ adapter });
  try {
    console.log("\n======================================");
    console.log("AM LOGISTICS - PHASE ONE DATABASE AUDIT");
    console.log("READ ONLY - NO DATA WILL BE MODIFIED");
    console.log("======================================\n");

    // 1. Database connection check
    await prisma.$queryRaw`SELECT 1`;

    console.log("Database connection: SUCCESS\n");

    // 2. List and count all public tables
    const tables = await prisma.$queryRaw`
      SELECT tablename
      FROM pg_tables
      WHERE schemaname = 'public'
      ORDER BY tablename
    `;

    console.log("DATABASE TABLE COUNTS");
    console.log("--------------------------------------");

    let totalRecords = 0;

    for (const table of tables) {
      const tableName = table.tablename;

      // Escape identifiers obtained from PostgreSQL metadata.
      const safeTableName = tableName.replace(/"/g, '""');

      const result = await prisma.$queryRawUnsafe(
        `SELECT COUNT(*)::text AS count FROM "public"."${safeTableName}"`
      );

      const count = Number(result[0].count);
      totalRecords += count;

      console.log(`${tableName}: ${count}`);
    }

    console.log("--------------------------------------");
    console.log(`TOTAL RECORDS: ${totalRecords}`);

    // 3. List users without exposing password hashes.
    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
      orderBy: {
        createdAt: "asc",
      },
    });

    console.log("\nUSER ACCOUNTS");
    console.log("--------------------------------------");

    for (const user of users) {
      console.log({
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
        createdAt: user.createdAt.toISOString(),
      });
    }

    console.log("--------------------------------------");
    console.log(`TOTAL USERS: ${users.length}`);

// 4. Verify database references to uploaded storage files.

console.log("\nRFQ ATTACHMENT STORAGE REFERENCES");
console.log("--------------------------------------");

const rfqAttachments = await prisma.rFQAttachment.findMany({
  select: {
    id: true,
    rfqId: true,
    originalFilename: true,
    storagePath: true,
  },
});

for (const file of rfqAttachments) {
  console.log({
    id: file.id,
    rfqId: file.rfqId,
    filename: file.originalFilename,
    storagePath: file.storagePath,
  });
}

console.log(`Total RFQ attachment records: ${rfqAttachments.length}`);

console.log("\nCENTRAL DOCUMENT STORAGE REFERENCES");
console.log("--------------------------------------");

const documents = await prisma.document.findMany({
  select: {
    id: true,
    title: true,
    storagePath: true,
    category: true,
  },
});

for (const file of documents) {
  console.log({
    id: file.id,
    title: file.title,
    category: file.category,
    storagePath: file.storagePath,
  });
}

console.log(`Total central document records: ${documents.length}`);

    console.log("\nAUDIT COMPLETED.");
    console.log("No database records were changed.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error("\nAUDIT FAILED:");
  console.error(error.message);
  process.exitCode = 1;
});
