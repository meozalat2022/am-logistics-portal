
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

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

        const operations = await prisma.operation.findMany({
            where,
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

        return NextResponse.json({
            operations: operations.map(presentOperation),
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
                    error:
                        "A valid reference, customer, and at least one service are required.",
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

                let cargoPackagesData = null;

                const hasCargoPackages = Object.prototype.hasOwnProperty.call(
                    service,
                    "cargoPackages"
                );

                if (hasCargoPackages) {
                    if (!Array.isArray(service.cargoPackages)) {
                        throw new Error(
                            `Service ${serviceNumber}: Cargo packages must be an array.`
                        );
                    }

                    if (service.cargoPackages.length > 100) {
                        throw new Error(
                            `Service ${serviceNumber}: Maximum 100 package lines are allowed.`
                        );
                    }

                    if (
                        service.cargoPackages.length > 0 &&
                        !cargoServiceTypes.includes(service.serviceType)
                    ) {
                        throw new Error(
                            `Service ${serviceNumber}: Cargo packages are not supported for this service type.`
                        );
                    }

                    let totalGrossWeight = 0;
                    let totalVolume = 0;

                    cargoPackagesData = service.cargoPackages.map((item, packageIndex) => {
                        const packageNumber = packageIndex + 1;

                        if (
                            !item ||
                            typeof item !== "object" ||
                            Array.isArray(item)
                        ) {
                            throw new Error(
                                `Service ${serviceNumber}, Package ${packageNumber}: Invalid package data.`
                            );
                        }

                        if (!validPackageTypes.includes(item.packageType)) {
                            throw new Error(
                                `Service ${serviceNumber}, Package ${packageNumber}: Invalid package type.`
                            );
                        }

                        const quantity = Number(item.quantity);
                        const lengthCm = Number(item.lengthCm);
                        const widthCm = Number(item.widthCm);
                        const heightCm = Number(item.heightCm);
                        const packageWeight = Number(item.grossWeightKg);

                        if (!Number.isInteger(quantity) || quantity <= 0) {
                            throw new Error(
                                `Service ${serviceNumber}, Package ${packageNumber}: Quantity must be a positive whole number.`
                            );
                        }

                        const dimensions = [
                            ["Length", item.lengthCm, lengthCm],
                            ["Width", item.widthCm, widthCm],
                            ["Height", item.heightCm, heightCm],
                        ];

                        for (const [label, originalValue, numericValue] of dimensions) {
                            if (
                                originalValue === undefined ||
                                originalValue === null ||
                                originalValue === "" ||
                                !Number.isFinite(numericValue) ||
                                numericValue <= 0 ||
                                !/^\d+(\.\d{1,2})?$/.test(String(originalValue))
                            ) {
                                throw new Error(
                                    `Service ${serviceNumber}, Package ${packageNumber}: ${label} must be positive with up to 2 decimal places.`
                                );
                            }
                        }

                        if (
                            item.grossWeightKg === undefined ||
                            item.grossWeightKg === null ||
                            item.grossWeightKg === "" ||
                            !Number.isFinite(packageWeight) ||
                            packageWeight <= 0 ||
                            !/^\d+(\.\d{1,3})?$/.test(String(item.grossWeightKg))
                        ) {
                            throw new Error(
                                `Service ${serviceNumber}, Package ${packageNumber}: Gross weight must be positive with up to 3 decimal places.`
                            );
                        }

                        totalGrossWeight += quantity * packageWeight;

                        totalVolume +=
                            (lengthCm * widthCm * heightCm * quantity) / 1000000;

                        return {
                            packageType: item.packageType,
                            quantity,
                            lengthCm,
                            widthCm,
                            heightCm,
                            grossWeightKg: packageWeight,
                        };
                    });

                    if (cargoPackagesData.length > 0) {
                        grossWeightKg = Number(totalGrossWeight.toFixed(3));
                        volumeCbm = Number(totalVolume.toFixed(4));
                    }
                } else {
                    // Backward compatibility for requests using legacy aggregate measurements.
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
                }

                if (service.serviceType === "AIR_FREIGHT") {
                    volumetricFactor = validMeasurement(
                        service.volumetricFactor || 167,
                        `Service ${serviceNumber} volumetric factor`,
                        2
                    );

                    if (volumetricFactor === null || volumetricFactor <= 0) {
                        throw new Error(
                            `Service ${serviceNumber}: Volumetric factor must be greater than zero.`
                        );
                    }

                    if (volumeCbm !== null) {
                        volumetricWeightKg = Number(
                            (volumeCbm * volumetricFactor).toFixed(3)
                        );
                    }

                    if (grossWeightKg !== null || volumetricWeightKg !== null) {
                        chargeableWeightKg = Math.max(
                            grossWeightKg || 0,
                            volumetricWeightKg || 0
                        );
                    }
                }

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
                    agentCompanyId,
                    carrierCompanyId,
                    grossWeightKg,
                    volumeCbm,
                    volumetricFactor,
                    volumetricWeightKg,
                    chargeableWeightKg,
                    ...(cargoPackagesData && cargoPackagesData.length > 0
                        ? {
                            cargoPackages: {
                                create: cargoPackagesData,
                            },
                        }
                        : {}),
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

        const operation = await prisma.operation.create({
            data: {
                reference: reference.trim(),
                companyId: customerId.trim(),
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
                },
            },
        });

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
