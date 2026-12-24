
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { Prisma } from "@/generated/prisma/client";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const ALLOWED_ROLES = [
    "SUPER_ADMIN",
    "SALES_EXECUTIVE",
    "OPERATIONS_SPECIALIST",
    "FINANCE",
];

const KPI_TARGET = 95;

function parseDate(value, fieldName) {
    if (!value) return null;

    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        throw new Error(`${fieldName} must use YYYY-MM-DD format.`);
    }

    const date = new Date(`${value}T00:00:00.000Z`);

    if (
        Number.isNaN(date.getTime()) ||
        date.toISOString().slice(0, 10) !== value
    ) {
        throw new Error(`${fieldName} is not a valid calendar date.`);
    }

    return date;
}

function formatMonth(date) {
    return date.toISOString().slice(0, 7);
}

function getMonthEndExclusive(date) {
    return new Date(
        Date.UTC(
            date.getUTCFullYear(),
            date.getUTCMonth() + 1,
            1
        )
    );
}

function getMonthEntries(from, to) {
    if (!from || !to) return [];

    const months = [];

    const current = new Date(
        Date.UTC(
            from.getUTCFullYear(),
            from.getUTCMonth(),
            1
        )
    );

    const last = new Date(
        Date.UTC(
            to.getUTCFullYear(),
            to.getUTCMonth(),
            1
        )
    );

    while (current <= last) {
        months.push(formatMonth(current));
        current.setUTCMonth(current.getUTCMonth() + 1);
    }

    return months;
}

function calculatePercentage(numerator, denominator) {
    if (denominator.isZero()) return null;

    return Number(
        numerator
            .dividedBy(denominator)
            .times(100)
            .toFixed(2)
    );
}

function roundUSD(value) {
    return new Prisma.Decimal(value).toDecimalPlaces(
        2,
        Prisma.Decimal.ROUND_HALF_UP
    );
}

function serializeAmount(value) {
    return value.toFixed(2);
}

function getMonthEntry(map, month) {
    if (!map.has(month)) {
        map.set(month, {
            month,
            amountDueUSD: new Prisma.Decimal(0),
            amountCollectedUSD: new Prisma.Decimal(0),
            collectionRate: null,
            installmentCount: 0,
            collectedInstallmentCount: 0,
            missingExchangeRateCount: 0,
        });
    }

    return map.get(month);
}

export async function GET(request) {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
        return NextResponse.json(
            { message: "Unauthorized." },
            { status: 401 }
        );
    }

    const userRole = session.user.role;

    if (!ALLOWED_ROLES.includes(userRole)) {
        return NextResponse.json(
            {
                message:
                    "You do not have permission to access this report.",
            },
            { status: 403 }
        );
    }

    try {
        const { searchParams } = new URL(request.url);

        const from = parseDate(
            searchParams.get("from"),
            "from"
        );

        const toInput = parseDate(
            searchParams.get("to"),
            "to"
        );

        if (from && toInput && from > toInput) {
            return NextResponse.json(
                {
                    message:
                        "The start date cannot be after the end date.",
                },
                { status: 400 }
            );
        }

        // Inclusive end date.
        const toExclusive = toInput
            ? new Date(toInput.getTime() + 24 * 60 * 60 * 1000)
            : null;

        const dueDateFilter = {};

        if (from) {
            dueDateFilter.gte = from;
        }

        if (toExclusive) {
            dueDateFilter.lt = toExclusive;
        }

        const installments = await prisma.paymentInstallment.findMany({
            where: {
                ...(from || toExclusive
                    ? { dueDate: dueDateFilter }
                    : {}),

                operationFinancial: {
                    operation: {
                        status: {
                            not: "CANCELLED",
                        },

                        ...(userRole === "SALES_EXECUTIVE"
                            ? {
                                salesExecutiveId: session.user.id,
                            }
                            : {}),
                    },
                },
            },

            select: {
                id: true,
                description: true,
                amount: true,
                dueDate: true,

                operationFinancial: {
                    select: {
                        currency: true,

                        operation: {
                            select: {
                                id: true,
                                reference: true,
                                status: true,
                                salesExecutiveId: true,

                                company: {
                                    select: {
                                        id: true,
                                        companyCode: true,
                                        companyName: true,
                                    },
                                },

                                salesExecutive: {
                                    select: {
                                        id: true,
                                        name: true,
                                    },
                                },
                            },
                        },
                    },
                },

                allocations: {
                    select: {
                        id: true,
                        amount: true,

                        collection: {
                            select: {
                                id: true,
                                collectedAt: true,
                                status: true,
                            },
                        },
                    },
                },
            },

            orderBy: [
                { dueDate: "asc" },
                { createdAt: "asc" },
            ],
        });

        /*
         * Collect the required currency/month combinations.
         * USD uses a fixed exchange rate of 1.
         */
        const requiredRates = new Set();

        for (const installment of installments) {
            const currency =
                installment.operationFinancial.currency.toUpperCase();

            if (currency === "USD") continue;

            const month = formatMonth(installment.dueDate);

            requiredRates.add(
                `${currency}|${month}`
            );
        }

        const exchangeRates = new Map();

        if (requiredRates.size > 0) {
            const currencies = [
                ...new Set(
                    [...requiredRates].map(
                        (item) => item.split("|")[0]
                    )
                ),
            ];

            const rateRecords = await prisma.monthlyExchangeRate.findMany({
                where: {
                    currency: {
                        in: currencies,
                    },
                },

                select: {
                    currency: true,
                    year: true,
                    month: true,
                    rateToUSD: true,
                },
            });

            for (const rate of rateRecords) {
                const key =
                    `${rate.currency.toUpperCase()}|` +
                    `${rate.year}-${String(rate.month).padStart(2, "0")}`;

                exchangeRates.set(
                    key,
                    new Prisma.Decimal(rate.rateToUSD)
                );
            }
        }

        let totalAmountDueUSD = new Prisma.Decimal(0);
        let totalAmountCollectedUSD = new Prisma.Decimal(0);

        let eligibleInstallmentCount = 0;
        let collectedInstallmentCount = 0;
        let missingExchangeRateCount = 0;

        const monthlyMap = new Map();
        const missingExchangeRates = [];
        const installmentDetails = [];

        const salesExecutiveMap = new Map();

        const months = getMonthEntries(from, toInput);

        for (const month of months) {
            getMonthEntry(monthlyMap, month);
        }

        for (const installment of installments) {
            const month = formatMonth(installment.dueDate);

            const monthEntry = getMonthEntry(
                monthlyMap,
                month
            );

            const currency =
                installment.operationFinancial.currency.toUpperCase();

            const rateKey = `${currency}|${month}`;

            const exchangeRate =
                currency === "USD"
                    ? new Prisma.Decimal(1)
                    : exchangeRates.get(rateKey) || null;

            const operation =
                installment.operationFinancial.operation;

            const salesExecutive =
                operation.salesExecutive;

            if (!exchangeRate) {
                missingExchangeRateCount++;
                monthEntry.missingExchangeRateCount++;

                missingExchangeRates.push({
                    installmentId: installment.id,
                    operationReference: operation.reference,
                    customerName: operation.company.companyName,
                    salesExecutive: salesExecutive?.name || null,
                    currency,
                    dueDate: installment.dueDate,
                    dueMonth: month,
                    amount: installment.amount.toString(),
                });

                installmentDetails.push({
                    installmentId: installment.id,
                    description: installment.description,
                    operationReference: operation.reference,
                    operationStatus: operation.status,
                    customer: {
                        id: operation.company.id,
                        code: operation.company.companyCode,
                        name: operation.company.companyName,
                    },
                    ...(userRole === "SALES_EXECUTIVE"
                        ? {}
                        : {
                            salesExecutive: salesExecutive,
                        }),
                    currency,
                    dueDate: installment.dueDate,
                    dueMonth: month,
                    amount: installment.amount.toString(),
                    exchangeRate: null,
                    amountDueUSD: null,
                    amountCollectedUSD: null,
                    collectionRate: null,
                    dataStatus: "MISSING_EXCHANGE_RATE",
                });

                continue;
            }

            const dueAmountUSD = roundUSD(
                new Prisma.Decimal(installment.amount)
                    .times(exchangeRate)
            );

            /*
             * Only posted collections received on or before
             * the last day of the installment's due month count.
             *
             * Early collections count.
             * Collections received after month-end do not count.
             * Voided collections do not count.
             * Unallocated collections do not count.
             */
            const monthEndExclusive =
                getMonthEndExclusive(installment.dueDate);

            let collectedAmount = new Prisma.Decimal(0);

            for (const allocation of installment.allocations) {
                const collection = allocation.collection;

                if (collection.status !== "POSTED") {
                    continue;
                }

                if (collection.collectedAt >= monthEndExclusive) {
                    continue;
                }

                collectedAmount = collectedAmount.plus(
                    allocation.amount
                );
            }

            // Apply the installment's due-month FX rate to all allocations.
            const collectedAmountUSD = roundUSD(
                collectedAmount.times(exchangeRate)
            );

            const installmentRate = calculatePercentage(
                collectedAmount,
                new Prisma.Decimal(installment.amount)
            );

            eligibleInstallmentCount++;

            monthEntry.installmentCount++;

            monthEntry.amountDueUSD =
                monthEntry.amountDueUSD.plus(dueAmountUSD);

            monthEntry.amountCollectedUSD =
                monthEntry.amountCollectedUSD.plus(collectedAmountUSD);

            totalAmountDueUSD =
                totalAmountDueUSD.plus(dueAmountUSD);

            totalAmountCollectedUSD =
                totalAmountCollectedUSD.plus(collectedAmountUSD);

            if (collectedAmount.greaterThan(0)) {
                collectedInstallmentCount++;
                monthEntry.collectedInstallmentCount++;
            }

            if (
                userRole === "SUPER_ADMIN" &&
                salesExecutive
            ) {
                if (!salesExecutiveMap.has(salesExecutive.id)) {
                    salesExecutiveMap.set(salesExecutive.id, {
                        salesExecutiveId: salesExecutive.id,
                        salesExecutiveName: salesExecutive.name,
                        amountDueUSD: new Prisma.Decimal(0),
                        amountCollectedUSD: new Prisma.Decimal(0),
                        installmentCount: 0,
                        collectionRate: null,
                    });
                }

                const salesEntry = salesExecutiveMap.get(
                    salesExecutive.id
                );

                salesEntry.amountDueUSD =
                    salesEntry.amountDueUSD.plus(dueAmountUSD);

                salesEntry.amountCollectedUSD =
                    salesEntry.amountCollectedUSD.plus(
                        collectedAmountUSD
                    );

                salesEntry.installmentCount++;
            }

            installmentDetails.push({
                installmentId: installment.id,
                description: installment.description,
                operationId: operation.id,
                operationReference: operation.reference,
                operationStatus: operation.status,

                customer: {
                    id: operation.company.id,
                    code: operation.company.companyCode,
                    name: operation.company.companyName,
                },

                ...(userRole === "SALES_EXECUTIVE"
                    ? {}
                    : {
                        salesExecutive: salesExecutive,
                    }),

                currency,
                dueDate: installment.dueDate,
                dueMonth: month,

                amount: installment.amount.toString(),
                collectedAmount: collectedAmount.toString(),

                exchangeRate: exchangeRate.toString(),

                amountDueUSD: serializeAmount(dueAmountUSD),
                amountCollectedUSD:
                    serializeAmount(collectedAmountUSD),

                collectionRate: installmentRate,

                dataStatus: "COMPLETE",
            });
        }

        for (const item of monthlyMap.values()) {
            item.collectionRate = calculatePercentage(
                item.amountCollectedUSD,
                item.amountDueUSD
            );
        }

        const monthly = [...monthlyMap.values()]
            .sort((a, b) => a.month.localeCompare(b.month))
            .map((item) => ({
                month: item.month,
                amountDueUSD: serializeAmount(item.amountDueUSD),
                amountCollectedUSD: serializeAmount(
                    item.amountCollectedUSD
                ),
                collectionRate: item.collectionRate,
                target: KPI_TARGET,
                varianceFromTarget:
                    item.collectionRate === null
                        ? null
                        : Number(
                            (item.collectionRate - KPI_TARGET).toFixed(2)
                        ),
                installmentCount: item.installmentCount,
                collectedInstallmentCount:
                    item.collectedInstallmentCount,
                missingExchangeRateCount:
                    item.missingExchangeRateCount,
            }));

        const salesExecutiveSummary =
            userRole === "SUPER_ADMIN"
                ? [...salesExecutiveMap.values()]
                    .map((item) => ({
                        salesExecutiveId: item.salesExecutiveId,
                        salesExecutiveName: item.salesExecutiveName,
                        amountDueUSD: serializeAmount(item.amountDueUSD),
                        amountCollectedUSD: serializeAmount(
                            item.amountCollectedUSD
                        ),
                        installmentCount: item.installmentCount,
                        collectionRate: calculatePercentage(
                            item.amountCollectedUSD,
                            item.amountDueUSD
                        ),
                    }))
                    .sort((a, b) =>
                        a.salesExecutiveName.localeCompare(
                            b.salesExecutiveName
                        )
                    )
                : undefined;

        const overallCollectionRate = calculatePercentage(
            totalAmountCollectedUSD,
            totalAmountDueUSD
        );

        return NextResponse.json({
            reportingBasis: {
                currency: "USD",
                dateBasis: "Installment due date",
                timezone: "UTC",
                target: KPI_TARGET,

                exchangeRatePolicy:
                    "The exchange rate for the installment's due month " +
                    "is applied to both the installment amount and all " +
                    "eligible collection allocations.",

                collectionRecognitionPolicy:
                    "Posted allocations from collections received on " +
                    "or before the installment due month's end are counted.",

                excludedOperations: ["CANCELLED"],
                excludedCollections: ["VOIDED"],
                excludedUnallocatedCollections: true,
            },

            filters: {
                from: from?.toISOString().slice(0, 10) || null,
                to: toInput?.toISOString().slice(0, 10) || null,
                salesExecutiveId:
                    userRole === "SALES_EXECUTIVE"
                        ? session.user.id
                        : null,
            },

            summary: {
                target: KPI_TARGET,

                amountDueUSD: serializeAmount(
                    totalAmountDueUSD
                ),

                amountCollectedUSD: serializeAmount(
                    totalAmountCollectedUSD
                ),

                collectionRate: overallCollectionRate,

                varianceFromTarget:
                    overallCollectionRate === null
                        ? null
                        : Number(
                            (
                                overallCollectionRate - KPI_TARGET
                            ).toFixed(2)
                        ),

                eligibleInstallmentCount,
                collectedInstallmentCount,

                missingExchangeRateCount,

                status:
                    overallCollectionRate === null
                        ? "NO_ELIGIBLE_INSTALLMENTS"
                        : overallCollectionRate >= KPI_TARGET
                            ? "TARGET_MET"
                            : "BELOW_TARGET",
            },

            monthly,

            ...(userRole === "SUPER_ADMIN"
                ? { salesExecutiveSummary }
                : {}),

            installments: installmentDetails,
            missingExchangeRates,
        });
    } catch (error) {
        console.error(
            "Cash Collection Report GET error:",
            error
        );

        if (
            error.message?.includes("must use YYYY-MM-DD") ||
            error.message?.includes("is not a valid calendar date")
        ) {
            return NextResponse.json(
                { message: error.message },
                { status: 400 }
            );
        }

        return NextResponse.json(
            {
                message:
                    "An error occurred while generating the Cash Collection report.",
            },
            { status: 500 }
        );
    }
}
