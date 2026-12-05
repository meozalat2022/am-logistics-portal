
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";


const allowedRoles = [
    "SUPER_ADMIN",
    "OPERATIONS_SPECIALIST",
];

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



function optionalText(value, fieldName, maxLength = 500) {
    if (value === undefined || value === null || value === "") {
        return null;
    }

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
    if (value === undefined || value === null || value === "") {
        return null;
    }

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
    if (value === undefined || value === null || value === "") {
        return null;
    }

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

// GET /api/operations
export async function GET(request) {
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

        const where = {
            ...(status ? { status } : {}),
            ...(serviceType
                ? {
                    services: {
                        some: {
                            serviceType,
                            isArchived: false,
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
                            customer: {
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

        const operations = await prisma.operation.findMany({
            where,
            include: {
                customer: {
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
                            orderBy: { changedAt: "desc" },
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
                    orderBy: { createdAt: "asc" },
                },
            },
            orderBy: { createdAt: "desc" },
        });

        return NextResponse.json({ operations });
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
            reference,
            customerId,
            title,
            description,
            notes,
            services,
        } = body;

        if (
            typeof reference !== "string" ||
            !reference.trim() ||
            typeof customerId !== "string" ||
            !customerId.trim() ||
            !Array.isArray(services) ||
            services.length === 0
        ) {
            return NextResponse.json(
                {
                    error: "A valid reference, customer, and at least one service are required.",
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

        if (reference.trim().length > 50) {
            return NextResponse.json(
                { error: "Reference cannot exceed 50 characters." },
                { status: 400 }
            );
        }

        const customer = await prisma.customer.findUnique({
            where: { id: customerId },
            select: { id: true, isActive: true },
        });

        if (!customer || !customer.isActive) {
            return NextResponse.json(
                { error: "Customer does not exist or is inactive." },
                { status: 400 }
            );
        }

        const existingOperation = await prisma.operation.findUnique({
            where: { reference: reference.trim() },
            select: { id: true },
        });

        if (existingOperation) {
            return NextResponse.json(
                { error: "This operation reference already exists." },
                { status: 409 }
            );
        }

        let serviceData;

        try {
            serviceData = services.map((service, index) => {
                const serviceNumber = index + 1;

                if (!validServiceTypes.includes(service.serviceType)) {
                    throw new Error(`Service ${serviceNumber}: Invalid service type.`);
                }

                const assignedToId = optionalText(
                    service.assignedToId,
                    `Service ${serviceNumber} assigned employee`,
                    100
                );

                const etd = validDate(service.etd, `Service ${serviceNumber} ETD`);
                const eta = validDate(service.eta, `Service ${serviceNumber} ETA`);

                if (etd && eta && eta < etd) {
                    throw new Error(
                        `Service ${serviceNumber}: ETA cannot be earlier than ETD.`
                    );
                }

                const currency =
                    typeof service.currency === "string" && service.currency.trim()
                        ? service.currency.trim().toUpperCase()
                        : "USD";

                if (!validCurrencies.includes(currency)) {
                    throw new Error(
                        `Service ${serviceNumber}: Unsupported currency "${currency}".`
                    );
                }

                return {
                    serviceType: service.serviceType,
                    transportMode: serviceTransportModes[service.serviceType],
                    status: "PENDING",
                    assignedToId,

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

                    revenue: validAmount(
                        service.revenue,
                        `Service ${serviceNumber} revenue`
                    ),
                    cost: validAmount(
                        service.cost,
                        `Service ${serviceNumber} cost`
                    ),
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
            });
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
                        in: [
                            "SUPER_ADMIN",
                            "OPERATIONS_SPECIALIST",
                        ],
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

        const operation = await prisma.operation.create({
            data: {
                reference: reference.trim(),
                customerId: customerId.trim(),
                createdById: session.user.id,
                title: optionalText(title, "Operation title", 255),
                description: optionalText(description, "Operation description", 2000),
                notes: optionalText(notes, "Operation notes", 5000),
                status: "OPEN",
                services: {
                    create: serviceData,
                },
            },
            include: {
                customer: {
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
                    },
                },
            },
        });

        return NextResponse.json(
            {
                message: "Operation created successfully.",
                operation,
            },
            { status: 201 }
        );
    } catch (error) {
        console.error("POST operations error:", error);

        if (error.code === "P2002") {
            return NextResponse.json(
                { error: "This operation reference already exists." },
                { status: 409 }
            );
        }

        return NextResponse.json(
            { error: "Failed to create operation." },
            { status: 500 }
        );
    }
}
