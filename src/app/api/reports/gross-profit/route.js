
import { NextResponse, connection } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import { requireApiUser } from "@/lib/apiAuth";
import { prisma } from "@/lib/prisma";

const allowedRoles = [
    "SUPER_ADMIN",
    "SALES_EXECUTIVE",
    "OPERATIONS_SPECIALIST",
    "FINANCE",
];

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

function decimalOrNull(value) {
    return value === null || value === undefined
        ? null
        : new Prisma.Decimal(value);
}

function addAmount(target, value) {
    return target.plus(value || 0);
}

function serializeAmount(value) {
    return value.toFixed(2);
}

export async function GET(request) {
    await connection();

    try {
        const { user, response } = await requireApiUser();

        if (response) return response;

        const userRole = user.role;

        if (!allowedRoles.includes(userRole)) {
            return NextResponse.json(
                { message: "You do not have permission to access this report." },
                { status: 403 }
            );
        }

        const { searchParams } = new URL(request.url);

        const from = parseDate(searchParams.get("from"), "from");
        const toInput = parseDate(searchParams.get("to"), "to");

        if (from && toInput && from > toInput) {
            return NextResponse.json(
                { message: "The start date cannot be after the end date." },
                { status: 400 }
            );
        }

        // Inclusive end date: use the next day as an exclusive upper bound.
        const toExclusive = toInput
            ? new Date(toInput.getTime() + 24 * 60 * 60 * 1000)
            : null;

        const isWithinSelectedRange = (date) => {
            if (!date) return false;

            return (
                (!from || date >= from) &&
                (!toExclusive || date < toExclusive)
            );
        };

        const dateRange = {};

        if (from || toExclusive) {
            if (from) dateRange.gte = from;
            if (toExclusive) dateRange.lt = toExclusive;
        }

        const serviceDateConditions = [];

        if (from || toExclusive) {
            serviceDateConditions.push(
                { revenueRecordedAt: dateRange },
                { costRecordedAt: dateRange }
            );
        }

        const operationWhere = {
            status: {
                not: "CANCELLED",
            },

            ...(userRole === "SALES_EXECUTIVE"
                ? { salesExecutiveId: user.id }
                : {}),
        };

        const services = await prisma.operationService.findMany({
            where: {
                isArchived: false,

                operation: operationWhere,

                ...(serviceDateConditions.length > 0
                    ? {
                          OR: serviceDateConditions,
                      }
                    : {}),
            },

            select: {
                id: true,
                serviceType: true,
                currency: true,
                revenue: true,
                cost: true,
                revenueRecordedAt: true,
                costRecordedAt: true,
                revenueExchangeRate: true,
                revenueInUSD: true,
                costExchangeRate: true,
                costInUSD: true,

                operation: {
                    select: {
                        id: true,
                        reference: true,
                        status: true,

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

            orderBy: [
                { createdAt: "desc" },
            ],
        });

        let totalRevenue = new Prisma.Decimal(0);
        let totalCost = new Prisma.Decimal(0);
        let totalGrossProfit = new Prisma.Decimal(0);

        const monthlyMap = new Map();
        const incompleteServices = [];
        const serviceDetails = [];

        function getMonthEntry(month) {
            if (!monthlyMap.has(month)) {
                monthlyMap.set(month, {
                    month,
                    revenue: new Prisma.Decimal(0),
                    cost: new Prisma.Decimal(0),
                    grossProfit: new Prisma.Decimal(0),
                    revenueServiceCount: 0,
                    costServiceCount: 0,
                });
            }

            return monthlyMap.get(month);
        }

        for (const service of services) {
            const revenue = decimalOrNull(service.revenue);
            const cost = decimalOrNull(service.cost);
            const revenueUSD = decimalOrNull(service.revenueInUSD);
            const costUSD = decimalOrNull(service.costInUSD);

            const hasRevenue = revenue !== null;
            const hasCost = cost !== null;

            const hasRevenueSnapshot =
                revenueUSD !== null &&
                service.revenueRecordedAt !== null;

            const hasCostSnapshot =
                costUSD !== null &&
                service.costRecordedAt !== null;

            const isComplete =
                hasRevenue &&
                hasCost &&
                hasRevenueSnapshot &&
                hasCostSnapshot;

            let dataStatus = "COMPLETE";
            let statusReason = null;

            if (!isComplete) {
                const missing = [];

                if (!hasRevenue) missing.push("Revenue amount");
                if (!hasCost) missing.push("Cost amount");

                if (!service.revenueRecordedAt) {
                    missing.push("Revenue recording date");
                }

                if (hasRevenue && !revenueUSD) {
                    missing.push("Revenue USD snapshot");
                }

                if (!service.costRecordedAt) {
                    missing.push("Cost recording date");
                }

                if (hasCost && !costUSD) {
                    missing.push("Cost USD snapshot");
                }

                dataStatus = "INCOMPLETE_FINANCIAL_DATA";
                statusReason = missing.join(", ");

                incompleteServices.push({
                    serviceId: service.id,
                    serviceType: service.serviceType,
                    operationReference: service.operation.reference,
                    customerName: service.operation.company.companyName,
                    salesExecutive: service.operation.salesExecutive?.name || null,
                    currency: service.currency,
                    revenue: revenue?.toString() ?? null,
                    cost: cost?.toString() ?? null,
                    revenueRecordedAt: service.revenueRecordedAt,
                    costRecordedAt: service.costRecordedAt,
                    reason: statusReason,
                });
            } else {
                const revenueMonth = formatMonth(service.revenueRecordedAt);
                const costMonth = formatMonth(service.costRecordedAt);

                const revenueIsInRange = isWithinSelectedRange(
                    service.revenueRecordedAt
                );

                const costIsInRange = isWithinSelectedRange(
                    service.costRecordedAt
                );

                if (revenueIsInRange) {
                    const revenueEntry = getMonthEntry(revenueMonth);

                    revenueEntry.revenue = addAmount(
                        revenueEntry.revenue,
                        revenueUSD
                    );

                    revenueEntry.revenueServiceCount++;

                    totalRevenue = addAmount(totalRevenue, revenueUSD);
                }

                if (costIsInRange) {
                    const costEntry = getMonthEntry(costMonth);

                    costEntry.cost = addAmount(
                        costEntry.cost,
                        costUSD
                    );

                    costEntry.costServiceCount++;

                    totalCost = addAmount(totalCost, costUSD);
                }
            }

            serviceDetails.push({
                serviceId: service.id,
                serviceType: service.serviceType,
                operationId: service.operation.id,
                operationReference: service.operation.reference,
                operationStatus: service.operation.status,

                customer: {
                    id: service.operation.company.id,
                    code: service.operation.company.companyCode,
                    name: service.operation.company.companyName,
                },

                salesExecutive: service.operation.salesExecutive,

                currency: service.currency,

                revenue: revenue?.toString() ?? null,
                cost: cost?.toString() ?? null,

                revenueRecordedAt: service.revenueRecordedAt,
                costRecordedAt: service.costRecordedAt,

                revenueExchangeRate:
                    service.revenueExchangeRate?.toString() ?? null,

                revenueInUSD:
                    revenueUSD?.toString() ?? null,

                costExchangeRate:
                    service.costExchangeRate?.toString() ?? null,

                costInUSD:
                    costUSD?.toString() ?? null,

                actualGrossProfitUSD: isComplete
                    ? serializeAmount(revenueUSD.minus(costUSD))
                    : null,

                dataStatus,
                statusReason,
            });

            totalGrossProfit = totalRevenue.minus(totalCost);
        }

        const monthly = Array.from(monthlyMap.values())
            .sort((a, b) => a.month.localeCompare(b.month))
            .map((item) => {
                item.grossProfit = item.revenue.minus(item.cost);

                return {
                    month: item.month,
                    revenueUSD: serializeAmount(item.revenue),
                    costUSD: serializeAmount(item.cost),
                    grossProfitUSD: serializeAmount(item.grossProfit),
                    revenueServiceCount: item.revenueServiceCount,
                    costServiceCount: item.costServiceCount,
                };
            });

        return NextResponse.json({
            reportingCurrency: "USD",

            filters: {
                from: from ? from.toISOString().slice(0, 10) : null,
                to: toInput ? toInput.toISOString().slice(0, 10) : null,
            },

            summary: {
                totalRevenueUSD: serializeAmount(totalRevenue),
                totalCostUSD: serializeAmount(totalCost),
                actualGrossProfitUSD: serializeAmount(totalGrossProfit),
                completeServiceCount:
                    serviceDetails.length - incompleteServices.length,
                incompleteServiceCount: incompleteServices.length,
            },

            monthly,

            incompleteServices,

            services: serviceDetails,
        });
    } catch (error) {
        console.error("GET /api/reports/gross-profit error:", error);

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
                    error.message || "Failed to load Actual Gross Profit report.",
            },
            { status: 500 }
        );
    }
}
