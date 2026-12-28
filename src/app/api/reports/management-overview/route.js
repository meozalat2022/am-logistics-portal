
import { NextResponse, connection } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import { requireApiUser } from "@/lib/apiAuth";
import { prisma } from "@/lib/prisma";

const ALLOWED_ROLES = ["SUPER_ADMIN"];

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

function getMonthKey(date) {
    return date.toISOString().slice(0, 7);
}

function serializeAmount(value) {
    return value.toFixed(2);
}

function decimalOrNull(value) {
    return value === null || value === undefined
        ? null
        : new Prisma.Decimal(value);
}

function addAmount(current, value) {
    return current.plus(value || 0);
}

function getMonthRange(from, to) {
    const months = [];
    const cursor = new Date(
        Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), 1)
    );

    const end = new Date(
        Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), 1)
    );

    while (cursor <= end) {
        months.push(getMonthKey(cursor));
        cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    }

    return months;
}

export async function GET(request) {
    await connection();

    try {
        const { user, response } = await requireApiUser();

        if (response) return response;

        if (!ALLOWED_ROLES.includes(user.role)) {
            return NextResponse.json(
                { message: "You do not have permission to access this report." },
                { status: 403 }
            );
        }

        const { searchParams } = new URL(request.url);

        const today = new Date();

        const defaultFrom = new Date(
            Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1)
        );

        const defaultTo = new Date(
            Date.UTC(
                today.getUTCFullYear(),
                today.getUTCMonth() + 1,
                0
            )
        );

        const from =
            parseDate(searchParams.get("from"), "from") || defaultFrom;

        const toInput =
            parseDate(searchParams.get("to"), "to") || defaultTo;

        if (from > toInput) {
            return NextResponse.json(
                { message: "The start date cannot be after the end date." },
                { status: 400 }
            );
        }

        const toExclusive = new Date(
            toInput.getTime() + 24 * 60 * 60 * 1000
        );

        const dateRange = {
            gte: from,
            lt: toExclusive,
        };

        const now = new Date();

        // --------------------------------------------------
        // 1. CURRENT BUSINESS SNAPSHOT
        // --------------------------------------------------

        const [
            activeCustomers,
            operationStatusGroups,
            serviceStatusGroups,
            upcomingServices,
        ] = await Promise.all([
            prisma.company.count({
                where: {
                    isActive: true,
                    companyTypes: {
                        has: "CUSTOMER",
                    },
                },
            }),

            prisma.operation.groupBy({
                by: ["status"],
                _count: {
                    _all: true,
                },
            }),

            prisma.operationService.groupBy({
                by: ["status"],
                where: {
                    isArchived: false,
                },
                _count: {
                    _all: true,
                },
            }),

            prisma.operationService.findMany({
                where: {
                    isArchived: false,
                    status: {
                        notIn: ["COMPLETED", "CANCELLED"],
                    },
                    OR: [
                        { etd: { gte: now } },
                        { eta: { gte: now } },
                    ],
                },
                select: {
                    id: true,
                    serviceType: true,
                    status: true,
                    origin: true,
                    destination: true,
                    etd: true,
                    eta: true,
                    operation: {
                        select: {
                            id: true,
                            reference: true,
                            status: true,
                            company: {
                                select: {
                                    companyName: true,
                                },
                            },
                        },
                    },
                },
                orderBy: [
                    { etd: "asc" },
                    { eta: "asc" },
                ],
                take: 50,
            }),
        ]);

        const validUpcomingServices = upcomingServices.filter(
            (service) => service.operation.status !== "CANCELLED"
        );

        const upcomingDepartures = validUpcomingServices.filter(
            (service) => service.etd && service.etd >= now
        ).length;

        const upcomingArrivals = validUpcomingServices.filter(
            (service) => service.eta && service.eta >= now
        ).length;

        // --------------------------------------------------
        // 2. PERIOD BUSINESS ACTIVITY
        // --------------------------------------------------

        const [
            newCustomers,
            operationsOpened,
            rfqsReceived,
            quotationsIssued,
        ] = await Promise.all([
            prisma.company.count({
                where: {
                    companyTypes: {
                        has: "CUSTOMER",
                    },
                    createdAt: dateRange,
                },
            }),

            prisma.operation.count({
                where: {
                    createdAt: dateRange,
                    status: {
                        not: "CANCELLED",
                    },
                },
            }),

            prisma.rFQ.count({
                where: {
                    submittedAt: dateRange,
                },
            }),

            prisma.quotation.count({
                where: {
                    issuedAt: dateRange,
                },
            }),
        ]);

        // --------------------------------------------------
        // 3. ACTUAL REVENUE, COST AND GROSS PROFIT
        // --------------------------------------------------

        const financialServices = await prisma.operationService.findMany({
            where: {
                isArchived: false,

                operation: {
                    status: {
                        not: "CANCELLED",
                    },
                },

                OR: [
                    { revenueRecordedAt: dateRange },
                    { costRecordedAt: dateRange },
                ],
            },

            select: {
                id: true,
                serviceType: true,
                currency: true,
                revenue: true,
                cost: true,
                revenueRecordedAt: true,
                costRecordedAt: true,
                revenueInUSD: true,
                costInUSD: true,
            },
        });

        let totalRevenueUSD = new Prisma.Decimal(0);
        let totalCostUSD = new Prisma.Decimal(0);
        let totalGrossProfitUSD = new Prisma.Decimal(0);

        let completeFinancialServiceCount = 0;
        let incompleteFinancialServiceCount = 0;

        const financialMonthlyMap = new Map();

        function getFinancialMonth(month) {
            if (!financialMonthlyMap.has(month)) {
                financialMonthlyMap.set(month, {
                    month,
                    revenue: new Prisma.Decimal(0),
                    cost: new Prisma.Decimal(0),
                });
            }

            return financialMonthlyMap.get(month);
        }

        for (const service of financialServices) {
            const revenue = decimalOrNull(service.revenue);
            const cost = decimalOrNull(service.cost);
            const revenueUSD = decimalOrNull(service.revenueInUSD);
            const costUSD = decimalOrNull(service.costInUSD);

            const isComplete =
                revenue !== null &&
                cost !== null &&
                revenueUSD !== null &&
                costUSD !== null &&
                service.revenueRecordedAt !== null &&
                service.costRecordedAt !== null;

            if (!isComplete) {
                incompleteFinancialServiceCount++;
                continue;
            }

            completeFinancialServiceCount++;

            const revenueMonth = getMonthKey(
                service.revenueRecordedAt
            );

            const costMonth = getMonthKey(
                service.costRecordedAt
            );

            if (
                service.revenueRecordedAt >= from &&
                service.revenueRecordedAt < toExclusive
            ) {
                const entry = getFinancialMonth(revenueMonth);

                entry.revenue = addAmount(
                    entry.revenue,
                    revenueUSD
                );

                totalRevenueUSD = addAmount(
                    totalRevenueUSD,
                    revenueUSD
                );
            }

            if (
                service.costRecordedAt >= from &&
                service.costRecordedAt < toExclusive
            ) {
                const entry = getFinancialMonth(costMonth);

                entry.cost = addAmount(
                    entry.cost,
                    costUSD
                );

                totalCostUSD = addAmount(
                    totalCostUSD,
                    costUSD
                );
            }
        }

        totalGrossProfitUSD = totalRevenueUSD.minus(totalCostUSD);

        const financialMonthly = Array.from(
            financialMonthlyMap.values()
        )
            .sort((a, b) => a.month.localeCompare(b.month))
            .map((item) => ({
                month: item.month,
                revenueUSD: serializeAmount(item.revenue),
                costUSD: serializeAmount(item.cost),
                grossProfitUSD: serializeAmount(
                    item.revenue.minus(item.cost)
                ),
            }));

        // --------------------------------------------------
        // 4. POSTED COLLECTIONS
        //    FX rate is based on collectedAt month.
        // --------------------------------------------------

        const collections = await prisma.collectionTransaction.findMany({
            where: {
                status: "POSTED",
                collectedAt: dateRange,
            },

            select: {
                id: true,
                amount: true,
                collectedAt: true,
                reference: true,
                operationFinancial: {
                    select: {
                        currency: true,
                        operation: {
                            select: {
                                reference: true,
                                status: true,
                            },
                        },
                    },
                },
            },

            orderBy: {
                collectedAt: "desc",
            },
        });

        const eligibleCollections = collections.filter(
            (collection) =>
                collection.operationFinancial.operation.status !== "CANCELLED"
        );

        const months = getMonthRange(from, toInput);

        const rateConditions = [];

        const currencies = [
            ...new Set(
                eligibleCollections
                    .map((item) => item.operationFinancial.currency)
                    .filter((currency) => currency !== "USD")
            ),
        ];

        for (const currency of currencies) {
            for (const month of months) {
                const [year, monthNumber] = month.split("-").map(Number);

                rateConditions.push({
                    currency,
                    year,
                    month: monthNumber,
                });
            }
        }

        const exchangeRates = rateConditions.length
            ? await prisma.monthlyExchangeRate.findMany({
                  where: {
                      OR: rateConditions,
                  },
                  select: {
                      currency: true,
                      year: true,
                      month: true,
                      rateToUSD: true,
                  },
              })
            : [];

        const exchangeRateMap = new Map();

        for (const rate of exchangeRates) {
            const key = `${rate.currency}-${rate.year}-${String(
                rate.month
            ).padStart(2, "0")}`;

            exchangeRateMap.set(
                key,
                new Prisma.Decimal(rate.rateToUSD)
            );
        }

        let totalCollectionsUSD = new Prisma.Decimal(0);
        let missingCollectionFxCount = 0;
        let missingCollectionFxAmount = new Prisma.Decimal(0);

        const collectionMonthlyMap = new Map();
        const missingCollectionFx = [];

        for (const collection of eligibleCollections) {
            const currency =
                collection.operationFinancial.currency || "USD";

            const month = getMonthKey(collection.collectedAt);

            const rateKey = `${currency}-${month}`;

            const exchangeRate =
                currency === "USD"
                    ? new Prisma.Decimal(1)
                    : exchangeRateMap.get(rateKey);

            const amount = new Prisma.Decimal(collection.amount);

            if (!exchangeRate) {
                missingCollectionFxCount++;

                missingCollectionFxAmount =
                    missingCollectionFxAmount.plus(amount);

                missingCollectionFx.push({
                    collectionId: collection.id,
                    operationReference:
                        collection.operationFinancial.operation.reference,
                    currency,
                    amount: amount.toString(),
                    collectedAt: collection.collectedAt,
                    missingRateMonth: month,
                });

                continue;
            }

            const amountUSD = amount.mul(exchangeRate);

            totalCollectionsUSD =
                totalCollectionsUSD.plus(amountUSD);

            if (!collectionMonthlyMap.has(month)) {
                collectionMonthlyMap.set(month, {
                    month,
                    collectionsUSD: new Prisma.Decimal(0),
                    collectionCount: 0,
                });
            }

            const entry = collectionMonthlyMap.get(month);

            entry.collectionsUSD =
                entry.collectionsUSD.plus(amountUSD);

            entry.collectionCount++;
        }

        const collectionsMonthly = Array.from(
            collectionMonthlyMap.values()
        )
            .sort((a, b) => a.month.localeCompare(b.month))
            .map((item) => ({
                month: item.month,
                collectionsUSD: serializeAmount(
                    item.collectionsUSD
                ),
                collectionCount: item.collectionCount,
            }));

        // --------------------------------------------------
        // 5. RESPONSE
        // --------------------------------------------------

        return NextResponse.json({
            reportingCurrency: "USD",
            timezone: "UTC",

            filters: {
                from: from.toISOString().slice(0, 10),
                to: toInput.toISOString().slice(0, 10),
            },

            snapshot: {
                activeCustomers,
                operationStatusDistribution:
                    operationStatusGroups.map((item) => ({
                        status: item.status,
                        count: item._count._all,
                    })),

                serviceStatusDistribution:
                    serviceStatusGroups.map((item) => ({
                        status: item.status,
                        count: item._count._all,
                    })),

                upcomingShipments: {
                    total: validUpcomingServices.length,
                    upcomingDepartures,
                    upcomingArrivals,
                    services: validUpcomingServices,
                },
            },

            period: {
                newCustomers,
                operationsOpened,
                rfqsReceived,
                quotationsIssued,

                financial: {
                    revenueUSD: serializeAmount(totalRevenueUSD),
                    costUSD: serializeAmount(totalCostUSD),
                    grossProfitUSD: serializeAmount(
                        totalGrossProfitUSD
                    ),
                    completeServiceCount:
                        completeFinancialServiceCount,
                    incompleteServiceCount:
                        incompleteFinancialServiceCount,
                    monthly: financialMonthly,
                },

                collections: {
                    postedCollectionsUSD: serializeAmount(
                        totalCollectionsUSD
                    ),
                    collectionCount: eligibleCollections.length,
                    missingExchangeRateCount:
                        missingCollectionFxCount,
                    missingExchangeRateAmount:
                        missingCollectionFxAmount.toString(),
                    monthly: collectionsMonthly,
                    missingExchangeRates: missingCollectionFx,
                },
            },
        });
    } catch (error) {
        console.error(
            "GET /api/reports/management-overview error:",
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
                    error.message ||
                    "Failed to load Management Overview.",
            },
            { status: 500 }
        );
    }
}
