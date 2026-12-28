
import { NextResponse, connection } from "next/server";
import { requireApiUser } from "@/lib/apiAuth";
import { prisma } from "@/lib/prisma";

const allowedRoles = [
    "SUPER_ADMIN",
    "SALES_EXECUTIVE",
];

const RETENTION_TARGET = 90;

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

function getMonthStart(date) {
    return new Date(
        Date.UTC(
            date.getUTCFullYear(),
            date.getUTCMonth(),
            1
        )
    );
}

function addMonths(date, amount) {
    return new Date(
        Date.UTC(
            date.getUTCFullYear(),
            date.getUTCMonth() + amount,
            1
        )
    );
}

function formatMonth(date) {
    return date.toISOString().slice(0, 7);
}

function getMonthEntries(from, to) {
    const months = [];
    const current = getMonthStart(from);
    const last = getMonthStart(to);

    while (current <= last) {
        months.push(formatMonth(current));
        current.setUTCMonth(current.getUTCMonth() + 1);
    }

    return months;
}

function getMonthEntry(map, month) {
    if (!map.has(month)) {
        map.set(month, {
            month,
            eligibleCustomerCount: 0,
            retainedCustomerCount: 0,
            retentionRate: null,
        });
    }

    return map.get(month);
}

function calculatePercentage(numerator, denominator) {
    if (!denominator) return null;

    return Number(
        ((numerator / denominator) * 100).toFixed(2)
    );
}

export async function GET(request) {
    await connection();

    try {
        const { user, response } = await requireApiUser();

        if (response) return response;

        const userRole = user.role;

        if (!allowedRoles.includes(userRole)) {
            return NextResponse.json(
                {
                    message:
                        "You do not have permission to access this report.",
                },
                { status: 403 }
            );
        }

        const { searchParams } = new URL(request.url);

        const fromInput = parseDate(
            searchParams.get("from"),
            "from"
        );

        const toInput = parseDate(
            searchParams.get("to"),
            "to"
        );

        if (fromInput && toInput && fromInput > toInput) {
            return NextResponse.json(
                {
                    message:
                        "The start date cannot be after the end date.",
                },
                { status: 400 }
            );
        }

        // Default to the current month when no dates are provided.
        const now = new Date();

        const from = getMonthStart(
            fromInput || toInput || now
        );

        const toMonth = getMonthStart(
            toInput || fromInput || now
        );

        const fromMonth = from;
        const toExclusive = addMonths(toMonth, 1);

        // Each reporting month requires the preceding 12 calendar months.
        const historyStart = addMonths(fromMonth, -12);

        /*
         * Retrieve qualifying services with completion history
         * in the required historical period.
         *
         * We retrieve the earliest COMPLETED event for each service
         * so the same service is not counted repeatedly.
         */
        const qualifyingServices =
            await prisma.operationService.findMany({
                where: {
                    isArchived: false,

                    revenue: {
                        gt: 0,
                    },

                    statusHistory: {
                        some: {
                            status: "COMPLETED",
                            changedAt: {
                                gte: historyStart,
                                lt: toExclusive,
                            },
                        },
                    },
                },

                select: {
                    id: true,
                    serviceType: true,

                    statusHistory: {
                        where: {
                            status: "COMPLETED",
                        },
                        select: {
                            changedAt: true,
                        },
                        orderBy: {
                            changedAt: "asc",
                        },
                        take: 1,
                    },

                    operation: {
                        select: {
                            id: true,
                            reference: true,

                            salesExecutive: {
                                select: {
                                    id: true,
                                    name: true,
                                },
                            },

                            company: {
                                select: {
                                    id: true,
                                    companyCode: true,
                                    companyName: true,
                                },
                            },
                        },
                    },
                },

                orderBy: {
                    id: "asc",
                },
            });

        /*
         * Build distinct customer / Sales Executive pairs.
         *
         * A customer may have several qualifying services,
         * but is counted only once per Sales Executive.
         */
        const customerExecutivePairs = new Map();

        for (const service of qualifyingServices) {
            const completionDate =
                service.statusHistory?.[0]?.changedAt;

            if (!completionDate) continue;

            const completedAt = new Date(completionDate);

            if (
                completedAt < historyStart ||
                completedAt >= toExclusive
            ) {
                continue;
            }

            const company = service.operation.company;
            const salesExecutive =
                service.operation.salesExecutive;

            const executiveId =
                salesExecutive?.id || "UNASSIGNED";

            const pairKey =
                `${company.id}:${executiveId}`;

            if (!customerExecutivePairs.has(pairKey)) {
                customerExecutivePairs.set(pairKey, {
                    company,
                    salesExecutive,
                    executiveId,
                    services: [],
                });
            }

            customerExecutivePairs.get(pairKey).services.push({
                serviceId: service.id,
                serviceType: service.serviceType,
                operationId: service.operation.id,
                operationReference: service.operation.reference,
                completedAt,
            });
        }

        const months = getMonthEntries(
            fromMonth,
            toMonth
        );

        const monthlyMap = new Map();
        const executiveMap = new Map();
        const customerDetails = [];

        for (const month of months) {
            const monthStart = new Date(
                `${month}-01T00:00:00.000Z`
            );

            const nextMonth = addMonths(monthStart, 1);
            const lookbackStart = addMonths(monthStart, -12);

            const eligiblePairs = [];
            const retainedPairs = [];

            for (const pair of customerExecutivePairs.values()) {
                if (
                    userRole === "SALES_EXECUTIVE" &&
                    pair.executiveId !== user.id
                ) {
                    continue;
                }

                const hadPreviousActivity = pair.services.some(
                    (service) =>
                        service.completedAt >= lookbackStart &&
                        service.completedAt < monthStart
                );

                if (!hadPreviousActivity) continue;

                eligiblePairs.push(pair);

                const currentMonthService = pair.services.find(
                    (service) =>
                        service.completedAt >= monthStart &&
                        service.completedAt < nextMonth
                );

                if (currentMonthService) {
                    retainedPairs.push({
                        ...pair,
                        currentMonthService,
                    });
                }
            }

            const retentionRate = calculatePercentage(
                retainedPairs.length,
                eligiblePairs.length
            );

            monthlyMap.set(month, {
                month,
                eligibleCustomerCount: eligiblePairs.length,
                retainedCustomerCount: retainedPairs.length,
                retentionRate,
                target: RETENTION_TARGET,
                variance:
                    retentionRate === null
                        ? null
                        : Number(
                              (retentionRate - RETENTION_TARGET).toFixed(2)
                          ),
            });

            for (const pair of eligiblePairs) {
                const executiveId = pair.executiveId;
                const executiveName =
                    pair.salesExecutive?.name || "Unassigned";

                if (!executiveMap.has(executiveId)) {
                    executiveMap.set(executiveId, {
                        salesExecutiveId:
                            pair.salesExecutive?.id || null,
                        salesExecutiveName: executiveName,
                        eligibleCustomerCount: 0,
                        retainedCustomerCount: 0,
                    });
                }

                executiveMap.get(executiveId)
                    .eligibleCustomerCount++;
            }

            for (const pair of retainedPairs) {
                const executiveId = pair.executiveId;

                executiveMap.get(executiveId)
                    .retainedCustomerCount++;

                customerDetails.push({
                    month,
                    company: {
                        id: pair.company.id,
                        code: pair.company.companyCode,
                        name: pair.company.companyName,
                    },
                    salesExecutive: pair.salesExecutive,
                    qualifyingService: {
                        id: pair.currentMonthService.serviceId,
                        serviceType:
                            pair.currentMonthService.serviceType,
                    },
                    operation: {
                        id: pair.currentMonthService.operationId,
                        reference:
                            pair.currentMonthService.operationReference,
                    },
                    retentionDate:
                        pair.currentMonthService.completedAt,
                });
            }
        }

        const monthly = Array.from(monthlyMap.values());

        const totalEligible = monthly.reduce(
            (sum, item) => sum + item.eligibleCustomerCount,
            0
        );

        const totalRetained = monthly.reduce(
            (sum, item) => sum + item.retainedCustomerCount,
            0
        );

        const overallRetentionRate = calculatePercentage(
            totalRetained,
            totalEligible
        );

        const salesExecutiveSummary =
            userRole === "SUPER_ADMIN"
                ? Array.from(executiveMap.values())
                      .map((item) => ({
                          ...item,
                          retentionRate: calculatePercentage(
                              item.retainedCustomerCount,
                              item.eligibleCustomerCount
                          ),
                      }))
                      .sort((a, b) =>
                          a.salesExecutiveName.localeCompare(
                              b.salesExecutiveName
                          )
                      )
                : [];

        return NextResponse.json({
            reportingBasis:
                "MONTHLY_EXISTING_CUSTOMER_RETENTION",

            filters: {
                from: formatMonth(fromMonth),
                to: formatMonth(toMonth),
            },

            kpiRules: {
                targetPercentage: RETENTION_TARGET,
                lookbackMonths: 12,
                qualifyingServiceStatus: "COMPLETED",
                minimumRevenue: "Greater than zero",
                archivedServicesExcluded: true,
                customerCountedOncePerSalesExecutive: true,
                attributionBasis:
                    "Historical operation salesExecutiveId",
            },

            summary: {
                eligibleCustomerCount: totalEligible,
                retainedCustomerCount: totalRetained,
                retentionRate: overallRetentionRate,
                targetPercentage: RETENTION_TARGET,
                variance:
                    overallRetentionRate === null
                        ? null
                        : Number(
                              (
                                  overallRetentionRate -
                                  RETENTION_TARGET
                              ).toFixed(2)
                          ),
            },

            monthly,

            salesExecutiveSummary,

            customers: customerDetails,
        });
    } catch (error) {
        console.error(
            "GET /api/reports/customer-retention error:",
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
                    "Failed to load Existing Customer Retention report.",
            },
            { status: 500 }
        );
    }
}
