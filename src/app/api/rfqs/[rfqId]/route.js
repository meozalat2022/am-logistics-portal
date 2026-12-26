
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const viewRoles = [
    "SUPER_ADMIN",
    "SALES_EXECUTIVE",
    "OPERATIONS_SPECIALIST",
];

const transportModes = ["SEA", "AIR", "LAND", "NOT_APPLICABLE"];

const serviceTypes = [
    "FCL",
    "LCL",
    "AIR_FREIGHT",
    "LAND_TRANSPORTATION",
    "CUSTOMS_CLEARANCE",
    "IOR",
];

function clean(value) {
    return typeof value === "string" ? value.trim() : "";
}

function optionalText(value) {
    return clean(value) || null;
}

function parseNumber(value, fieldName, errors) {
    if (value === undefined || value === null || value === "") {
        return null;
    }

    const parsed = Number(value);

    if (!Number.isFinite(parsed) || parsed < 0) {
        errors.push(`${fieldName} must be a valid non-negative number.`);
        return null;
    }

    return String(value);
}

function parseInteger(value, fieldName, errors) {
    if (value === undefined || value === null || value === "") {
        return null;
    }

    const parsed = Number(value);

    if (!Number.isInteger(parsed) || parsed < 0) {
        errors.push(`${fieldName} must be a non-negative whole number.`);
        return null;
    }

    return parsed;
}

function prepareDraftShipments(shipments) {
    if (!Array.isArray(shipments) || shipments.length === 0) {
        return { error: "At least one shipment is required." };
    }

    const errors = [];
    const seenIds = new Set();

    const prepared = shipments.map((shipment, index) => {
        const item =
            shipment && typeof shipment === "object" ? shipment : {};

        const shipmentNumber = index + 1;
        const id = clean(item.id) || null;

        if (id) {
            if (seenIds.has(id)) {
                errors.push(`Shipment ${shipmentNumber}: Duplicate shipment ID.`);
            }
            seenIds.add(id);
        }

        const origin = clean(item.origin);
        const destination = clean(item.destination);
        const transportMode = clean(item.transportMode);

        if (!origin) {
            errors.push(`Shipment ${shipmentNumber}: Origin is required.`);
        }

        if (!destination) {
            errors.push(`Shipment ${shipmentNumber}: Destination is required.`);
        }

        if (!transportModes.includes(transportMode)) {
            errors.push(`Shipment ${shipmentNumber}: Invalid transport mode.`);
        }

        const services = item.services === undefined ? [] : item.services;

        if (!Array.isArray(services)) {
            errors.push(`Shipment ${shipmentNumber}: Services must be an array.`);
        }

        const preparedServices = Array.isArray(services)
            ? services.map((service) => {
                if (typeof service === "string") {
                    return {
                        serviceType: clean(service),
                        notes: null,
                    };
                }

                return {
                    serviceType: clean(service?.serviceType),
                    notes: optionalText(service?.notes),
                };
            })
            : [];

        const serviceNames = preparedServices.map(
            (service) => service.serviceType
        );

        if (new Set(serviceNames).size !== serviceNames.length) {
            errors.push(`Shipment ${shipmentNumber}: Duplicate services are not allowed.`);
        }

        preparedServices.forEach((service) => {
            if (!serviceTypes.includes(service.serviceType)) {
                errors.push(
                    `Shipment ${shipmentNumber}: Invalid service type "${service.serviceType}".`
                );
            }
        });

        const quantity = parseNumber(
            item.quantity,
            `Shipment ${shipmentNumber} quantity`,
            errors
        );

        const grossWeightKg = parseNumber(
            item.grossWeightKg,
            `Shipment ${shipmentNumber} gross weight`,
            errors
        );

        const volumeCbm = parseNumber(
            item.volumeCbm,
            `Shipment ${shipmentNumber} volume`,
            errors
        );

        const lengthCm = parseNumber(
            item.lengthCm,
            `Shipment ${shipmentNumber} length`,
            errors
        );

        const widthCm = parseNumber(
            item.widthCm,
            `Shipment ${shipmentNumber} width`,
            errors
        );

        const heightCm = parseNumber(
            item.heightCm,
            `Shipment ${shipmentNumber} height`,
            errors
        );

        const packageCount = parseInteger(
            item.packageCount,
            `Shipment ${shipmentNumber} package count`,
            errors
        );

        let cargoReadyDate = null;

        if (item.cargoReadyDate) {
            cargoReadyDate = new Date(item.cargoReadyDate);

            if (Number.isNaN(cargoReadyDate.getTime())) {
                errors.push(
                    `Shipment ${shipmentNumber}: Invalid cargo ready date.`
                );
                cargoReadyDate = null;
            }
        }

        return {
            id,
            sortOrder: index,
            origin,
            destination,
            transportMode,
            cargoDescription: optionalText(item.cargoDescription),
            commodity: optionalText(item.commodity),
            quantity,
            packageType: optionalText(item.packageType),
            packageCount,
            grossWeightKg,
            volumeCbm,
            lengthCm,
            widthCm,
            heightCm,
            cargoReadyDate,
            handlingInstructions: optionalText(item.handlingInstructions),
            notes: optionalText(item.notes),
            services: preparedServices,
        };
    });

    if (errors.length > 0) {
        return { error: errors[0] };
    }

    return { shipments: prepared };
}

export async function GET(request, { params }) {
    try {
        const session = await getServerSession(authOptions);

        if (!session?.user) {
            return NextResponse.json(
                { message: "Unauthorized" },
                { status: 401 }
            );
        }

        if (!viewRoles.includes(session.user.role)) {
            return NextResponse.json(
                { message: "You do not have permission to access RFQs" },
                { status: 403 }
            );
        }

        const { rfqId } = await params;

        if (!rfqId) {
            return NextResponse.json(
                { message: "RFQ ID is required" },
                { status: 400 }
            );
        }

        const where = {
            id: rfqId,
            ...(session.user.role === "SALES_EXECUTIVE"
                ? { createdById: session.user.id }
                : {}),
        };

        const rfq = await prisma.rFQ.findFirst({
            where,
            include: {
                company: {
                    select: {
                        id: true,
                        companyCode: true,
                        companyName: true,
                        address: true,
                        country: true,
                    },
                },
                contact: {
                    select: {
                        id: true,
                        fullName: true,
                        jobTitle: true,
                        department: true,
                        email: true,
                        phone: true,
                        mobile: true,
                        whatsapp: true,
                    },
                },
                createdBy: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                    },
                },
                assignedTo: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                    },
                },
                closedBy: {
                    select: {
                        id: true,
                        name: true,
                    },
                },
                shipments: {
                    include: {
                        services: {
                            include: {
                                salCases: {
                                    include: {
                                        events: {
                                            orderBy: {
                                                eventAt: "asc",
                                            },
                                        },
                                    },
                                    orderBy: {
                                        createdAt: "asc",
                                    },
                                },
                            },
                        },
                        attachments: {
                            select: {
                                id: true,
                                category: true,
                                evidenceType: true,
                                description: true,
                                originalFilename: true,
                                mimeType: true,
                                sizeBytes: true,
                                uploadedById: true,
                                createdAt: true,
                            },
                            orderBy: {
                                createdAt: "desc",
                            },
                        },
                    },
                    orderBy: {
                        sortOrder: "asc",
                    },
                },
                attachments: {
                    select: {
                        id: true,
                        shipmentId: true,
                        informationRequestId: true,
                        category: true,
                        evidenceType: true,
                        description: true,
                        originalFilename: true,
                        mimeType: true,
                        sizeBytes: true,
                        uploadedById: true,
                        createdAt: true,
                        uploadedBy: {
                            select: {
                                id: true,
                                name: true,
                            },
                        },
                    },
                    orderBy: {
                        createdAt: "desc",
                    },
                },
                informationRequests: {
                    include: {
                        requestedBy: {
                            select: {
                                id: true,
                                name: true,
                            },
                        },
                        respondedBy: {
                            select: {
                                id: true,
                                name: true,
                            },
                        },
                        attachments: {
                            select: {
                                id: true,
                                category: true,
                                evidenceType: true,
                                description: true,
                                originalFilename: true,
                                mimeType: true,
                                sizeBytes: true,
                                uploadedById: true,
                                createdAt: true,
                            },
                            orderBy: {
                                createdAt: "asc",
                            },
                        },
                    },
                    orderBy: {
                        requestedAt: "desc",
                    },
                },
                statusHistory: {
                    include: {
                        changedBy: {
                            select: {
                                id: true,
                                name: true,
                            },
                        },
                    },
                    orderBy: {
                        changedAt: "desc",
                    },
                },
                revisions: {
                    include: {
                        createdBy: {
                            select: {
                                id: true,
                                name: true,
                            },
                        },
                    },
                    orderBy: {
                        revisionNumber: "desc",
                    },
                },
                changeLogs: {
                    include: {
                        changedBy: {
                            select: {
                                id: true,
                                name: true,
                            },
                        },
                    },
                    orderBy: {
                        changedAt: "desc",
                    },
                },
                readReceipts: {
                    include: {
                        user: {
                            select: {
                                id: true,
                                name: true,
                                role: true,
                            },
                        },
                    },
                    orderBy: {
                        openedAt: "desc",
                    },
                },
                quotations: {
                    select: {
                        id: true,
                        reference: true,
                        status: true,
                        createdAt: true,
                        totalAmount: true,
                        calculationCurrency: true,
                    },
                    orderBy: {
                        createdAt: "desc",
                    },
                },
            },
        });

        if (!rfq) {
            return NextResponse.json(
                { message: "RFQ not found" },
                { status: 404 }
            );
        }

        if (session.user.role === "OPERATIONS_SPECIALIST") {
            await prisma.rFQReadReceipt.upsert({
                where: {
                    rfqId_userId: {
                        rfqId,
                        userId: session.user.id,
                    },
                },
                create: {
                    rfqId,
                    userId: session.user.id,
                },
                update: {
                    openedAt: new Date(),
                },
            });
        }

        const serializeAttachments = (attachments = []) =>
            attachments.map((attachment) => ({
                ...attachment,
                sizeBytes: attachment.sizeBytes.toString(),
            }));

        const result = {
            ...rfq,
            attachments: serializeAttachments(rfq.attachments),
            shipments: rfq.shipments.map((shipment) => ({
                ...shipment,
                attachments: serializeAttachments(shipment.attachments),
            })),
            informationRequests: rfq.informationRequests.map((item) => ({
                ...item,
                attachments: serializeAttachments(item.attachments),
            })),
        };

        return NextResponse.json({ rfq: result });
    } catch (error) {
        console.error("GET RFQ details error:", error);

        return NextResponse.json(
            { message: "Unable to retrieve RFQ details" },
            { status: 500 }
        );
    }
}

// PATCH: Update an RFQ while it is still a draft.
export async function PATCH(request, { params }) {
    try {
        const session = await getServerSession(authOptions);

        if (!session?.user) {
            return NextResponse.json(
                { message: "Unauthorized" },
                { status: 401 }
            );
        }

        if (
            !["SUPER_ADMIN", "SALES_EXECUTIVE"].includes(session.user.role)
        ) {
            return NextResponse.json(
                { message: "You do not have permission to edit RFQ drafts." },
                { status: 403 }
            );
        }

        const { rfqId } = await params;

        if (!rfqId) {
            return NextResponse.json(
                { message: "RFQ ID is required." },
                { status: 400 }
            );
        }

        let body;

        try {
            body = await request.json();
        } catch {
            return NextResponse.json(
                { message: "Invalid request body." },
                { status: 400 }
            );
        }

        const companyId = clean(body.companyId);
        const contactId = clean(body.contactId);
        const subject = optionalText(body.subject);
        const customerReference = optionalText(body.customerReference);

        if (!companyId || !contactId) {
            return NextResponse.json(
                { message: "Customer and contact are required." },
                { status: 400 }
            );
        }

        const preparedResult = prepareDraftShipments(body.shipments);

        if (preparedResult.error) {
            return NextResponse.json(
                { message: preparedResult.error },
                { status: 400 }
            );
        }

        const shipments = preparedResult.shipments;

        const customer = await prisma.company.findFirst({
            where: {
                id: companyId,
                companyTypes: { has: "CUSTOMER" },
                isActive: true,
            },
            select: { id: true },
        });

        if (!customer) {
            return NextResponse.json(
                { message: "The selected customer is invalid or inactive." },
                { status: 400 }
            );
        }

        const contact = await prisma.companyContact.findFirst({
            where: {
                id: contactId,
                companyId,
                isActive: true,
            },
            select: { id: true },
        });

        if (!contact) {
            return NextResponse.json(
                { message: "The selected contact does not belong to this customer or is inactive." },
                { status: 400 }
            );
        }

        const result = await prisma.$transaction(async (tx) => {
            const where = {
                id: rfqId,
                status: "DRAFT",
                ...(session.user.role === "SALES_EXECUTIVE"
                    ? { createdById: session.user.id }
                    : {}),
            };

            const existing = await tx.rFQ.findFirst({
                where,
                include: {
                    shipments: {
                        include: {
                            services: {
                                include: {
                                    quotationItemLinks: {
                                        select: { id: true },
                                    },
                                },
                            },
                            attachments: {
                                select: { id: true },
                            },
                        },
                    },
                },
            });

            if (!existing) {
                throw new Error("RFQ_NOT_EDITABLE");
            }

            const incomingIds = new Set(
                shipments.map((shipment) => shipment.id).filter(Boolean)
            );

            const existingIds = new Set(
                existing.shipments.map((shipment) => shipment.id)
            );

            for (const shipment of shipments) {
                if (shipment.id && !existingIds.has(shipment.id)) {
                    throw new Error("INVALID_SHIPMENT_ID");
                }
            }

            const removedShipments = existing.shipments.filter(
                (shipment) => !incomingIds.has(shipment.id)
            );

            for (const shipment of removedShipments) {
                const hasLinkedQuotation = shipment.services.some(
                    (service) => service.quotationItemLinks.length > 0
                );

                if (shipment.attachments.length > 0 || hasLinkedQuotation) {
                    throw new Error("SHIPMENT_HAS_DEPENDENCIES");
                }
            }

            const revisionNumber =
                (await tx.rFQRevision.aggregate({
                    where: { rfqId },
                    _max: { revisionNumber: true },
                }))._max.revisionNumber || 0;

            await tx.rFQRevision.create({
                data: {
                    rfqId,
                    revisionNumber: revisionNumber + 1,
                    createdById: session.user.id,
                    reason: "Draft updated.",
                    snapshotData: {
                        companyId: existing.companyId,
                        contactId: existing.contactId,
                        subject: existing.subject,
                        customerReference: existing.customerReference,
                        shipments: existing.shipments.map((shipment) => ({
                            id: shipment.id,
                            sortOrder: shipment.sortOrder,
                            origin: shipment.origin,
                            destination: shipment.destination,
                            transportMode: shipment.transportMode,
                            cargoDescription: shipment.cargoDescription,
                            commodity: shipment.commodity,
                            quantity: shipment.quantity?.toString() ?? null,
                            packageType: shipment.packageType,
                            packageCount: shipment.packageCount,
                            grossWeightKg: shipment.grossWeightKg?.toString() ?? null,
                            volumeCbm: shipment.volumeCbm?.toString() ?? null,
                            lengthCm: shipment.lengthCm?.toString() ?? null,
                            widthCm: shipment.widthCm?.toString() ?? null,
                            heightCm: shipment.heightCm?.toString() ?? null,
                            cargoReadyDate: shipment.cargoReadyDate?.toISOString() ?? null,
                            handlingInstructions: shipment.handlingInstructions,
                            notes: shipment.notes,
                            services: shipment.services.map((service) => ({
                                serviceType: service.serviceType,
                                notes: service.notes,
                            })),
                        })),
                    },
                },
            });

            for (const shipment of removedShipments) {
                await tx.rFQShipment.delete({
                    where: { id: shipment.id },
                });
            }

            for (const shipment of shipments) {
                const {
                    id,
                    services,
                    ...shipmentData
                } = shipment;

                let shipmentId = id;

                if (id) {
                    await tx.rFQShipment.update({
                        where: { id },
                        data: shipmentData,
                    });
                } else {
                    const created = await tx.rFQShipment.create({
                        data: {
                            ...shipmentData,
                            rfqId,
                        },
                        select: { id: true },
                    });

                    shipmentId = created.id;
                }

                const currentServices = await tx.rFQShipmentService.findMany({
                    where: { shipmentId },
                    include: {
                        quotationItemLinks: {
                            select: { id: true },
                        },
                    },
                });

                const requestedTypes = new Set(
                    services.map((service) => service.serviceType)
                );

                for (const currentService of currentServices) {
                    if (!requestedTypes.has(currentService.serviceType)) {
                        if (currentService.quotationItemLinks.length > 0) {
                            throw new Error("SERVICE_HAS_QUOTATION_LINK");
                        }

                        await tx.rFQShipmentService.delete({
                            where: { id: currentService.id },
                        });
                    }
                }

                for (const service of services) {
                    await tx.rFQShipmentService.upsert({
                        where: {
                            shipmentId_serviceType: {
                                shipmentId,
                                serviceType: service.serviceType,
                            },
                        },
                        create: {
                            shipmentId,
                            serviceType: service.serviceType,
                            notes: service.notes,
                        },
                        update: {
                            notes: service.notes,
                        },
                    });
                }
            }

            const updated = await tx.rFQ.updateMany({
                where: {
                    id: rfqId,
                    status: "DRAFT",
                    ...(session.user.role === "SALES_EXECUTIVE"
                        ? { createdById: session.user.id }
                        : {}),
                },
                data: {
                    companyId,
                    contactId,
                    subject,
                    customerReference,
                },
            });

            if (updated.count !== 1) {
                throw new Error("RFQ_NOT_EDITABLE");
            }

            return tx.rFQ.findUnique({
                where: { id: rfqId },
                select: {
                    id: true,
                    reference: true,
                    status: true,
                    companyId: true,
                    contactId: true,
                    subject: true,
                    customerReference: true,
                    updatedAt: true,
                },
            });
        });

        return NextResponse.json({
            message: "RFQ draft updated successfully.",
            rfq: result,
        });
    } catch (error) {
        if (error.message === "RFQ_NOT_EDITABLE") {
            return NextResponse.json(
                { message: "This RFQ is not an editable draft, or you do not have permission to edit it." },
                { status: 403 }
            );
        }

        if (error.message === "INVALID_SHIPMENT_ID") {
            return NextResponse.json(
                { message: "One or more shipment records do not belong to this RFQ." },
                { status: 400 }
            );
        }

        if (error.message === "SHIPMENT_HAS_DEPENDENCIES") {
            return NextResponse.json(
                { message: "A shipment with attachments or quotation-linked services cannot be removed." },
                { status: 409 }
            );
        }

        if (error.message === "SERVICE_HAS_QUOTATION_LINK") {
            return NextResponse.json(
                { message: "A service linked to a quotation cannot be removed." },
                { status: 409 }
            );
        }

        console.error("PATCH RFQ draft error:", error);

        return NextResponse.json(
            { message: "Unable to update RFQ draft." },
            { status: 500 }
        );
    }
}


// POST: Submit an RFQ for Operations review.
export async function POST(request, { params }) {
    try {
        const session = await getServerSession(authOptions);

        if (!session?.user) {
            return NextResponse.json(
                { message: "Unauthorized" },
                { status: 401 }
            );
        }

        if (!["SUPER_ADMIN", "SALES_EXECUTIVE"].includes(session.user.role)) {
            return NextResponse.json(
                { message: "You do not have permission to submit RFQs." },
                { status: 403 }
            );
        }

        const { rfqId } = await params;

        if (!rfqId) {
            return NextResponse.json(
                { message: "RFQ ID is required." },
                { status: 400 }
            );
        }

        const result = await prisma.$transaction(async (tx) => {
            const where = {
                id: rfqId,
                status: "DRAFT",
                ...(session.user.role === "SALES_EXECUTIVE"
                    ? { createdById: session.user.id }
                    : {}),
            };

            const rfq = await tx.rFQ.findFirst({
                where,
                select: {
                    id: true,
                    status: true,
                    companyId: true,
                    contactId: true,
                    shipments: {
                        select: {
                            id: true,
                            origin: true,
                            destination: true,
                            transportMode: true,
                        },
                    },
                },
            });

            if (!rfq) {
                throw new Error("RFQ_NOT_SUBMITTABLE");
            }

            if (!rfq.companyId || !rfq.contactId) {
                throw new Error("CUSTOMER_OR_CONTACT_MISSING");
            }

            if (!rfq.shipments.length) {
                throw new Error("SHIPMENT_REQUIRED");
            }

            for (let index = 0; index < rfq.shipments.length; index++) {
                const shipment = rfq.shipments[index];

                if (
                    !clean(shipment.origin) ||
                    !clean(shipment.destination) ||
                    !transportModes.includes(shipment.transportMode)
                ) {
                    throw new Error("SHIPMENT_DETAILS_INCOMPLETE");
                }
            }

            // Evidence must already exist in the database.
            // One qualifying attachment is required for the entire RFQ.
            const evidence = await tx.rFQAttachment.findFirst({
                where: {
                    rfqId,
                    category: "CUSTOMER_REQUEST_EVIDENCE",
                },
                select: {
                    id: true,
                },
            });

            if (!evidence) {
                throw new Error("CUSTOMER_EVIDENCE_REQUIRED");
            }

            // Conditional update prevents a second submission or a race
            // with another request changing the RFQ status.
            const submittedAt = new Date();

            const updated = await tx.rFQ.updateMany({
                where,
                data: {
                    status: "SUBMITTED",
                    submittedAt,
                },
            });

            if (updated.count !== 1) {
                throw new Error("RFQ_NOT_SUBMITTABLE");
            }

            await tx.rFQStatusHistory.create({
                data: {
                    rfqId,
                    oldStatus: "DRAFT",
                    newStatus: "SUBMITTED",
                    comments: "RFQ submitted for Operations review.",
                    changedById: session.user.id,
                },
            });

            return {
                id: rfqId,
                status: "SUBMITTED",
                submittedAt,
            };

        }, {
            maxWait: 10000,
            timeout: 15000,
        });

        return NextResponse.json({
            message: "RFQ submitted successfully.",
            rfq: result,
        });
    } catch (error) {
        if (error.message === "RFQ_NOT_SUBMITTABLE") {
            return NextResponse.json(
                {
                    message:
                        "This RFQ is not an editable draft, or you do not have permission to submit it.",
                },
                { status: 403 }
            );
        }

        if (error.message === "CUSTOMER_OR_CONTACT_MISSING") {
            return NextResponse.json(
                { message: "A customer and contact are required before submission." },
                { status: 400 }
            );
        }

        if (error.message === "SHIPMENT_REQUIRED") {
            return NextResponse.json(
                { message: "At least one shipment is required before submission." },
                { status: 400 }
            );
        }

        if (error.message === "SHIPMENT_DETAILS_INCOMPLETE") {
            return NextResponse.json(
                {
                    message:
                        "Every shipment must have a valid origin, destination, and transport mode.",
                },
                { status: 400 }
            );
        }

        if (error.message === "CUSTOMER_EVIDENCE_REQUIRED") {
            return NextResponse.json(
                {
                    message:
                        "Please attach at least one customer request evidence document before submitting this RFQ.",
                },
                { status: 400 }
            );
        }

        console.error("POST RFQ submission error:", error);

        return NextResponse.json(
            { message: "Unable to submit RFQ." },
            { status: 500 }
        );
    }
}

