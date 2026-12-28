
import { NextResponse, connection } from "next/server";
import { requireApiUser } from "@/lib/apiAuth";
import { prisma } from "@/lib/prisma";

const ALLOWED_ROLES = [
    "SUPER_ADMIN",
    "OPERATIONS_SPECIALIST",
];

const OPERATION_STATUSES = [
    "OPEN",
    "IN_PROGRESS",
    "ON_HOLD",
    "COMPLETED",
    "CANCELLED",
];

const SERVICE_STATUSES = [
    "PENDING",
    "BOOKED",
    "IN_PROGRESS",
    "ARRIVED",
    "CUSTOMS_CLEARANCE",
    "OUT_FOR_DELIVERY",
    "COMPLETED",
    "ON_HOLD",
    "CANCELLED",
];

const SERVICE_TYPES = [
    "FCL",
    "LCL",
    "AIR_FREIGHT",
    "LAND_TRANSPORTATION",
    "CUSTOMS_CLEARANCE",
    "IOR",
];

const DEPARTURE_PENDING_STATUSES = [
    "PENDING",
    "BOOKED",
];

const ARRIVAL_PENDING_STATUSES = [
    "PENDING",
    "BOOKED",
    "IN_PROGRESS",
    "ON_HOLD",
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

function countBy(items, field) {
    const counts = new Map();

    for (const item of items) {
        const value = item[field];

        counts.set(value, (counts.get(value) || 0) + 1);
    }

    return Array.from(counts.entries())
        .map(([value, count]) => ({
            [field]: value,
            count,
        }))
        .sort((a, b) => a[field].localeCompare(b[field]));
}

function buildSALCategorySummary(cases, now) {
    const categories = [
        "AIR_FREIGHT",
        "SEA_FREIGHT",
        "INLAND_TRANSPORTATION",
        "CUSTOMS_CLEARANCE",
        "IOR",
    ];

    const summaries = categories.map((category) => {
        const categoryCases = cases.filter(
            (item) => item.serviceCategory === category
        );

        const approvedExclusions = categoryCases.filter(
            (item) =>
                item.status === "EXCEPTION_APPROVED" &&
                item.exceptionApprovedAt
        ).length;

        const notApplicable = categoryCases.filter(
            (item) =>
                item.serviceCategory === "IOR" ||
                item.clockType === "NOT_APPLICABLE"
        ).length;

        let achieved = 0;
        let breached = 0;
        let pendingNotYetDue = 0;
        let pendingOverdue = 0;
        let missingDeadline = 0;

        for (const item of categoryCases) {
            const isApprovedExclusion =
                item.status === "EXCEPTION_APPROVED" &&
                item.exceptionApprovedAt;

            const isNotApplicable =
                item.serviceCategory === "IOR" ||
                item.clockType === "NOT_APPLICABLE";

            if (isApprovedExclusion || isNotApplicable) {
                continue;
            }

            if (!item.deadlineAt) {
                missingDeadline++;
                continue;
            }

            if (item.deliveredAt) {
                if (item.deliveredAt <= item.deadlineAt) {
                    achieved++;
                } else {
                    breached++;
                }

                continue;
            }

            if (item.deadlineAt < now) {
                breached++;
                pendingOverdue++;
            } else {
                pendingNotYetDue++;
            }
        }

        const denominator = achieved + breached;

        return {
            serviceCategory: category,
            totalCases: categoryCases.length,
            slaEligibleCases: denominator,
            slaAchieved: achieved,
            slaBreached: breached,
            pendingNotYetDue,
            pendingOverdue,
            approvedExclusions,
            notApplicable,
            missingDeadline,
            achievementRate:
                denominator > 0
                    ? Number(
                        ((achieved / denominator) * 100).toFixed(2)
                    )
                    : null,
        };
    });

    const scoredCategories = summaries.filter(
        (item) => item.serviceCategory !== "IOR"
    );

    const totals = scoredCategories.reduce(
        (result, item) => ({
            totalCases: result.totalCases + item.totalCases,
            slaEligibleCases:
                result.slaEligibleCases + item.slaEligibleCases,
            slaAchieved: result.slaAchieved + item.slaAchieved,
            slaBreached: result.slaBreached + item.slaBreached,
            pendingNotYetDue:
                result.pendingNotYetDue + item.pendingNotYetDue,
            pendingOverdue:
                result.pendingOverdue + item.pendingOverdue,
            approvedExclusions:
                result.approvedExclusions + item.approvedExclusions,
            missingDeadline:
                result.missingDeadline + item.missingDeadline,
        }),
        {
            totalCases: 0,
            slaEligibleCases: 0,
            slaAchieved: 0,
            slaBreached: 0,
            pendingNotYetDue: 0,
            pendingOverdue: 0,
            approvedExclusions: 0,
            missingDeadline: 0,
        }
    );

    return {
        targetAchievementRate: 95,
        overall: {
            ...totals,
            achievementRate:
                totals.slaEligibleCases > 0
                    ? Number(
                        (
                            (totals.slaAchieved /
                                totals.slaEligibleCases) *
                            100
                        ).toFixed(2)
                    )
                    : null,
        },
        byServiceCategory: summaries,
    };
}

export async function GET(request) {
    await connection();

    try {
        const { user, response } = await requireApiUser();

        if (response) return response;

        if (!ALLOWED_ROLES.includes(user.role)) {
            return NextResponse.json(
                {
                    message:
                        "You do not have permission to access this report.",
                },
                { status: 403 }
            );
        }

        const { searchParams } = new URL(request.url);

        const today = new Date();

        const defaultFrom = new Date(
            Date.UTC(
                today.getUTCFullYear(),
                today.getUTCMonth(),
                1
            )
        );

        const defaultTo = new Date(
            Date.UTC(
                today.getUTCFullYear(),
                today.getUTCMonth() + 1,
                0
            )
        );

        const from =
            parseDate(searchParams.get("from"), "from") ||
            defaultFrom;

        const toInput =
            parseDate(searchParams.get("to"), "to") ||
            defaultTo;

        if (from > toInput) {
            return NextResponse.json(
                {
                    message:
                        "The start date cannot be after the end date.",
                },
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

        const activeOperationWhere = {
            status: {
                not: "CANCELLED",
            },
        };

        const activeServiceWhere = {
            isArchived: false,
            status: {
                notIn: ["COMPLETED", "CANCELLED"],
            },
            operation: activeOperationWhere,
        };

        // --------------------------------------------------
        // 1. CURRENT OPERATION STATUS
        // --------------------------------------------------

        const operationStatusGroups =
            await prisma.operation.groupBy({
                by: ["status"],
                _count: {
                    _all: true,
                },
            });

        const operationStatusDistribution =
            OPERATION_STATUSES.map((status) => ({
                status,
                count:
                    operationStatusGroups.find(
                        (item) => item.status === status
                    )?._count._all || 0,
            }));

        const totalOperations =
            operationStatusDistribution.reduce(
                (sum, item) => sum + item.count,
                0
            );

        const activeOperations =
            operationStatusDistribution
                .filter((item) =>
                    ["OPEN", "IN_PROGRESS", "ON_HOLD"].includes(
                        item.status
                    )
                )
                .reduce((sum, item) => sum + item.count, 0);

        // --------------------------------------------------
        // 2. CURRENT SERVICE STATUS AND TYPE DISTRIBUTION
        // --------------------------------------------------

        const serviceStatusGroups =
            await prisma.operationService.groupBy({
                by: ["status"],
                where: {
                    isArchived: false,
                    operation: activeOperationWhere,
                },
                _count: {
                    _all: true,
                },
            });

        const serviceTypeGroups =
            await prisma.operationService.groupBy({
                by: ["serviceType"],
                where: {
                    isArchived: false,
                    operation: activeOperationWhere,
                },
                _count: {
                    _all: true,
                },
            });

        const serviceStatusDistribution =
            SERVICE_STATUSES.map((status) => ({
                status,
                count:
                    serviceStatusGroups.find(
                        (item) => item.status === status
                    )?._count._all || 0,
            }));

        const serviceTypeDistribution =
            SERVICE_TYPES.map((serviceType) => ({
                serviceType,
                count:
                    serviceTypeGroups.find(
                        (item) => item.serviceType === serviceType
                    )?._count._all || 0,
            }));

        const totalActiveServices =
            serviceStatusDistribution.reduce(
                (sum, item) => sum + item.count,
                0
            );

        // --------------------------------------------------
        // 3. PERIOD ACTIVITY
        // --------------------------------------------------

        const [
            operationsOpened,
            servicesCreated,
        ] = await Promise.all([
            prisma.operation.count({
                where: {
                    createdAt: dateRange,
                },
            }),

            prisma.operationService.count({
                where: {
                    createdAt: dateRange,
                    isArchived: false,
                    operation: activeOperationWhere,
                },
            }),
        ]);

        // --------------------------------------------------
        // 4. SHIPMENT MONITORING
        // --------------------------------------------------

        const shipmentServices =
            await prisma.operationService.findMany({
                where: {
                    ...activeServiceWhere,
                    OR: [
                        { etd: { not: null } },
                        { eta: { not: null } },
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
            });

        const overdueDepartures = shipmentServices.filter(
            (service) =>
                service.etd &&
                service.etd < now &&
                DEPARTURE_PENDING_STATUSES.includes(service.status)
        );

        const overdueArrivals = shipmentServices.filter(
            (service) =>
                service.eta &&
                service.eta < now &&
                ARRIVAL_PENDING_STATUSES.includes(service.status)
        );

        const upcomingDepartures = shipmentServices.filter(
            (service) =>
                service.etd &&
                service.etd >= now
        );

        const upcomingArrivals = shipmentServices.filter(
            (service) =>
                service.eta &&
                service.eta >= now
        );

        // --------------------------------------------------
        // 5. OPERATIONS WORKLOAD
        // --------------------------------------------------

        const assignedServices =
            await prisma.operationService.findMany({
                where: {
                    ...activeServiceWhere,
                    assignedToId: {
                        not: null,
                    },
                },

                select: {
                    id: true,
                    operationId: true,
                    assignedToId: true,
                    assignedTo: {
                        select: {
                            id: true,
                            name: true,
                            role: true,
                            isActive: true,
                        },
                    },
                },
            });

        const workloadMap = new Map();

        for (const service of assignedServices) {
            const assignedUser = service.assignedTo;

            if (!assignedUser || !assignedUser.isActive) continue;

            if (
                ![
                    "OPERATIONS_MANAGER",
                    "OPERATIONS_SPECIALIST",
                ].includes(assignedUser.role)
            ) {
                continue;
            }

            if (!workloadMap.has(assignedUser.id)) {
                workloadMap.set(assignedUser.id, {
                    userId: assignedUser.id,
                    name: assignedUser.name,
                    role: assignedUser.role,
                    assignedServices: 0,
                    operationIds: new Set(),
                });
            }

            const entry = workloadMap.get(assignedUser.id);

            entry.assignedServices++;
            entry.operationIds.add(service.operationId);
        }

        const operationsWorkload = Array.from(
            workloadMap.values()
        )
            .map((item) => ({
                userId: item.userId,
                name: item.name,
                role: item.role,
                assignedServices: item.assignedServices,
                assignedOperations: item.operationIds.size,
            }))
            .sort(
                (a, b) =>
                    b.assignedServices - a.assignedServices
            );

        const unassignedServices = await prisma.operationService.count({
            where: {
                ...activeServiceWhere,
                assignedToId: null,
            },
        });

        const assignedToOtherRoles = assignedServices.filter(
            (service) =>
                service.assignedTo &&
                service.assignedTo.isActive &&
                ![
                    "OPERATIONS_MANAGER",
                    "OPERATIONS_SPECIALIST",
                ].includes(service.assignedTo.role)
        ).length;

        // --------------------------------------------------
        // 6. SAL / SERVICE LEVEL AGREEMENT REPORT
        // --------------------------------------------------

        const salCases = await prisma.sALCase.findMany({
            where: {
                completeReceivedAt: dateRange,
            },

            select: {
                id: true,
                serviceCategory: true,
                clockType: true,
                status: true,
                deadlineAt: true,
                deliveredAt: true,
                exceptionApprovedAt: true,
            },
        });

        const salSummary = buildSALCategorySummary(
            salCases,
            now
        );

        // --------------------------------------------------
        // 7. RESPONSE
        // --------------------------------------------------

        return NextResponse.json({
            timezone: "UTC",

            filters: {
                from: from.toISOString().slice(0, 10),
                to: toInput.toISOString().slice(0, 10),
            },

            snapshot: {
                operations: {
                    total: totalOperations,
                    active: activeOperations,
                    completed:
                        operationStatusDistribution.find(
                            (item) => item.status === "COMPLETED"
                        )?.count || 0,
                    cancelled:
                        operationStatusDistribution.find(
                            (item) => item.status === "CANCELLED"
                        )?.count || 0,
                    statusDistribution:
                        operationStatusDistribution,
                },

                services: {
                    total: totalActiveServices,
                    statusDistribution:
                        serviceStatusDistribution,
                    typeDistribution:
                        serviceTypeDistribution,
                },

                workload: {
                    assignedServices: assignedServices.length,
                    unassignedServices,
                    teamMembers: operationsWorkload,
                    assignedToOtherRoles,
                },

                shipmentMonitoring: {
                    upcomingDepartures:
                        upcomingDepartures.length,
                    upcomingArrivals:
                        upcomingArrivals.length,
                    overdueDepartures:
                        overdueDepartures.length,
                    overdueArrivals:
                        overdueArrivals.length,

                    upcomingDepartureServices:
                        upcomingDepartures,
                    upcomingArrivalServices:
                        upcomingArrivals,
                    overdueDepartureServices:
                        overdueDepartures,
                    overdueArrivalServices:
                        overdueArrivals,
                },

                sal: salSummary,
            },

            period: {
                operationsOpened,
                servicesCreated,
            },
        });
    } catch (error) {
        console.error(
            "GET /api/reports/operations error:",
            error
        );

        return NextResponse.json(
            {
                message:
                    error.message ||
                    "Failed to load Operations Report.",
            },
            { status: 500 }
        );
    }
}
