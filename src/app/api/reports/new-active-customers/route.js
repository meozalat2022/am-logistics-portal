
import { NextResponse, connection } from "next/server";
import { requireApiUser } from "@/lib/apiAuth";
import { prisma } from "@/lib/prisma";

const allowedRoles = [
    "SUPER_ADMIN",
    "SALES_EXECUTIVE",
];

const MONTHLY_TARGET = 5;
const KPI_START_MONTH = "2027-01";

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

function isWithinRange(date, from, toExclusive) {
    return (
        (!from || date >= from) &&
        (!toExclusive || date < toExclusive)
    );
}

function getMonthEntry(map, month) {
    if (!map.has(month)) {
        map.set(month, {
            month,
            newActiveCustomerCount: 0,
        });
    }

    return map.get(month);
}

function getMonthsInRange(from, to) {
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
        months.push(current.toISOString().slice(0, 7));
        current.setUTCMonth(current.getUTCMonth() + 1);
    }

    return months;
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
            ? new Date(
                toInput.getTime() + 24 * 60 * 60 * 1000
            )
            : null;

        /*
         * IMPORTANT:
         * Retrieve the complete qualifying service history first.
         * We must identify each customer's first qualifying service
         * globally before applying date filters or Sales Executive
         * visibility restrictions.
         *
         * This prevents an existing customer from being counted again
         * when assigned to another Sales Executive.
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
                        },
                    },
                },

                select: {
                    id: true,
                    serviceType: true,
                    createdAt: true,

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

                orderBy: [
                    {
                        createdAt: "asc",
                    },
                    {
                        id: "asc",
                    },
                ],
            });

        /*
         * Determine the earliest qualifying service for each customer.
         * The first completed-service history timestamp is the
         * qualification date.
         */
        const firstQualifyingServiceByCustomer = new Map();

        for (const service of qualifyingServices) {
            const completionHistory =
                service.statusHistory?.[0];

            if (!completionHistory?.changedAt) {
                continue;
            }

            const qualificationDate =
                new Date(completionHistory.changedAt);

            const company = service.operation.company;
            const existing =
                firstQualifyingServiceByCustomer.get(company.id);

            const candidate = {
                serviceId: service.id,
                serviceType: service.serviceType,
                operationId: service.operation.id,
                operationReference:
                    service.operation.reference,
                qualificationDate,
                company,
                salesExecutive:
                    service.operation.salesExecutive,
            };

            if (!existing) {
                firstQualifyingServiceByCustomer.set(
                    company.id,
                    candidate
                );
                continue;
            }

            const existingTime =
                existing.qualificationDate.getTime();

            const candidateTime =
                qualificationDate.getTime();

            // Earliest completion wins.
            // Service ID provides deterministic tie-breaking.
            if (
                candidateTime < existingTime ||
                (
                    candidateTime === existingTime &&
                    candidate.serviceId.localeCompare(
                        existing.serviceId
                    ) < 0
                )
            ) {
                firstQualifyingServiceByCustomer.set(
                    company.id,
                    candidate
                );
            }
        }

        /*
         * Apply date range and individual Sales Executive visibility
         * only after identifying the customer's first qualifying
         * service across all historical records.
         */
        const customers = Array.from(
            firstQualifyingServiceByCustomer.values()
        )
            .filter((customer) => {
                if (
                    userRole === "SALES_EXECUTIVE" &&
                    customer.salesExecutive?.id !== user.id
                ) {
                    return false;
                }

                return isWithinRange(
                    customer.qualificationDate,
                    from,
                    toExclusive
                );
            })
            .sort(
                (a, b) =>
                    a.qualificationDate - b.qualificationDate
            );

        const monthlyMap = new Map();
        const salesExecutiveMap = new Map();

        for (const customer of customers) {
            const month = formatMonth(
                customer.qualificationDate
            );

            const monthEntry = getMonthEntry(
                monthlyMap,
                month
            );

            monthEntry.newActiveCustomerCount++;

            const executiveId =
                customer.salesExecutive?.id || "UNASSIGNED";

            const executiveName =
                customer.salesExecutive?.name ||
                "Unassigned";

            if (!salesExecutiveMap.has(executiveId)) {
                salesExecutiveMap.set(executiveId, {
                    salesExecutiveId:
                        customer.salesExecutive?.id || null,
                    salesExecutiveName: executiveName,
                    newActiveCustomerCount: 0,
                });
            }

            salesExecutiveMap.get(
                executiveId
            ).newActiveCustomerCount++;
        }

        // Include every month in an explicitly selected date range,
        // including months with zero qualifying customers.
        if (from && toInput) {
            const selectedMonths = getMonthsInRange(
                from,
                toInput
            );

            for (const month of selectedMonths) {
                getMonthEntry(monthlyMap, month);
            }
        }

        const monthly = Array.from(monthlyMap.values())
            .sort((a, b) =>
                a.month.localeCompare(b.month)
            )
            .map((item) => {
                const targetApplicable =
                    item.month >= KPI_START_MONTH;

                return {
                    month: item.month,
                    newActiveCustomerCount:
                        item.newActiveCustomerCount,
                    monthlyTarget: targetApplicable
                        ? MONTHLY_TARGET
                        : null,
                    achievementPercentage:
                        targetApplicable
                            ? Number(
                                (
                                    item.newActiveCustomerCount /
                                    MONTHLY_TARGET
                                ) * 100
                            ).toFixed(2)
                            : null,
                };
            });

        const customerDetails = customers.map(
            (customer) => ({
                company: {
                    id: customer.company.id,
                    code: customer.company.companyCode,
                    name: customer.company.companyName,
                },

                qualificationDate:
                    customer.qualificationDate,

                qualificationMonth: formatMonth(
                    customer.qualificationDate
                ),

                qualifyingService: {
                    id: customer.serviceId,
                    serviceType: customer.serviceType,
                },

                operation: {
                    id: customer.operationId,
                    reference: customer.operationReference,
                },

                salesExecutive: customer.salesExecutive,
            })
        );

        return NextResponse.json({
            reportingBasis:
                "FIRST_COMPLETED_REVENUE_GENERATING_SERVICE",

            filters: {
                from: from
                    ? from.toISOString().slice(0, 10)
                    : null,
                to: toInput
                    ? toInput.toISOString().slice(0, 10)
                    : null,
            },

            kpiRules: {
                monthlyTarget: MONTHLY_TARGET,
                targetStartMonth: KPI_START_MONTH,
                qualificationServiceStatus: "COMPLETED",
                minimumRevenue: "Greater than zero",
                archivedServicesExcluded: true,
                customerCountedOnce: true,
                attributionBasis:
                    "Historical operation salesExecutiveId",
            },

            summary: {
                newActiveCustomerCount: customers.length,
                monthlyTarget: MONTHLY_TARGET,
                targetApplicable: (
                    toInput
                        ? toInput >= new Date(`${KPI_START_MONTH}-01T00:00:00.000Z`)
                        : from
                            ? from >= new Date(`${KPI_START_MONTH}-01T00:00:00.000Z`) ||
                              new Date() >= new Date(`${KPI_START_MONTH}-01T00:00:00.000Z`)
                            : new Date() >= new Date(`${KPI_START_MONTH}-01T00:00:00.000Z`)
                ),
            },

            monthly,

            salesExecutiveSummary:
                userRole === "SUPER_ADMIN"
                    ? Array.from(
                        salesExecutiveMap.values()
                    ).sort((a, b) =>
                        a.salesExecutiveName.localeCompare(
                            b.salesExecutiveName
                        )
                    )
                    : [],

            customers: customerDetails,
        });
    } catch (error) {
        console.error(
            "GET /api/reports/new-active-customers error:",
            error
        );

        return NextResponse.json(
            {
                message:
                    error.message ||
                    "Failed to load New Active Customers report.",
            },
            { status: 500 }
        );
    }
}
