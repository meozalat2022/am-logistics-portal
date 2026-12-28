
import { NextResponse, connection } from "next/server";
import { requireApiUser } from "@/lib/apiAuth";
import { prisma } from "@/lib/prisma";

const viewRoles = [
    "SUPER_ADMIN",
    "SALES_EXECUTIVE",
    "OPERATIONS_SPECIALIST",
    "FINANCE",
];

const createRoles = ["SUPER_ADMIN", "SALES_EXECUTIVE"];

const serviceTypes = [
    "FCL",
    "LCL",
    "AIR_FREIGHT",
    "LAND_TRANSPORTATION",
    "CUSTOMS_CLEARANCE",
    "IOR",
];

const quotationStatuses = [
    "DRAFT",
    "PENDING_APPROVAL",
    "APPROVED",
    "ISSUED",
    "ACCEPTED",
    "REJECTED",
    "EXPIRED",
    "SUPERSEDED",
    "CANCELLED",
];

const MAX_ITEMS = 50;
const MAX_PAGE_SIZE = 100;

function clean(value) {
    return typeof value === "string" ? value.trim() : "";
}

function nullableText(value) {
    const result = clean(value);
    return result || null;
}

function isValidCurrency(value) {
    return typeof value === "string" && /^[A-Z]{3}$/.test(value);
}

// Decimal-safe helpers. Financial calculations use BigInt internally,
// then store decimal strings in Prisma Decimal fields.

function parseScaled(value, scale, fieldName) {
    const input =
        typeof value === "number" || typeof value === "string"
            ? String(value).trim()
            : "";

    if (!input || !/^-?\d+(\.\d+)?$/.test(input)) {
        throw new Error(`${fieldName} must be a valid decimal number`);
    }

    const negative = input.startsWith("-");
    const unsigned = negative ? input.slice(1) : input;
    const [whole, fraction = ""] = unsigned.split(".");

    if (fraction.length > scale) {
        throw new Error(
            `${fieldName} supports a maximum of ${scale} decimal places`
        );
    }

    const factor = 10n ** BigInt(scale);
    const fractionalPart = BigInt(
        (fraction + "0".repeat(scale)).slice(0, scale) || "0"
    );

    const result = BigInt(whole) * factor + fractionalPart;

    return negative ? -result : result;
}

function divideRounded(numerator, denominator) {
    if (denominator <= 0n) {
        throw new Error("Invalid calculation denominator");
    }

    const negative = numerator < 0n;
    const absolute = negative ? -numerator : numerator;

    let quotient = absolute / denominator;
    const remainder = absolute % denominator;

    if (remainder * 2n >= denominator) {
        quotient += 1n;
    }

    return negative ? -quotient : quotient;
}

function multiplyToScale(a, aScale, b, bScale, resultScale) {
    const numerator = a * b * 10n ** BigInt(resultScale);
    const denominator = 10n ** BigInt(aScale + bScale);

    return divideRounded(numerator, denominator);
}

function formatScaled(value, scale) {
    const negative = value < 0n;
    const absolute = negative ? -value : value;
    const factor = 10n ** BigInt(scale);

    const whole = absolute / factor;
    const fraction = (absolute % factor)
        .toString()
        .padStart(scale, "0");

    return `${negative ? "-" : ""}${whole}.${fraction}`;
}

function calculateMargin(profitCents, revenueCents) {
    if (revenueCents === 0n) {
        return "0.0000";
    }

    // Percentage with four decimal places.
    const margin = divideRounded(
        profitCents * 100n * 10000n,
        revenueCents
    );

    return formatScaled(margin, 4);
}

function getTransportMode(serviceType) {
    switch (serviceType) {
        case "FCL":
        case "LCL":
            return "SEA";

        case "AIR_FREIGHT":
            return "AIR";

        case "LAND_TRANSPORTATION":
            return "LAND";

        case "CUSTOMS_CLEARANCE":
        case "IOR":
            return "NOT_APPLICABLE";

        default:
            throw new Error("Unsupported service type");
    }
}

async function authorize(allowedRoles) {
    const { user, response } = await requireApiUser();

    if (response) {
        return {
            authorized: false,
            response,
        };
    }

    if (!allowedRoles.includes(user.role)) {
        return {
            authorized: false,
            response: NextResponse.json(
                { message: "You do not have permission to access quotations" },
                { status: 403 }
            ),
        };
    }

    return {
        authorized: true,
        user,
    };
}

function validateOptionalMeasurement(value, scale, fieldName) {
    if (value === undefined || value === null || value === "") {
        return null;
    }

    const parsed = parseScaled(value, scale, fieldName);

    if (parsed <= 0n) {
        throw new Error(`${fieldName} must be greater than zero`);
    }

    return formatScaled(parsed, scale);
}

function prepareItem(item, index, calculationCurrency) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
        throw new Error(`Item ${index + 1} is invalid`);
    }

    const serviceType = clean(item.serviceType);
    const description = clean(item.description);

    if (!serviceTypes.includes(serviceType)) {
        throw new Error(`Item ${index + 1}: invalid service type`);
    }

    if (!description) {
        throw new Error(`Item ${index + 1}: description is required`);
    }

    const currency = clean(item.currency || calculationCurrency);

    if (!isValidCurrency(currency)) {
        throw new Error(`Item ${index + 1}: currency must be a 3-letter code`);
    }

    const quantity = parseScaled(
        item.quantity ?? "1",
        3,
        `Item ${index + 1} quantity`
    );

    const unitCost = parseScaled(
        item.unitCost ?? "0",
        4,
        `Item ${index + 1} unit cost`
    );

    const unitSellingPrice = parseScaled(
        item.unitSellingPrice ?? "0",
        4,
        `Item ${index + 1} unit selling price`
    );

    if (quantity <= 0n) {
        throw new Error(`Item ${index + 1}: quantity must be greater than zero`);
    }

    if (unitCost < 0n || unitSellingPrice < 0n) {
        throw new Error(`Item ${index + 1}: prices cannot be negative`);
    }

    const exchangeRate = parseScaled(
        item.exchangeRateToCalculationCurrency ??
        (currency === calculationCurrency ? "1" : ""),
        8,
        `Item ${index + 1} exchange rate`
    );

    if (exchangeRate <= 0n) {
        throw new Error(
            `Item ${index + 1}: a positive exchange rate is required`
        );
    }

    if (currency === calculationCurrency && exchangeRate !== 100000000n) {
        throw new Error(
            `Item ${index + 1}: exchange rate must be 1 when currencies match`
        );
    }

    // Quantity: 3 decimals; unit price: 4 decimals.
    // Result: 2 decimals in the original item currency.
    const totalCost = multiplyToScale(
        quantity,
        3,
        unitCost,
        4,
        2
    );

    const totalSellingPrice = multiplyToScale(
        quantity,
        3,
        unitSellingPrice,
        4,
        2
    );

    // Convert original-currency totals into quotation calculation currency.
    const costInCalculationCurrency = multiplyToScale(
        totalCost,
        2,
        exchangeRate,
        8,
        2
    );

    const revenueInCalculationCurrency = multiplyToScale(
        totalSellingPrice,
        2,
        exchangeRate,
        8,
        2
    );

    const grossProfit =
        revenueInCalculationCurrency - costInCalculationCurrency;

    const grossProfitMargin = calculateMargin(
        grossProfit,
        revenueInCalculationCurrency
    );

    const packageCount =
        item.packageCount === undefined ||
            item.packageCount === null ||
            item.packageCount === ""
            ? null
            : Number(item.packageCount);

    if (
        packageCount !== null &&
        (!Number.isInteger(packageCount) || packageCount <= 0)
    ) {
        throw new Error(`Item ${index + 1}: package count must be a positive integer`);
    }

    return {
        sortOrder: index,
        serviceType,
        transportMode: getTransportMode(serviceType),
        description,
        origin: nullableText(item.origin),
        destination: nullableText(item.destination),
        quantity: formatScaled(quantity, 3),
        packageType: nullableText(item.packageType),
        packageCount,
        grossWeightKg: validateOptionalMeasurement(
            item.grossWeightKg,
            3,
            `Item ${index + 1} gross weight`
        ),
        volumeCbm: validateOptionalMeasurement(
            item.volumeCbm,
            4,
            `Item ${index + 1} volume`
        ),
        currency,
        unitCost: formatScaled(unitCost, 4),
        unitSellingPrice: formatScaled(unitSellingPrice, 4),
        totalCost: formatScaled(totalCost, 2),
        totalSellingPrice: formatScaled(totalSellingPrice, 2),
        exchangeRateToCalculationCurrency: formatScaled(exchangeRate, 8),
        costInCalculationCurrency: formatScaled(
            costInCalculationCurrency,
            2
        ),
        revenueInCalculationCurrency: formatScaled(
            revenueInCalculationCurrency,
            2
        ),
        grossProfit: formatScaled(grossProfit, 2),
        grossProfitMargin,
        internalNotes: nullableText(item.internalNotes),
    };
}

// GET: List quotations
export async function GET(request) {
await connection();
    try {
        const auth = await authorize(viewRoles);

        if (!auth.authorized) {
            return auth.response;
        }

        const { searchParams } = new URL(request.url);

        const pageValue = Number(searchParams.get("page") || 1);
        const pageSizeValue = Number(searchParams.get("pageSize") || 20);

        const page =
            Number.isInteger(pageValue) && pageValue > 0 ? pageValue : 1;

        const pageSize =
            Number.isInteger(pageSizeValue) && pageSizeValue > 0
                ? Math.min(pageSizeValue, MAX_PAGE_SIZE)
                : 20;

        const status = clean(searchParams.get("status"));
        const companyId = clean(searchParams.get("companyId"));
        const search = clean(searchParams.get("search"));

        if (status && !quotationStatuses.includes(status)) {
            return NextResponse.json(
                { message: "Invalid quotation status" },
                { status: 400 }
            );
        }

        const where = {
            ...(auth.user.role === "SALES_EXECUTIVE"
                ? { createdById: auth.user.id }
                : {}),
            ...(status ? { status } : {}),
            ...(companyId ? { companyId } : {}),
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
                            customerNameSnapshot: {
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
                    ],
                }
                : {}),
        };

        // These are independent read queries. Avoid opening a database
        // transaction just to retrieve the page and its total count.
        const [quotations, total] = await Promise.all([
            prisma.quotation.findMany({
                where,
                include: {
                    company: {
                        select: {
                            id: true,
                            companyCode: true,
                            companyName: true,
                        },
                    },
                    contact: {
                        select: {
                            id: true,
                            fullName: true,
                            email: true,
                            mobile: true,
                        },
                    },
                    createdBy: {
                        select: {
                            id: true,
                            name: true,
                            email: true,
                        },
                    },
                    items: {
                        orderBy: { sortOrder: "asc" },
                    },
                },
                orderBy: { createdAt: "desc" },
                skip: (page - 1) * pageSize,
                take: pageSize,
            }),
            prisma.quotation.count({ where }),
        ]);

        return NextResponse.json({
            quotations,
            pagination: {
                page,
                pageSize,
                total,
                totalPages: Math.ceil(total / pageSize),
            },
        });
    } catch (error) {
        console.error("GET quotations error:", error);

        return NextResponse.json(
            { message: "Unable to retrieve quotations" },
            { status: 500 }
        );
    }
}

// POST: Create a draft quotation
export async function POST(request) {
await connection()
    try {
        const auth = await authorize(createRoles);

        if (!auth.authorized) {
            return auth.response;
        }

        const body = await request.json();

        const companyId = clean(body.companyId);
        const contactId = clean(body.contactId);
        const rfqId = clean(body.rfqId);
        const calculationCurrency = clean(
            body.calculationCurrency || "USD"
        );

        if (!companyId) {
            return NextResponse.json(
                { message: "Customer is required" },
                { status: 400 }
            );
        }

        if (!isValidCurrency(calculationCurrency)) {
            return NextResponse.json(
                { message: "Calculation currency must be a 3-letter code" },
                { status: 400 }
            );
        }

        if (!Array.isArray(body.items) || body.items.length === 0) {
            return NextResponse.json(
                { message: "At least one quotation item is required" },
                { status: 400 }
            );
        }

        if (body.items.length > MAX_ITEMS) {
            return NextResponse.json(
                { message: `A quotation cannot contain more than ${MAX_ITEMS} items` },
                { status: 400 }
            );
        }

        const company = await prisma.company.findFirst({
            where: {
                id: companyId,
                ...(auth.user.role === "SALES_EXECUTIVE"
                    ? {
                        salesExecutiveAssignments: {
                            some: {
                                salesExecutiveId: auth.user.id,
                                unassignedAt: null,
                            },
                        },
                    }
                    : {}),
            },
            select: {
                id: true,
                companyCode: true,
                companyName: true,
                companyTypes: true,
                address: true,
                country: true,
                isActive: true,
            },
        });

        if (!company || !company.isActive) {
            return NextResponse.json(
                { message: "Customer not found or inactive" },
                { status: 404 }
            );
        }

        if (!company.companyTypes.includes("CUSTOMER")) {
            return NextResponse.json(
                { message: "The selected company is not classified as a customer" },
                { status: 400 }
            );
        }

        let contact = null;

        if (contactId) {
            contact = await prisma.companyContact.findFirst({
                where: {
                    id: contactId,
                    companyId,
                    isActive: true,
                },
                select: {
                    id: true,
                    fullName: true,
                    email: true,
                    mobile: true,
                },
            });

            if (!contact) {
                return NextResponse.json(
                    { message: "Selected contact does not belong to this customer or is inactive" },
                    { status: 400 }
                );
            }
        }

        // Validate the source RFQ and its shipment-service links, if provided.
        let sourceRFQ = null;
        let rfqServiceIds = [];

        if (rfqId) {
            sourceRFQ = await prisma.rFQ.findFirst({
                where: {
                    id: rfqId,
                    ...(auth.user.role === "SALES_EXECUTIVE"
                        ? { createdById: auth.user.id }
                        : {}),
                },
                include: {
                    shipments: {
                        include: {
                            services: true,
                        },
                    },
                },
            });

            if (!sourceRFQ) {
                return NextResponse.json(
                    { message: "RFQ not found or you do not have permission to use it" },
                    { status: 404 }
                );
            }

            if (
                !["READY_FOR_QUOTATION", "QUOTED"].includes(sourceRFQ.status)
            ) {
                return NextResponse.json(
                    {
                        message:
                            "This RFQ is not available for quotation creation",
                    },
                    { status: 400 }
                );
            }

            if (sourceRFQ.companyId !== companyId) {
                return NextResponse.json(
                    {
                        message:
                            "The selected customer does not match the source RFQ",
                    },
                    { status: 400 }
                );
            }

            if (sourceRFQ.contactId !== contactId) {
                return NextResponse.json(
                    {
                        message:
                            "The selected contact does not match the source RFQ",
                    },
                    { status: 400 }
                );
            }

            const sourceServices = sourceRFQ.shipments.flatMap((shipment) =>
                shipment.services.map((service) => ({
                    ...service,
                    shipment,
                }))
            );

            rfqServiceIds = body.items.map((item, index) => {
                const serviceId = clean(item?.rfqShipmentServiceId);

                if (!serviceId) {
                    throw new Error(
                        `Item ${index + 1}: RFQ shipment service link is required`
                    );
                }

                const matchingService = sourceServices.find(
                    (service) => service.id === serviceId
                );

                if (!matchingService) {
                    throw new Error(
                        `Item ${index + 1}: The selected service does not belong to this RFQ`
                    );
                }

                if (clean(item.serviceType) !== matchingService.serviceType) {
                    throw new Error(
                        `Item ${index + 1}: Service type does not match the RFQ`
                    );
                }

                return serviceId;
            });

            if (new Set(rfqServiceIds).size !== rfqServiceIds.length) {
                return NextResponse.json(
                    {
                        message:
                            "Each RFQ shipment service can only be linked once within a quotation",
                    },
                    { status: 400 }
                );
            }

            if (rfqServiceIds.length !== sourceServices.length) {
                return NextResponse.json(
                    {
                        message:
                            "The quotation must include every service listed in the source RFQ",
                    },
                    { status: 400 }
                );
            }
        } else if (
            body.items.some((item) => clean(item?.rfqShipmentServiceId))
        ) {
            return NextResponse.json(
                {
                    message:
                        "RFQ shipment service links require a source RFQ",
                },
                { status: 400 }
            );
        }


        const items = body.items.map((item, index) =>
            prepareItem(item, index, calculationCurrency)
        );

        let subtotal = 0n;
        let totalCostBase = 0n;
        let totalRevenueBase = 0n;

        for (const item of items) {
            subtotal += parseScaled(
                item.revenueInCalculationCurrency,
                2,
                "Item revenue"
            );

            totalCostBase += parseScaled(
                item.costInCalculationCurrency,
                2,
                "Item cost"
            );

            totalRevenueBase += parseScaled(
                item.revenueInCalculationCurrency,
                2,
                "Item revenue"
            );
        }

        const discountAmount = parseScaled(
            body.discountAmount ?? "0",
            2,
            "Discount amount"
        );

        const taxAmount = parseScaled(
            body.taxAmount ?? "0",
            2,
            "Tax amount"
        );

        if (discountAmount < 0n || taxAmount < 0n) {
            return NextResponse.json(
                { message: "Discount and tax amounts cannot be negative" },
                { status: 400 }
            );
        }

        if (discountAmount > subtotal) {
            return NextResponse.json(
                { message: "Discount cannot exceed the quotation subtotal" },
                { status: 400 }
            );
        }

        const totalAmount = subtotal - discountAmount + taxAmount;
        const grossProfitBase = totalRevenueBase - totalCostBase;

        const grossProfitMargin = calculateMargin(
            grossProfitBase,
            totalRevenueBase
        );

        const quotation = await prisma.$transaction(async (tx) => {
            return tx.quotation.create({
                data: {
                    companyId,
                    contactId: contact?.id || null,
                    rfqId: sourceRFQ?.id || null,
                    createdById: auth.user.id,
                    status: "DRAFT",
                    calculationCurrency,
                    validityDays: 7,

                    subtotal: formatScaled(subtotal, 2),
                    discountAmount: formatScaled(discountAmount, 2),
                    taxAmount: formatScaled(taxAmount, 2),
                    totalAmount: formatScaled(totalAmount, 2),

                    totalCostBase: formatScaled(totalCostBase, 2),
                    totalRevenueBase: formatScaled(totalRevenueBase, 2),
                    grossProfitBase: formatScaled(grossProfitBase, 2),
                    grossProfitMargin,

                    customerNameSnapshot: company.companyName,
                    contactNameSnapshot: contact?.fullName || null,
                    contactEmailSnapshot: contact?.email || null,
                    customerAddressSnapshot: [
                        company.address,
                        company.country,
                    ]
                        .filter(Boolean)
                        .join(", ") || null,

                    paymentTerms: nullableText(body.paymentTerms),
                    customerTerms: nullableText(body.customerTerms),
                    internalNotes: nullableText(body.internalNotes),

                    items: {
                        create: items.map((item, index) => ({
                            ...item,

                            ...(sourceRFQ
                                ? {
                                    rfqServiceLinks: {
                                        create: {
                                            rfqShipmentServiceId: rfqServiceIds[index],
                                        },
                                    },
                                }
                                : {}),
                        })),
                    },
                },
                include: {
                    company: {
                        select: {
                            id: true,
                            companyCode: true,
                            companyName: true,
                        },
                    },
                    contact: {
                        select: {
                            id: true,
                            fullName: true,
                            email: true,
                            mobile: true,
                        },
                    },
                    createdBy: {
                        select: {
                            id: true,
                            name: true,
                            email: true,
                        },
                    },
                    items: {
                        orderBy: { sortOrder: "asc" },
                        include: {
                            rfqServiceLinks: true,
                        },
                    },
                },
            });
        });

        return NextResponse.json(
            {
                message: "Draft quotation created successfully",
                quotation,
            },
            { status: 201 }
        );
    } catch (error) {
        console.error("POST quotation error:", error);

        if (
            error instanceof SyntaxError ||
            (error instanceof Error &&
                /must be a valid decimal|supports a maximum|must be greater|must be a positive|cannot be negative|invalid service type|description is required|exchange rate|package count|quantity|unit cost|unit selling price|gross weight|volume|RFQ shipment service link|does not belong to this RFQ|does not match the RFQ/i.test(
                    error.message
                ))
        ) {
            return NextResponse.json(
                { message: error.message || "Invalid quotation data" },
                { status: 400 }
            );
        }

        return NextResponse.json(
            { message: "Unable to create draft quotation" },
            { status: 500 }
        );
    }
}
