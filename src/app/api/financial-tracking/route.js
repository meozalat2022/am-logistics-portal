import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { Prisma } from "@/generated/prisma/client";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const allowedRoles = [
  "SUPER_ADMIN",
  "OPERATIONS_SPECIALIST",
  "FINANCE",
];

const validOperationStatuses = [
  "OPEN",
  "IN_PROGRESS",
  "COMPLETED",
  "ON_HOLD",
  "CANCELLED",
];

const validCollectionStatuses = [
  "NOT_SET_UP",
  "UNPAID",
  "PARTIALLY_PAID",
  "FULLY_PAID",
  "OVERDUE",
];

const validSortFields = [
  "reference",
  "createdAt",
  "totalAmountDue",
  "totalCollected",
  "remainingBalance",
  "collectionPercentage",
  "overdueBalance",
];

const MAX_PAGE_SIZE = 100;

// Convert a Prisma Decimal or numeric value to integer cents.
function toCents(value) {
  const amount = new Prisma.Decimal(value ?? 0);
  return BigInt(amount.mul(100).toDecimalPlaces(0).toFixed(0));
}

// Convert integer cents to a JSON-safe decimal string.
function fromCents(cents) {
  const negative = cents < 0n;
  const absolute = negative ? -cents : cents;

  const whole = absolute / 100n;
  const fraction = (absolute % 100n).toString().padStart(2, "0");

  return `${negative ? "-" : ""}${whole}.${fraction}`;
}

function sumAmounts(items, getAmount) {
  return items.reduce(
    (total, item) => total + toCents(getAmount(item)),
    0n
  );
}

function calculateFinancialSummary(financialRecord, today) {
  if (!financialRecord) {
    return {
      totalAmountDue: null,
      totalCollected: "0.00",
      remainingBalance: null,
      collectionPercentage: 0,
      overdueBalance: "0.00",
      totalAllocated: "0.00",
      unallocatedCollections: "0.00",
      collectionStatus: "NOT_SET_UP",
    };
  }

  const totalAmountDue = toCents(financialRecord.totalAmountDue);

  const postedCollections = financialRecord.collections.filter(
    (collection) => collection.status === "POSTED"
  );

  const totalCollected = sumAmounts(
    postedCollections,
    (collection) => collection.amount
  );

  let totalAllocated = 0n;
  let overdueBalance = 0n;

  for (const installment of financialRecord.installments) {
    const allocated = sumAmounts(
      installment.allocations,
      (allocation) => allocation.amount
    );

    const installmentAmount = toCents(installment.amount);
    const outstanding = installmentAmount - allocated;

    totalAllocated += allocated;

    if (installment.dueDate < today && outstanding > 0n) {
      overdueBalance += outstanding;
    }
  }

  const remainingBalance = totalAmountDue - totalCollected;
  const unallocatedCollections = totalCollected - totalAllocated;

  const collectionPercentage =
    totalAmountDue > 0n
      ? Number(
          ((totalCollected * 10000n) / totalAmountDue)
        ) / 100
      : 0;

  let collectionStatus = "PARTIALLY_PAID";

  if (overdueBalance > 0n) {
    collectionStatus = "OVERDUE";
  } else if (totalCollected === 0n) {
    collectionStatus = "UNPAID";
  } else if (remainingBalance === 0n) {
    collectionStatus = "FULLY_PAID";
  }

  return {
    totalAmountDue: fromCents(totalAmountDue),
    totalCollected: fromCents(totalCollected),
    remainingBalance: fromCents(remainingBalance),
    collectionPercentage,
    overdueBalance: fromCents(overdueBalance),
    totalAllocated: fromCents(totalAllocated),
    unallocatedCollections: fromCents(unallocatedCollections),
    collectionStatus,
  };
}

function compareValues(a, b, direction) {
  let result = 0;

  if (a == null && b == null) {
    result = 0;
  } else if (a == null) {
    result = 1;
  } else if (b == null) {
    result = -1;
  } else if (typeof a === "number" && typeof b === "number") {
    result = a - b;
  } else if (a instanceof Date && b instanceof Date) {
    result = a.getTime() - b.getTime();
  } else {
    result = String(a).localeCompare(String(b), undefined, {
      numeric: true,
      sensitivity: "base",
    });
  }

  return direction === "desc" ? -result : result;
}


export async function GET(request) {
  // Authentication must remain outside try/catch.
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    return NextResponse.json(
      { message: "Unauthorized." },
      { status: 401 }
    );
  }

  if (!allowedRoles.includes(session.user.role)) {
    return NextResponse.json(
      {
        message:
          "You do not have permission to access Financial Tracking.",
      },
      { status: 403 }
    );
  }

  try {
    const { searchParams } = new URL(request.url);

    const search = (searchParams.get("search") || "").trim();
    const operationStatus = searchParams.get("operationStatus");
    const collectionStatus = searchParams.get("collectionStatus");

    const pageValue = Number.parseInt(
      searchParams.get("page") || "1",
      10
    );

    const pageSizeValue = Number.parseInt(
      searchParams.get("pageSize") || "25",
      10
    );

    const page = Number.isInteger(pageValue)
      ? Math.max(1, pageValue)
      : 1;

    const pageSize = Number.isInteger(pageSizeValue)
      ? Math.min(MAX_PAGE_SIZE, Math.max(1, pageSizeValue))
      : 25;

    const requestedSort = searchParams.get("sortBy") || "createdAt";

    const sortBy = validSortFields.includes(requestedSort)
      ? requestedSort
      : "createdAt";

    const sortOrder =
      searchParams.get("sortOrder") === "asc" ? "asc" : "desc";

    if (
      operationStatus &&
      !validOperationStatuses.includes(operationStatus)
    ) {
      return NextResponse.json(
        { message: "Invalid operation status filter." },
        { status: 400 }
      );
    }

    if (
      collectionStatus &&
      !validCollectionStatuses.includes(collectionStatus)
    ) {
      return NextResponse.json(
        { message: "Invalid collection status filter." },
        { status: 400 }
      );
    }

    const where = {
      status: operationStatus || {
        not: "CANCELLED",
      },
    };

    if (search) {
      where.OR = [
        {
          reference: {
            contains: search,
            mode: "insensitive",
          },
        },
        {
          title: {
            contains: search,
            mode: "insensitive",
          },
        },
        {
          company: {
            companyName: {
              contains: search,
              mode: "insensitive",
            },
          },
        },
        {
          company: {
            companyCode: {
              contains: search,
              mode: "insensitive",
            },
          },
        },
      ];
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const operations = await prisma.operation.findMany({
      where,
      select: {
        id: true,
        reference: true,
        title: true,
        status: true,
        createdAt: true,

        company: {
          select: {
            id: true,
            companyCode: true,
            companyName: true,
          },
        },

        financialRecord: {
          select: {
            id: true,
            totalAmountDue: true,
            currency: true,
            notes: true,

            installments: {
              select: {
                id: true,
                description: true,
                amount: true,
                dueDate: true,

                allocations: {
                  where: {
                    collection: {
                      status: "POSTED",
                    },
                  },
                  select: {
                    amount: true,
                  },
                },
              },
            },

            collections: {
              where: {
                status: "POSTED",
              },
              select: {
                amount: true,
                status: true,
              },
            },
          },
        },
      },
    });

    let results = operations.map((operation) => {
      const financialSummary = calculateFinancialSummary(
        operation.financialRecord,
        today
      );

      return {
        id: operation.id,
        reference: operation.reference,
        title: operation.title,
        status: operation.status,
        createdAt: operation.createdAt,
        company: operation.company,

        financialRecord: operation.financialRecord
          ? {
              id: operation.financialRecord.id,
              currency: operation.financialRecord.currency,
              notes: operation.financialRecord.notes,
            }
          : null,

        ...financialSummary,
      };
    });

    if (collectionStatus) {
      results = results.filter(
        (operation) =>
          operation.collectionStatus === collectionStatus
      );
    }

    results.sort((a, b) => {
      const comparison = compareValues(
        a[sortBy],
        b[sortBy],
        sortOrder
      );

      return comparison !== 0
        ? comparison
        : a.reference.localeCompare(b.reference);
    });

    const total = results.length;
    const totalPages = Math.ceil(total / pageSize);
    const startIndex = (page - 1) * pageSize;

    const paginatedOperations = results.slice(
      startIndex,
      startIndex + pageSize
    );

    return NextResponse.json({
      operations: paginatedOperations,

      pagination: {
        page,
        pageSize,
        total,
        totalPages,
      },

      filters: {
        operationStatuses: validOperationStatuses,
        collectionStatuses: validCollectionStatuses,
      },
    });
  } catch (error) {
    console.error("GET /api/financial-tracking error:", error);

    return NextResponse.json(
      {
        message: "Failed to load Financial Tracking records.",
      },
      { status: 500 }
    );
  }
}

