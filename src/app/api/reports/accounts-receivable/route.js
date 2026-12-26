
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { Prisma } from "@/generated/prisma/client";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const ALLOWED_ROLES = [
    "SUPER_ADMIN",
    "OPERATIONS_SPECIALIST",
    "FINANCE",
];

const AGING_BUCKETS = [
    "NOT_YET_DUE",
    "DAYS_1_30",
    "DAYS_31_60",
    "DAYS_61_90",
    "OVER_90_DAYS",
];

function toCents(value) {
    return BigInt(
        new Prisma.Decimal(value ?? 0)
            .mul(100)
            .toDecimalPlaces(0)
            .toFixed(0)
    );
}

function fromCents(cents) {
    const negative = cents < 0n;
    const absolute = negative ? -cents : cents;

    return `${negative ? "-" : ""}${absolute / 100n}.${(
        absolute % 100n
    )
        .toString()
        .padStart(2, "0")}`;
}

function getUtcDayDifference(later, earlier) {
    const laterDay = Date.UTC(
        later.getUTCFullYear(),
        later.getUTCMonth(),
        later.getUTCDate()
    );

    const earlierDay = Date.UTC(
        earlier.getUTCFullYear(),
        earlier.getUTCMonth(),
        earlier.getUTCDate()
    );

    return Math.floor(
        (laterDay - earlierDay) / 86400000
    );
}

function getAgingBucket(dueDate, asOfDate) {
    const daysOverdue = getUtcDayDifference(
        asOfDate,
        dueDate
    );

    if (daysOverdue <= 0) return "NOT_YET_DUE";
    if (daysOverdue <= 30) return "DAYS_1_30";
    if (daysOverdue <= 60) return "DAYS_31_60";
    if (daysOverdue <= 90) return "DAYS_61_90";

    return "OVER_90_DAYS";
}

function getDateOnly(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) {
        return null;
    }

    const date = new Date(`${value}T00:00:00.000Z`);

    if (
        Number.isNaN(date.getTime()) ||
        date.toISOString().slice(0, 10) !== value
    ) {
        return null;
    }

    return date;
}

function addToMap(map, key, amount) {
    map.set(key, (map.get(key) || 0n) + amount);
}

export async function GET(request) {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
        return NextResponse.json(
            { message: "Unauthorized." },
            { status: 401 }
        );
    }

    if (!ALLOWED_ROLES.includes(session.user.role)) {
        return NextResponse.json(
            {
                message:
                    "You do not have permission to access Accounts Receivable.",
            },
            { status: 403 }
        );
    }

    try {
        const { searchParams } = new URL(request.url);

        const requestedDate = searchParams.get("asOf");

        const asOfDate = requestedDate
            ? getDateOnly(requestedDate)
            : (() => {
                  const now = new Date();

                  return new Date(
                      Date.UTC(
                          now.getUTCFullYear(),
                          now.getUTCMonth(),
                          now.getUTCDate()
                      )
                  );
              })();

        if (!asOfDate) {
            return NextResponse.json(
                {
                    message:
                        "Invalid asOf date. Use YYYY-MM-DD.",
                },
                { status: 400 }
            );
        }

        const cutoff = new Date(
            asOfDate.getTime() + 86400000 - 1
        );

        const financialRecords =
            await prisma.operationFinancial.findMany({
                where: {
                    operation: {
                        status: {
                            not: "CANCELLED",
                        },
                    },
                },
                select: {
                    id: true,
                    currency: true,

                    operation: {
                        select: {
                            id: true,
                            reference: true,
                            title: true,
                            status: true,

                            company: {
                                select: {
                                    id: true,
                                    companyCode: true,
                                    companyName: true,
                                },
                            },
                        },
                    },

                    installments: {
                        select: {
                            id: true,
                            description: true,
                            amount: true,
                            dueDate: true,

                            allocations: {
                                where: {
                                    createdAt: {
                                        lte: cutoff,
                                    },
                                    collection: {
                                        status: "POSTED",
                                        collectedAt: {
                                            lte: cutoff,
                                        },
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
                            collectedAt: {
                                lte: cutoff,
                            },
                        },
                        select: {
                            id: true,
                            amount: true,
                            collectedAt: true,

                            allocations: {
                                where: {
                                    createdAt: {
                                        lte: cutoff,
                                    },
                                },
                                select: {
                                    amount: true,
                                },
                            },
                        },
                    },
                },
            });

        const currencySummaries = new Map();
        const customerSummaries = new Map();

        const installmentDetails = [];
        const unallocatedCollections = [];

        for (const record of financialRecords) {
            const currency = record.currency || "USD";

            if (!currencySummaries.has(currency)) {
                currencySummaries.set(currency, {
                    currency,
                    outstanding: 0n,
                    notYetDue: 0n,
                    days1to30: 0n,
                    days31to60: 0n,
                    days61to90: 0n,
                    over90Days: 0n,
                    overdue: 0n,
                });
            }

            const currencySummary =
                currencySummaries.get(currency);

            const company = record.operation.company;
            const customerKey = `${company.id}:${currency}`;

            if (!customerSummaries.has(customerKey)) {
                customerSummaries.set(customerKey, {
                    companyId: company.id,
                    companyCode: company.companyCode,
                    companyName: company.companyName,
                    currency,
                    outstanding: 0n,
                    overdue: 0n,
                    notYetDue: 0n,
                    days1to30: 0n,
                    days31to60: 0n,
                    days61to90: 0n,
                    over90Days: 0n,
                    operations: new Map(),
                });
            }

            const customerSummary =
                customerSummaries.get(customerKey);

            for (const installment of record.installments) {
                const allocated = installment.allocations.reduce(
                    (total, allocation) =>
                        total + toCents(allocation.amount),
                    0n
                );

                const installmentAmount = toCents(
                    installment.amount
                );

                const outstanding =
                    installmentAmount - allocated;

                if (outstanding <= 0n) continue;

                const dueDate = new Date(installment.dueDate);

                const bucket = getAgingBucket(
                    dueDate,
                    asOfDate
                );

                const operation = record.operation;

                const detail = {
                    installmentId: installment.id,
                    description: installment.description,
                    dueDate: installment.dueDate,
                    installmentAmount: fromCents(
                        installmentAmount
                    ),
                    allocatedAmount: fromCents(allocated),
                    outstandingAmount: fromCents(outstanding),
                    agingBucket: bucket,
                    daysOverdue: Math.max(
                        0,
                        getUtcDayDifference(asOfDate, dueDate)
                    ),
                    currency,
                    operation: {
                        id: operation.id,
                        reference: operation.reference,
                        title: operation.title,
                        status: operation.status,
                    },
                    customer: company,
                };

                installmentDetails.push(detail);

                currencySummary.outstanding += outstanding;
                customerSummary.outstanding += outstanding;

                const operationKey = operation.id;

                if (
                    !customerSummary.operations.has(operationKey)
                ) {
                    customerSummary.operations.set(
                        operationKey,
                        {
                            id: operation.id,
                            reference: operation.reference,
                            status: operation.status,
                            outstanding: 0n,
                            overdue: 0n,
                        }
                    );
                }

                const operationSummary =
                    customerSummary.operations.get(operationKey);

                operationSummary.outstanding += outstanding;

                switch (bucket) {
                    case "NOT_YET_DUE":
                        currencySummary.notYetDue += outstanding;
                        customerSummary.notYetDue += outstanding;
                        break;

                    case "DAYS_1_30":
                        currencySummary.days1to30 += outstanding;
                        currencySummary.overdue += outstanding;
                        customerSummary.days1to30 += outstanding;
                        customerSummary.overdue += outstanding;
                        operationSummary.overdue += outstanding;
                        break;

                    case "DAYS_31_60":
                        currencySummary.days31to60 += outstanding;
                        currencySummary.overdue += outstanding;
                        customerSummary.days31to60 += outstanding;
                        customerSummary.overdue += outstanding;
                        operationSummary.overdue += outstanding;
                        break;

                    case "DAYS_61_90":
                        currencySummary.days61to90 += outstanding;
                        currencySummary.overdue += outstanding;
                        customerSummary.days61to90 += outstanding;
                        customerSummary.overdue += outstanding;
                        operationSummary.overdue += outstanding;
                        break;

                    case "OVER_90_DAYS":
                        currencySummary.over90Days += outstanding;
                        currencySummary.overdue += outstanding;
                        customerSummary.over90Days += outstanding;
                        customerSummary.overdue += outstanding;
                        operationSummary.overdue += outstanding;
                        break;
                }
            }

            for (const collection of record.collections) {
                const allocated = collection.allocations.reduce(
                    (total, allocation) =>
                        total + toCents(allocation.amount),
                    0n
                );

                const unallocated =
                    toCents(collection.amount) - allocated;

                if (unallocated > 0n) {
                    unallocatedCollections.push({
                        collectionId: collection.id,
                        collectedAt: collection.collectedAt,
                        amount: fromCents(
                            toCents(collection.amount)
                        ),
                        allocatedAmount: fromCents(allocated),
                        unallocatedAmount: fromCents(unallocated),
                        currency,
                        operation: {
                            id: record.operation.id,
                            reference: record.operation.reference,
                        },
                        customer: company,
                    });
                }
            }
        }

        const currencyResults = Array.from(
            currencySummaries.values()
        ).map((summary) => ({
            currency: summary.currency,
            totalOutstanding: fromCents(summary.outstanding),
            overdue: fromCents(summary.overdue),
            aging: {
                notYetDue: fromCents(summary.notYetDue),
                days1to30: fromCents(summary.days1to30),
                days31to60: fromCents(summary.days31to60),
                days61to90: fromCents(summary.days61to90),
                over90Days: fromCents(summary.over90Days),
            },
        }));

        const customerResults = Array.from(
            customerSummaries.values()
        )
            .map((customer) => ({
                companyId: customer.companyId,
                companyCode: customer.companyCode,
                companyName: customer.companyName,
                currency: customer.currency,
                totalOutstanding: fromCents(
                    customer.outstanding
                ),
                overdue: fromCents(customer.overdue),
                aging: {
                    notYetDue: fromCents(customer.notYetDue),
                    days1to30: fromCents(customer.days1to30),
                    days31to60: fromCents(customer.days31to60),
                    days61to90: fromCents(customer.days61to90),
                    over90Days: fromCents(customer.over90Days),
                },
                operations: Array.from(
                    customer.operations.values()
                ).map((operation) => ({
                    ...operation,
                    outstanding: fromCents(
                        operation.outstanding
                    ),
                    overdue: fromCents(operation.overdue),
                })),
            }))
            .sort((a, b) =>
                a.companyName.localeCompare(b.companyName)
            );

        installmentDetails.sort(
            (a, b) =>
                new Date(a.dueDate).getTime() -
                new Date(b.dueDate).getTime()
        );

        return NextResponse.json({
            asOf: asOfDate.toISOString().slice(0, 10),
            timezone: "UTC",

            agingBuckets: AGING_BUCKETS,

            summary: currencyResults,

            customers: customerResults,

            installments: installmentDetails,

            unallocatedCollections,

            counts: {
                customers: customerResults.length,
                outstandingInstallments:
                    installmentDetails.length,
                unallocatedCollections:
                    unallocatedCollections.length,
            },
        });
    } catch (error) {
        console.error(
            "GET /api/reports/accounts-receivable error:",
            error
        );

        return NextResponse.json(
            {
                message:
                    "Failed to generate Accounts Receivable report.",
            },
            { status: 500 }
        );
    }
}
