
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const allowedRoles = [
  "SUPER_ADMIN",
  "OPERATIONS_SPECIALIST",
  "FINANCE",
];

function decimalToCents(value) {
  const normalized = String(value);
  const [whole, fraction = ""] = normalized.split(".");
  return (
    BigInt(whole) * 100n +
    BigInt(fraction.padEnd(2, "0").slice(0, 2))
  );
}

function centsToDecimal(cents) {
  const whole = cents / 100n;
  const fraction = String(cents % 100n).padStart(2, "0");
  return `${whole}.${fraction}`;
}

function calculateInstallment(installment, now) {
  const amountCents = decimalToCents(installment.amount);

  const allocatedCents = installment.allocations.reduce(
    (total, allocation) =>
      total + decimalToCents(allocation.amount),
    0n
  );

  const outstandingCents = amountCents - allocatedCents;

  const isOverdue =
    outstandingCents > 0n &&
    new Date(installment.dueDate).getTime() < now.getTime();

  let paymentStatus;

  if (outstandingCents === 0n) {
    paymentStatus = "PAID";
  } else if (isOverdue) {
    paymentStatus =
      allocatedCents > 0n ? "PARTIALLY_PAID" : "OVERDUE";
  } else if (allocatedCents > 0n) {
    paymentStatus = "PARTIALLY_PAID";
  } else {
    paymentStatus = "UPCOMING";
  }

  return {
    ...installment,
    allocatedAmount: centsToDecimal(allocatedCents),
    outstandingAmount: centsToDecimal(outstandingCents),
    overdueAmount: centsToDecimal(
      isOverdue ? outstandingCents : 0n
    ),
    paymentStatus,
  };
}

export async function GET(request, { params }) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json(
        { error: "Unauthorized." },
        { status: 401 }
      );
    }

    if (!allowedRoles.includes(session.user.role)) {
      return NextResponse.json(
        { error: "You do not have permission to view financial records." },
        { status: 403 }
      );
    }

    const { operationId } = await params;

    if (
      typeof operationId !== "string" ||
      !operationId.trim()
    ) {
      return NextResponse.json(
        { error: "A valid operation ID is required." },
        { status: 400 }
      );
    }

    const operation = await prisma.operation.findUnique({
      where: { id: operationId },
      select: {
        id: true,
        reference: true,
        title: true,
        company: {
          select: {
            id: true,
            companyCode: true,
            companyName: true,
          },
        },
      },
    });

    if (!operation) {
      return NextResponse.json(
        { error: "Operation not found." },
        { status: 404 }
      );
    }

    const financialRecord = await prisma.operationFinancial.findUnique({
      where: {
        operationId,
      },
      include: {
        createdBy: {
          select: {
            id: true,
            name: true,
          },
        },
        updatedBy: {
          select: {
            id: true,
            name: true,
          },
        },
        installments: {
          orderBy: [
            { dueDate: "asc" },
            { createdAt: "asc" },
          ],
          include: {
            allocations: {
              where: {
                collection: {
                  status: "POSTED",
                },
              },
              include: {
                collection: {
                  select: {
                    id: true,
                    amount: true,
                    collectedAt: true,
                    paymentMethod: true,
                    reference: true,
                    status: true,
                  },
                },
              },
            },
          },
        },
        collections: {
          orderBy: [
            { collectedAt: "desc" },
            { createdAt: "desc" },
          ],
          include: {
            createdBy: {
              select: {
                id: true,
                name: true,
              },
            },
            voidedBy: {
              select: {
                id: true,
                name: true,
              },
            },
            allocations: {
              include: {
                installment: {
                  select: {
                    id: true,
                    description: true,
                    amount: true,
                    dueDate: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!financialRecord) {
      return NextResponse.json(
        { error: "No financial record exists for this operation." },
        { status: 404 }
      );
    }

    const now = new Date();

    // Calculate total posted collections.
    const postedCollections = financialRecord.collections.filter(
      (collection) => collection.status === "POSTED"
    );

    const totalDueCents = decimalToCents(
      financialRecord.totalAmountDue
    );

    const totalCollectedCents = postedCollections.reduce(
      (total, collection) =>
        total + decimalToCents(collection.amount),
      0n
    );

    const remainingBalanceCents =
      totalDueCents - totalCollectedCents;

    const collectionPercentage =
      totalDueCents > 0n
        ? Number(
            (
              (Number(totalCollectedCents) /
                Number(totalDueCents)) *
              100
            ).toFixed(2)
          )
        : 0;

    // Calculate installment balances using posted allocations only.
    const calculatedInstallments =
      financialRecord.installments.map((installment) =>
        calculateInstallment(installment, now)
      );

    const overdueBalanceCents = calculatedInstallments.reduce(
      (total, installment) =>
        total + decimalToCents(installment.overdueAmount),
      0n
    );

    // Calculate allocated and unallocated amounts per collection.
    const calculatedCollections =
      financialRecord.collections.map((collection) => {
        const allocatedCents =
          collection.status === "POSTED"
            ? collection.allocations.reduce(
                (total, allocation) =>
                  total + decimalToCents(allocation.amount),
                0n
              )
            : 0n;

        const collectionAmountCents =
          decimalToCents(collection.amount);

        const unallocatedCents =
          collection.status === "POSTED"
            ? collectionAmountCents - allocatedCents
            : 0n;

        return {
          ...collection,
          allocatedAmount: centsToDecimal(allocatedCents),
          unallocatedAmount: centsToDecimal(unallocatedCents),
        };
      });

    const totalAllocatedCents = calculatedCollections.reduce(
      (total, collection) =>
        total + decimalToCents(collection.allocatedAmount),
      0n
    );

    const unallocatedCollectionsCents =
      totalCollectedCents - totalAllocatedCents;

    const responseFinancialRecord = {
      ...financialRecord,

      installments: calculatedInstallments,
      collections: calculatedCollections,

      financialSummary: {
        totalAmountDue: centsToDecimal(totalDueCents),
        totalCollected: centsToDecimal(totalCollectedCents),
        remainingBalance: centsToDecimal(remainingBalanceCents),
        collectionPercentage,
        totalAllocated: centsToDecimal(totalAllocatedCents),
        unallocatedCollections: centsToDecimal(
          unallocatedCollectionsCents
        ),
        overdueBalance: centsToDecimal(overdueBalanceCents),
      },
    };

    return NextResponse.json({
      operation,
      financialRecord: responseFinancialRecord,
    });
  } catch (error) {
    console.error("GET operation financial error:", error);

    return NextResponse.json(
      { error: "Failed to retrieve operation financial record." },
      { status: 500 }
    );
  }
}
