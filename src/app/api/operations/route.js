
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
    prepareCargoPackages,
    persistCargoPackages,
} from "@/lib/cargoPackages";

const allowedRoles = ["SUPER_ADMIN", "OPERATIONS_SPECIALIST"];

const validServiceTypes = [
    "FCL",
    "LCL",
    "AIR_FREIGHT",
    "LAND_TRANSPORTATION",
    "CUSTOMS_CLEARANCE",
    "IOR",
];

const validOperationStatuses = [
    "OPEN",
    "IN_PROGRESS",
    "COMPLETED",
    "ON_HOLD",
    "CANCELLED",
];

const serviceTransportModes = {
    FCL: "SEA",
    LCL: "SEA",
    AIR_FREIGHT: "AIR",
    LAND_TRANSPORTATION: "LAND",
    CUSTOMS_CLEARANCE: "NOT_APPLICABLE",
    IOR: "NOT_APPLICABLE",
};

const validCurrencies = ["USD", "EUR", "EGP", "GBP", "AED", "SAR", "CNY"];
const validPackageTypes = [
    "CARTON",
    "PALLET",
    "CRATE",
    "DRUM",
    "OTHER",
];



const cargoServiceTypes = ["FCL", "LCL", "AIR_FREIGHT"];

function optionalText(value, fieldName, maxLength = 500) {
    if (value === undefined || value === null || value === "") return null;

    if (typeof value !== "string") {
        throw new Error(`${fieldName} must be text.`);
    }

    const trimmed = value.trim();

    if (trimmed.length > maxLength) {
        throw new Error(`${fieldName} cannot exceed ${maxLength} characters.`);
    }

    return trimmed || null;
}

function validDate(value, fieldName) {
    if (value === undefined || value === null || value === "") return null;

    if (typeof value !== "string") {
        throw new Error(`${fieldName} must be a valid date.`);
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        throw new Error(`${fieldName} must be a valid date.`);
    }

    return date;
}

function validAmount(value, fieldName) {
    if (value === undefined || value === null || value === "") return null;

    const amountString = String(value).trim();

    if (!/^\d+(\.\d{1,2})?$/.test(amountString)) {
        throw new Error(
            `${fieldName} must be a non-negative amount with up to 2 decimal places.`
        );
    }

    const amount = Number(amountString);

    if (!Number.isFinite(amount)) {
        throw new Error(`${fieldName} must be a valid amount.`);
    }

    return amount.toFixed(2);
}

async function prepareFinancialSnapshot({
    amount,
    recordedAt,
    currency,
    fieldName,
}) {
    if (amount === null) {
        return {
            recordedAt,
            exchangeRate: null,
            amountInUSD: null,
            appliedAt: null,
        };
    }

    if (!recordedAt) {
        throw new Error(
            `${fieldName} recording date is required when an amount is entered.`
        );
    }

    let exchangeRate;

    if (currency === "USD") {
        exchangeRate = 1;
    } else {
        const year = recordedAt.getUTCFullYear();
        const month = recordedAt.getUTCMonth() + 1;

        const monthlyRate = await prisma.monthlyExchangeRate.findUnique({
            where: {
                currency_year_month: {
                    currency,
                    year,
                    month,
                },
            },
            select: {
                rateToUSD: true,
            },
        });

        if (!monthlyRate) {
            throw new Error(
                `Missing exchange rate for ${currency} in ${year}-${String(month).padStart(2, "0")}. Please add the monthly exchange rate first.`
            );
        }

        exchangeRate = Number(monthlyRate.rateToUSD);
    }

    const amountInUSD = Number(
        (Number(amount) * exchangeRate).toFixed(2)
    );

    return {
        recordedAt,
        exchangeRate: exchangeRate.toFixed(8),
        amountInUSD: amountInUSD.toFixed(2),
        appliedAt: new Date(),
    };
}


function validMeasurement(value, fieldName, decimalPlaces = 3) {
    if (value === undefined || value === null || value === "") {
        return null;
    }

    const measurementString = String(value).trim();

    const pattern = new RegExp(
        `^\\d+(\\.\\d{1,${decimalPlaces}})?$`
    );

    if (!pattern.test(measurementString)) {
        throw new Error(
            `${fieldName} must be a non-negative number with up to ${decimalPlaces} decimal places.`
        );
    }

    const measurement = Number(measurementString);

    if (!Number.isFinite(measurement)) {
        throw new Error(`${fieldName} must be a valid number.`);
    }

    return measurement;
}

// Preserve the existing Operations frontend response format.
function presentOperation(operation) {
    const { company, ...rest } = operation;

    return {
        ...rest,
        customerId: operation.companyId,
        customer: company,
    };
}



// GET /api/operations
export async function GET(request) {
    request.headers.get("cookie");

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
                { error: "You are not authorized to view operations." },
                { status: 403 }
            );
        }

        const { searchParams } = new URL(request.url);

        const search = searchParams.get("search")?.trim() || "";
        const status = searchParams.get("status") || "";
        const serviceType = searchParams.get("serviceType") || "";
        const assignedToId = searchParams.get("assignedToId")?.trim() || "";

        const etdFrom = searchParams.get("etdFrom") || "";
        const etdTo = searchParams.get("etdTo") || "";
        const etaFrom = searchParams.get("etaFrom") || "";
        const etaTo = searchParams.get("etaTo") || "";

        const requestedPage = Number(searchParams.get("page") || 1);
        const requestedPageSize = Number(searchParams.get("pageSize") || 25);

        // Sorting parameters
        const sortBy = searchParams.get("sortBy") || "createdAt";
        const sortOrder = searchParams.get("sortOrder") || "desc";

        const allowedPageSizes = [25, 50, 100];
        const allowedSortFields = [
            "reference",
            "createdAt",
            "etd",
            "eta",
        ];

        if (
            !Number.isInteger(requestedPage) ||
            requestedPage < 1
        ) {
            return NextResponse.json(
                { error: "Invalid page number." },
                { status: 400 }
            );
        }

        if (!allowedPageSizes.includes(requestedPageSize)) {
            return NextResponse.json(
                { error: "Invalid page size. Use 25, 50, or 100." },
                { status: 400 }
            );
        }

        if (!allowedSortFields.includes(sortBy)) {
            return NextResponse.json(
                { error: "Invalid sorting field." },
                { status: 400 }
            );
        }

        if (!["asc", "desc"].includes(sortOrder)) {
            return NextResponse.json(
                { error: "Invalid sorting order. Use asc or desc." },
                { status: 400 }
            );
        }

        if (status && !validOperationStatuses.includes(status)) {
            return NextResponse.json(
                { error: "Invalid operation status filter." },
                { status: 400 }
            );
        }

        if (serviceType && !validServiceTypes.includes(serviceType)) {
            return NextResponse.json(
                { error: "Invalid service type filter." },
                { status: 400 }
            );
        }

        const employees = await prisma.user.findMany({
            where: {
                isActive: true,
                role: {
                    in: allowedRoles,
                },
            },
            select: {
                id: true,
                name: true,
            },
            orderBy: {
                name: "asc",
            },
        });

        if (
            assignedToId &&
            !employees.some((employee) => employee.id === assignedToId)
        ) {
            return NextResponse.json(
                { error: "Invalid or inactive assigned employee filter." },
                { status: 400 }
            );
        }

        function parseDateFilter(value, fieldName, endOfDay = false) {
            if (!value) return null;

            if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
                throw new Error(`${fieldName} must be a valid date.`);
            }

            const date = new Date(
                `${value}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}Z`
            );

            if (
                Number.isNaN(date.getTime()) ||
                date.toISOString().slice(0, 10) !== value
            ) {
                throw new Error(`${fieldName} must be a valid date.`);
            }

            return date;
        }

        let etdFromDate;
        let etdToDate;
        let etaFromDate;
        let etaToDate;

        try {
            etdFromDate = parseDateFilter(etdFrom, "ETD From");
            etdToDate = parseDateFilter(etdTo, "ETD To", true);
            etaFromDate = parseDateFilter(etaFrom, "ETA From");
            etaToDate = parseDateFilter(etaTo, "ETA To", true);

            if (etdFromDate && etdToDate && etdFromDate > etdToDate) {
                throw new Error("ETD From cannot be later than ETD To.");
            }

            if (etaFromDate && etaToDate && etaFromDate > etaToDate) {
                throw new Error("ETA From cannot be later than ETA To.");
            }
        } catch (validationError) {
            return NextResponse.json(
                { error: validationError.message },
                { status: 400 }
            );
        }

        const where = {
            ...(status ? { status } : {}),

            ...(serviceType ||
                assignedToId ||
                etdFromDate ||
                etdToDate ||
                etaFromDate ||
                etaToDate
                ? {
                    services: {
                        some: {
                            isArchived: false,

                            ...(serviceType ? { serviceType } : {}),
                            ...(assignedToId ? { assignedToId } : {}),

                            ...(etdFromDate || etdToDate
                                ? {
                                    etd: {
                                        ...(etdFromDate ? { gte: etdFromDate } : {}),
                                        ...(etdToDate ? { lte: etdToDate } : {}),
                                    },
                                }
                                : {}),

                            ...(etaFromDate || etaToDate
                                ? {
                                    eta: {
                                        ...(etaFromDate ? { gte: etaFromDate } : {}),
                                        ...(etaToDate ? { lte: etaToDate } : {}),
                                    },
                                }
                                : {}),
                        },
                    },
                }
                : {}),

            ...(search
                ? {
                    OR: [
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
                            services: {
                                some: {
                                    isArchived: false,
                                    OR: [
                                        {
                                            origin: {
                                                contains: search,
                                                mode: "insensitive",
                                            },
                                        },
                                        {
                                            destination: {
                                                contains: search,
                                                mode: "insensitive",
                                            },
                                        },
                                        {
                                            bookingNumber: {
                                                contains: search,
                                                mode: "insensitive",
                                            },
                                        },
                                        {
                                            containerNumber: {
                                                contains: search,
                                                mode: "insensitive",
                                            },
                                        },
                                    ],
                                },
                            },
                        },
                    ],
                }
                : {}),
        };

        // Count all matching operations before pagination.
        const total = await prisma.operation.count({ where });

        const totalPages = Math.ceil(total / requestedPageSize);

        const page = Math.min(
            requestedPage,
            Math.max(totalPages, 1)
        );

        const skip = (page - 1) * requestedPageSize;

        let orderedOperationIds = [];

        if (sortBy === "reference" || sortBy === "createdAt") {
            // Database-level sorting for reference and creation date.
            const orderBy =
                sortBy === "reference"
                    ? [
                        { reference: sortOrder },
                        { id: "asc" },
                    ]
                    : [
                        { createdAt: sortOrder },
                        { reference: "asc" },
                    ];

            const sortedOperations = await prisma.operation.findMany({
                where,
                select: {
                    id: true,
                },
                orderBy,
                skip,
                take: requestedPageSize,
            });

            orderedOperationIds = sortedOperations.map(
                (operation) => operation.id
            );
        } else {
            // Retrieve lightweight sorting data for all matching operations.
            const operationRows = await prisma.operation.findMany({
                where,
                select: {
                    id: true,
                    reference: true,
                },
            });

            if (operationRows.length > 0) {
                const operationIds = operationRows.map(
                    (operation) => operation.id
                );

                // Get the earliest non-null ETD or ETA from active services.
                const dateGroups = await prisma.operationService.groupBy({
                    by: ["operationId"],
                    where: {
                        operationId: {
                            in: operationIds,
                        },
                        isArchived: false,
                        [sortBy]: {
                            not: null,
                        },
                    },
                    _min: {
                        [sortBy]: true,
                    },
                });

                const dateByOperationId = new Map(
                    dateGroups.map((group) => [
                        group.operationId,
                        group._min[sortBy],
                    ])
                );

                operationRows.sort((a, b) => {
                    const dateA = dateByOperationId.get(a.id) || null;
                    const dateB = dateByOperationId.get(b.id) || null;

                    // Records without a date always appear last.
                    if (dateA === null && dateB !== null) return 1;
                    if (dateA !== null && dateB === null) return -1;

                    // If both dates are null, sort by reference.
                    if (dateA === null && dateB === null) {
                        return a.reference.localeCompare(b.reference);
                    }

                    const difference =
                        new Date(dateA).getTime() -
                        new Date(dateB).getTime();

                    if (difference !== 0) {
                        return sortOrder === "asc"
                            ? difference
                            : -difference;
                    }

                    // Stable tie-breaker for identical dates.
                    return a.reference.localeCompare(b.reference);
                });

                orderedOperationIds = operationRows
                    .slice(skip, skip + requestedPageSize)
                    .map((operation) => operation.id);
            }
        }

        // Retrieve full records only for the requested page.
        const operations = orderedOperationIds.length > 0
            ? await prisma.operation.findMany({
                where: {
                    id: {
                        in: orderedOperationIds,
                    },
                },
                include: {
                    company: {
                        select: {
                            id: true,
                            companyName: true,
                            country: true,
                        },
                    },
                    createdBy: {
                        select: {
                            id: true,
                            name: true,
                        },
                    },
                    services: {
                        where: {
                            isArchived: false,
                        },
                        include: {
                            assignedTo: {
                                select: {
                                    id: true,
                                    name: true,
                                },
                            },
                            statusHistory: {
                                orderBy: {
                                    changedAt: "desc",
                                },
                                take: 5,
                                include: {
                                    changedBy: {
                                        select: {
                                            id: true,
                                            name: true,
                                        },
                                    },
                                },
                            },
                        },
                        orderBy: {
                            createdAt: "asc",
                        },
                    },
                },
            })
            : [];

        // Preserve the exact order established before pagination.
        const operationOrder = new Map(
            orderedOperationIds.map((id, index) => [id, index])
        );

        operations.sort(
            (a, b) =>
                operationOrder.get(a.id) - operationOrder.get(b.id)
        );

        return NextResponse.json({
            operations: operations.map(presentOperation),
            employees,
            pagination: {
                page,
                pageSize: requestedPageSize,
                total,
                totalPages,
            },
        });
    } catch (error) {
        console.error("GET operations error:", error);

        return NextResponse.json(
            { error: "Failed to retrieve operations." },
            { status: 500 }
        );
    }
}


// POST /api/operations
export async function POST(request) {
    request.headers.get("cookie");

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
                { error: "You do not have permission to create operations." },
                { status: 403 }
            );
        }

        let body;

        try {
            body = await request.json();
        } catch {
            return NextResponse.json(
                { error: "Request body must contain valid JSON." },
                { status: 400 }
            );
        }

        if (!body || typeof body !== "object" || Array.isArray(body)) {
            return NextResponse.json(
                { error: "Invalid request body." },
                { status: 400 }
            );
        }

        const {
            customerId,
            salesExecutiveId,
            title,
            description,
            notes,
            services,
        } = body;

        if (
            typeof customerId !== "string" ||
            !customerId.trim() ||
            !Array.isArray(services) ||
            services.length === 0
        ) {
            return NextResponse.json(
                {
                    error:
                        "A valid customer and at least one service are required.",
                },
                { status: 400 }
            );
        }

        if (
            !services.every(
                (service) =>
                    service !== null &&
                    typeof service === "object" &&
                    !Array.isArray(service)
            )
        ) {
            return NextResponse.json(
                { error: "Every service must be a valid object." },
                { status: 400 }
            );
        }



        const company = await prisma.company.findFirst({
            where: {
                id: customerId.trim(),
                companyTypes: { has: "CUSTOMER" },
                isActive: true,
            },
            select: { id: true },
        });

        if (!company) {
            return NextResponse.json(
                { error: "Customer does not exist or is inactive." },
                { status: 400 }
            );
        }


        const normalizedSalesExecutiveId =
            typeof salesExecutiveId === "string"
                ? salesExecutiveId.trim()
                : "";

        if (!normalizedSalesExecutiveId) {
            return NextResponse.json(
                {
                    error: "Please select the responsible Sales Executive.",
                },
                { status: 400 }
            );
        }

        const validSalesAssignment =
            await prisma.customerSalesAssignment.findFirst({
                where: {
                    companyId: customerId.trim(),
                    salesExecutiveId: normalizedSalesExecutiveId,
                    unassignedAt: null,
                    salesExecutive: {
                        isActive: true,
                        role: "SALES_EXECUTIVE",
                    },
                },
                select: {
                    id: true,
                },
            });

        if (!validSalesAssignment) {
            return NextResponse.json(
                {
                    error:
                        "The selected Sales Executive is not actively assigned to this customer.",
                },
                { status: 400 }
            );
        }


        let serviceData;
        let preparedCargoByIndex;

        try {
            preparedCargoByIndex = [];

            serviceData = await Promise.all(
                services.map(async (service, index) => {
                    const serviceNumber = index + 1;

                    if (!validServiceTypes.includes(service.serviceType)) {
                        throw new Error(
                            `Service ${serviceNumber}: Invalid service type.`
                        );
                    }

                    const assignedToId = optionalText(
                        service.assignedToId,
                        `Service ${serviceNumber} assigned employee`,
                        100
                    );

                    const agentCompanyId = optionalText(
                        service.agentCompanyId,
                        `Service ${serviceNumber} registered Agent`,
                        100
                    );

                    const carrierCompanyId = optionalText(
                        service.carrierCompanyId,
                        `Service ${serviceNumber} registered Carrier`,
                        100
                    );

                    let grossWeightKg = null;
                    let volumeCbm = null;
                    let volumetricFactor = null;
                    let volumetricWeightKg = null;
                    let chargeableWeightKg = null;

                    const hasCargoPackages =
                        Object.prototype.hasOwnProperty.call(
                            service,
                            "cargoPackages"
                        );

                    if (hasCargoPackages) {
                        if (!Array.isArray(service.cargoPackages)) {
                            throw new Error(
                                `Service ${serviceNumber}: Cargo packages must be an array.`
                            );
                        }

                        if (cargoServiceTypes.includes(service.serviceType)) {
                            const preparedCargo = prepareCargoPackages({
                                serviceType: service.serviceType,
                                packages: service.cargoPackages,
                                volumetricFactor: service.volumetricFactor,
                            });

                            preparedCargoByIndex[index] = preparedCargo;

                            grossWeightKg =
                                preparedCargo.totals.grossWeightKg;
                            volumeCbm =
                                preparedCargo.totals.volumeCbm;
                            volumetricFactor =
                                preparedCargo.totals.volumetricFactor;
                            volumetricWeightKg =
                                preparedCargo.totals.volumetricWeightKg;
                            chargeableWeightKg =
                                preparedCargo.totals.chargeableWeightKg;
                        } else {
                            if (service.cargoPackages.length > 0) {
                                throw new Error(
                                    `Service ${serviceNumber}: Cargo packages are not supported for this service type.`
                                );
                            }
                        }

                    } else {
                        // Legacy aggregate measurements are supported only
                        // for FCL, LCL, and Air Freight.
                        if (cargoServiceTypes.includes(service.serviceType)) {
                            grossWeightKg = validMeasurement(
                                service.grossWeightKg,
                                `Service ${serviceNumber} gross weight`,
                                3
                            );

                            volumeCbm = validMeasurement(
                                service.volumeCbm,
                                `Service ${serviceNumber} volume`,
                                4
                            );
                        } else {
                            const hasLegacyMeasurements =
                                service.grossWeightKg !== undefined &&
                                service.grossWeightKg !== null &&
                                service.grossWeightKg !== "" ||
                                service.volumeCbm !== undefined &&
                                service.volumeCbm !== null &&
                                service.volumeCbm !== "";

                            if (hasLegacyMeasurements) {
                                throw new Error(
                                    `Service ${serviceNumber}: Cargo measurements are not supported for this service type.`
                                );
                            }
                        }


                        if (
                            grossWeightKg !== null &&
                            grossWeightKg > 999999999.999
                        ) {
                            throw new Error(
                                `Service ${serviceNumber}: Gross weight exceeds the maximum supported value.`
                            );
                        }

                        if (
                            volumeCbm !== null &&
                            volumeCbm > 99999999.9999
                        ) {
                            throw new Error(
                                `Service ${serviceNumber}: Volume exceeds the maximum supported value.`
                            );
                        }

                        if (service.serviceType === "AIR_FREIGHT") {
                            volumetricFactor = validMeasurement(
                                service.volumetricFactor === undefined ||
                                    service.volumetricFactor === null ||
                                    service.volumetricFactor === ""
                                    ? 167
                                    : service.volumetricFactor,
                                `Service ${serviceNumber} volumetric factor`,
                                2
                            );

                            if (
                                volumetricFactor === null ||
                                volumetricFactor <= 0 ||
                                volumetricFactor > 999999.99
                            ) {
                                throw new Error(
                                    `Service ${serviceNumber}: Volumetric factor must be positive and within the supported limit.`
                                );
                            }

                            if (volumeCbm !== null) {
                                volumetricWeightKg = Number(
                                    (volumeCbm * volumetricFactor).toFixed(3)
                                );

                                if (
                                    !Number.isFinite(volumetricWeightKg) ||
                                    volumetricWeightKg > 999999999.999
                                ) {
                                    throw new Error(
                                        `Service ${serviceNumber}: Calculated volumetric weight exceeds the maximum supported value.`
                                    );
                                }
                            }

                            if (
                                grossWeightKg !== null ||
                                volumetricWeightKg !== null
                            ) {
                                chargeableWeightKg = Number(
                                    Math.max(
                                        grossWeightKg || 0,
                                        volumetricWeightKg || 0
                                    ).toFixed(3)
                                );
                            }
                        }
                    }

                    const etd = validDate(
                        service.etd,
                        `Service ${serviceNumber} ETD`
                    );

                    const eta = validDate(
                        service.eta,
                        `Service ${serviceNumber} ETA`
                    );

                    if (etd && eta && eta < etd) {
                        throw new Error(
                            `Service ${serviceNumber}: ETA cannot be earlier than ETD.`
                        );
                    }

                    const currency =
                        typeof service.currency === "string" &&
                            service.currency.trim()
                            ? service.currency.trim().toUpperCase()
                            : "USD";

                    if (!validCurrencies.includes(currency)) {
                        throw new Error(
                            `Service ${serviceNumber}: Unsupported currency "${currency}".`
                        );
                    }

                    const revenueAmount = validAmount(
                        service.revenue,
                        `Service ${serviceNumber} revenue`
                    );

                    const costAmount = validAmount(
                        service.cost,
                        `Service ${serviceNumber} cost`
                    );

                    const revenueRecordedAt = validDate(
                        service.revenueRecordedAt,
                        `Service ${serviceNumber} revenue recording date`
                    );

                    const costRecordedAt = validDate(
                        service.costRecordedAt,
                        `Service ${serviceNumber} cost recording date`
                    );

                    const revenueSnapshot = await prepareFinancialSnapshot({
                        amount: revenueAmount,
                        recordedAt: revenueRecordedAt,
                        currency,
                        fieldName: `Service ${serviceNumber} revenue`,
                    });

                    const costSnapshot = await prepareFinancialSnapshot({
                        amount: costAmount,
                        recordedAt: costRecordedAt,
                        currency,
                        fieldName: `Service ${serviceNumber} cost`,
                    });

                    return {
                        serviceType: service.serviceType,
                        transportMode:
                            serviceTransportModes[service.serviceType],
                        status: "PENDING",
                        assignedToId,
                        agentCompanyId,
                        carrierCompanyId,

                        grossWeightKg,
                        volumeCbm,
                        volumetricFactor,
                        volumetricWeightKg,
                        chargeableWeightKg,

                        origin: optionalText(
                            service.origin,
                            `Service ${serviceNumber} origin`,
                            255
                        ),

                        destination: optionalText(
                            service.destination,
                            `Service ${serviceNumber} destination`,
                            255
                        ),

                        carrier: optionalText(
                            service.carrier,
                            `Service ${serviceNumber} carrier`,
                            255
                        ),

                        agent: optionalText(
                            service.agent,
                            `Service ${serviceNumber} agent`,
                            255
                        ),

                        bookingNumber: optionalText(
                            service.bookingNumber,
                            `Service ${serviceNumber} booking number`,
                            100
                        ),

                        containerNumber: optionalText(
                            service.containerNumber,
                            `Service ${serviceNumber} container number`,
                            100
                        ),

                        etd,
                        eta,

                        revenue: revenueAmount,
                        revenueRecordedAt: revenueSnapshot.recordedAt,
                        revenueExchangeRate: revenueSnapshot.exchangeRate,
                        revenueInUSD: revenueSnapshot.amountInUSD,
                        revenueExchangeRateAppliedAt: revenueSnapshot.appliedAt,

                        cost: costAmount,
                        costRecordedAt: costSnapshot.recordedAt,
                        costExchangeRate: costSnapshot.exchangeRate,
                        costInUSD: costSnapshot.amountInUSD,
                        costExchangeRateAppliedAt: costSnapshot.appliedAt,

                        currency,

                        notes: optionalText(
                            service.notes,
                            `Service ${serviceNumber} notes`,
                            2000
                        ),

                        statusHistory: {
                            create: {
                                status: "PENDING",
                                note: "Service created.",
                                changedById: session.user.id,
                            },
                        },
                    };
                })
            );

        } catch (validationError) {
            return NextResponse.json(
                { error: validationError.message },
                { status: 400 }
            );
        }

        const assignedIds = [
            ...new Set(
                serviceData
                    .map((service) => service.assignedToId)
                    .filter(Boolean)
            ),
        ];

        if (assignedIds.length > 0) {
            const activeUsers = await prisma.user.findMany({
                where: {
                    id: { in: assignedIds },
                    isActive: true,
                    role: {
                        in: ["SUPER_ADMIN", "OPERATIONS_SPECIALIST"],
                    },
                },
                select: { id: true },
            });

            if (activeUsers.length !== assignedIds.length) {
                return NextResponse.json(
                    {
                        error:
                            "One or more assigned employees are invalid, inactive, or not eligible for operational assignments.",
                    },
                    { status: 400 }
                );
            }
        }

        const agentCompanyIds = [
            ...new Set(
                serviceData
                    .map((service) => service.agentCompanyId)
                    .filter(Boolean)
            ),
        ];

        const carrierCompanyIds = [
            ...new Set(
                serviceData
                    .map((service) => service.carrierCompanyId)
                    .filter(Boolean)
            ),
        ];

        if (carrierCompanyIds.length > 0) {
            const validCarriers = await prisma.company.findMany({
                where: {
                    id: { in: carrierCompanyIds },
                    isActive: true,
                    companyTypes: { has: "CARRIER" },
                },
                select: { id: true },
            });

            if (validCarriers.length !== carrierCompanyIds.length) {
                return NextResponse.json(
                    {
                        error:
                            "One or more registered Carriers are invalid, inactive, or not classified as Carriers.",
                    },
                    { status: 400 }
                );
            }
        }

        if (agentCompanyIds.length > 0) {
            const validAgents = await prisma.company.findMany({
                where: {
                    id: { in: agentCompanyIds },
                    isActive: true,
                    companyTypes: { has: "AGENT" },
                },
                select: { id: true },
            });

            if (validAgents.length !== agentCompanyIds.length) {
                return NextResponse.json(
                    {
                        error:
                            "One or more registered Agents are invalid, inactive, or not classified as Agents.",
                    },
                    { status: 400 }
                );
            }
        }

        const operation = await prisma.$transaction(
            async (tx) => {
                const createdOperation = await tx.operation.create({
                    data: {
                        companyId: customerId.trim(),
                        createdById: session.user.id,
                        salesExecutiveId: normalizedSalesExecutiveId,
                        title: optionalText(
                            title,
                            "Operation title",
                            255
                        ),

                        description: optionalText(
                            description,
                            "Operation description",
                            2000
                        ),
                        notes: optionalText(
                            notes,
                            "Operation notes",
                            5000
                        ),
                        status: "OPEN",
                    },
                    select: { id: true },
                });

                for (let index = 0; index < serviceData.length; index++) {
                    const createdService =
                        await tx.operationService.create({
                            data: {
                                ...serviceData[index],
                                operationId: createdOperation.id,
                            },
                            select: { id: true },
                        });

                    const preparedCargo = preparedCargoByIndex[index];

                    if (preparedCargo) {
                        await persistCargoPackages(
                            tx,
                            createdService.id,
                            preparedCargo
                        );
                    }
                }

                return tx.operation.findUnique({
                    where: { id: createdOperation.id },
                    include: {
                        company: {
                            select: {
                                id: true,
                                companyName: true,
                            },
                        },
                        createdBy: {
                            select: {
                                id: true,
                                name: true,
                            },
                        },
                        services: {
                            include: {
                                assignedTo: {
                                    select: {
                                        id: true,
                                        name: true,
                                    },
                                },
                                statusHistory: true,
                                cargoPackages: {
                                    orderBy: {
                                        createdAt: "asc",
                                    },
                                },
                            },
                            orderBy: {
                                createdAt: "asc",
                            },
                        },
                    },
                });
            },
            {
                maxWait: 10000,
                timeout: 15000,
            }
        );

        return NextResponse.json(
            {
                message: "Operation created successfully.",
                operation: presentOperation(operation),
            },
            { status: 201 }
        );
    } catch (error) {
        console.error("POST operations error:", error);

        if (error.code === "P2002") {
            return NextResponse.json(
                { error: "A record with this unique value already exists." },
                { status: 409 }
            );
        }

        return NextResponse.json(
            { error: "Failed to create operation." },
            { status: 500 }
        );
    }
}
