
import nextEnv from "@next/env";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./src/generated/prisma/client.ts";

const { loadEnvConfig } = nextEnv;
loadEnvConfig(process.cwd());

const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DATABASE_URL,
  }),
});

const SALES_ID = "cmxa9gw8f0000wkttlnn5a1px";
const COMPANY_ID = "cmwzhf2y50000hgtti0an4hov";
const CONTACT_ID = "cmwzhf30t0001hgtt39ndnlu7";

const cases = [
  {
    number: "001",
    issued: "2026-11-01T10:00:00.000Z",
    acceptance: null,
  },
  {
    number: "002",
    issued: "2026-11-03T10:00:00.000Z",
    acceptance: "2026-11-20T10:00:00.000Z",
  },
  {
    number: "003",
    issued: "2026-11-05T10:00:00.000Z",
    acceptance: "2026-12-10T10:00:00.000Z",
  },
  {
    number: "004",
    issued: "2026-11-07T10:00:00.000Z",
    acceptance: "2026-11-25T10:00:00.000Z",
    revisionIssued: "2026-11-12T10:00:00.000Z",
  },
  {
    number: "005",
    issued: "2026-12-20T10:00:00.000Z",
    acceptance: null,
  },
];

async function main() {
  // Verify the selected existing records.
  const [sales, company, contact] = await Promise.all([
    prisma.user.findUnique({ where: { id: SALES_ID } }),
    prisma.company.findUnique({ where: { id: COMPANY_ID } }),
    prisma.companyContact.findUnique({ where: { id: CONTACT_ID } }),
  ]);

  if (
    !sales ||
    sales.role !== "SALES_EXECUTIVE" ||
    !sales.isActive ||
    !company ||
    !contact ||
    contact.companyId !== COMPANY_ID ||
    !contact.isActive
  ) {
    throw new Error("Test records failed validation. Nothing was created.");
  }

  // Prevent duplicate test runs.
  const existing = await prisma.rFQ.findMany({
    where: {
      reference: {
        in: cases.map(c => `TEST-RFQ-CONV-${c.number}`),
      },
    },
    select: { reference: true },
  });

  if (existing.length > 0) {
    throw new Error(
      `Test RFQs already exist: ${existing.map(x => x.reference).join(", ")}`
    );
  }

  await prisma.$transaction(async tx => {
    for (const test of cases) {
      const rfq = await tx.rFQ.create({
        data: {
          reference: `TEST-RFQ-CONV-${test.number}`,
          companyId: COMPANY_ID,
          contactId: CONTACT_ID,
          createdById: SALES_ID,
          status: "QUOTED",
          subject: `TEST-RFQ-CONV-${test.number}`,
          customerReference: `TEST-RFQ-CONV-${test.number}`,
        },
      });

      const root = await tx.quotation.create({
        data: {
          reference: `TEST-QT-CONV-${test.number}-01`,
          companyId: COMPANY_ID,
          contactId: CONTACT_ID,
          createdById: SALES_ID,
          rfqId: rfq.id,
          status: test.number === "004" ? "SUPERSEDED" :
            test.acceptance ? "ACCEPTED" : "ISSUED",
          revisionNumber: 1,
          issuedAt: new Date(test.issued),
          customerNameSnapshot: company.companyName,
          contactNameSnapshot: contact.fullName,
        },
      });

      let acceptedQuotation = test.acceptance ? root : null;

      if (test.revisionIssued) {
        const revision = await tx.quotation.create({
          data: {
            reference: `TEST-QT-CONV-004-02`,
            companyId: COMPANY_ID,
            contactId: CONTACT_ID,
            createdById: SALES_ID,
            rfqId: rfq.id,
            status: "ACCEPTED",
            revisionRootId: root.id,
            previousQuotationId: root.id,
            revisionNumber: 2,
            issuedAt: new Date(test.revisionIssued),
            customerNameSnapshot: company.companyName,
            contactNameSnapshot: contact.fullName,
          },
        });

        acceptedQuotation = revision;
      }

      if (test.acceptance && acceptedQuotation) {
        await tx.quotationAcceptance.create({
          data: {
            quotationId: acceptedQuotation.id,
            acceptedByName: contact.fullName,
            acceptedByEmail: contact.email,
            acceptanceDate: new Date(test.acceptance),
            acceptanceMethod: "EMAIL",
            acceptanceReference: `TEST-ACCEPTANCE-${test.number}`,
            acceptanceNotes: `Controlled RFQ conversion test ${test.number}`,
            recordedById: SALES_ID,
          },
        });
      }
    }
  });

  console.log("Controlled RFQ test records created successfully.");
  console.log("Created 5 RFQs and 6 quotations.");
  console.log("Company:", company.companyName);
  console.log("Sales Executive:", sales.name);
}

main()
  .catch(error => {
    console.error("TEST SETUP FAILED:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
