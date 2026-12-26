
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const ISSUE_ROLES = ["SUPER_ADMIN", "OPERATIONS_SPECIALIST"];

function getMarginBasisPoints(value) {
    const input = String(value ?? "0");

    if (!/^-?\d+(\.\d+)?$/.test(input)) {
        throw new Error("Invalid quotation GP margin.");
    }

    const negative = input.startsWith("-");
    const unsigned = negative ? input.slice(1) : input;
    const [whole, fraction = ""] = unsigned.split(".");

    const basisPoints =
        BigInt(whole) * 10000n +
        BigInt((fraction + "0000").slice(0, 4));

    return negative ? -basisPoints : basisPoints;
}

function serializeQuotation(quotation, issuedAt, validUntil) {
    return {
        reference: quotation.reference,
        status: "ISSUED",
        revisionNumber: quotation.revisionNumber,
        validityDays: quotation.validityDays,
        issuedAt: issuedAt.toISOString(),
        validUntil: validUntil.toISOString(),

        customer: {
            id: quotation.company.id,
            companyCode: quotation.company.companyCode,
            companyName: quotation.company.companyName,
            address: quotation.company.address,
            country: quotation.company.country,
        },

        contact: quotation.contact
            ? {
                id: quotation.contact.id,
                fullName: quotation.contact.fullName,
                jobTitle: quotation.contact.jobTitle,
                email: quotation.contact.email,
                phone: quotation.contact.phone,
                mobile: quotation.contact.mobile,
            }
            : null,

        customerSnapshot: {
            name: quotation.customerNameSnapshot,
            contactName: quotation.contactNameSnapshot,
            contactEmail: quotation.contactEmailSnapshot,
            address: quotation.customerAddressSnapshot,
        },

        calculationCurrency: quotation.calculationCurrency,

        financials: {
            subtotal: quotation.subtotal.toString(),
            discountAmount: quotation.discountAmount.toString(),
            taxAmount: quotation.taxAmount.toString(),
            totalAmount: quotation.totalAmount.toString(),
            totalCostBase: quotation.totalCostBase.toString(),
            totalRevenueBase: quotation.totalRevenueBase.toString(),
            grossProfitBase: quotation.grossProfitBase.toString(),
            grossProfitMargin: quotation.grossProfitMargin.toString(),
        },

        paymentTerms: quotation.paymentTerms,
        customerTerms: quotation.customerTerms,

        items: quotation.items.map((item) => ({
            sortOrder: item.sortOrder,
            serviceType: item.serviceType,
            transportMode: item.transportMode,
            description: item.description,
            origin: item.origin,
            destination: item.destination,
            quantity: item.quantity.toString(),
            packageType: item.packageType,
            packageCount: item.packageCount,
            grossWeightKg: item.grossWeightKg?.toString() ?? null,
            volumeCbm: item.volumeCbm?.toString() ?? null,
            currency: item.currency,
            unitCost: item.unitCost.toString(),
            unitSellingPrice: item.unitSellingPrice.toString(),
            totalCost: item.totalCost.toString(),
            totalSellingPrice: item.totalSellingPrice.toString(),
            exchangeRateToCalculationCurrency:
                item.exchangeRateToCalculationCurrency.toString(),
            costInCalculationCurrency:
                item.costInCalculationCurrency.toString(),
            revenueInCalculationCurrency:
                item.revenueInCalculationCurrency.toString(),
            grossProfit: item.grossProfit.toString(),
            grossProfitMargin: item.grossProfitMargin.toString(),
        })),

        approvals: quotation.approvals.map((approval) => ({
            requiredApprover: approval.requiredApprover,
            decision: approval.decision,
            comments: approval.comments,
            decisionDate: approval.decisionDate?.toISOString() ?? null,
        })),

        createdBy: {
            id: quotation.createdBy.id,
            name: quotation.createdBy.name,
        },

        createdAt: quotation.createdAt.toISOString(),
    };
}

export async function POST(request, { params }) {
    try {
        const session = await getServerSession(authOptions);

        if (!session?.user) {
            return NextResponse.json(
                { message: "Unauthorized" },
                { status: 401 }
            );
        }

        if (!ISSUE_ROLES.includes(session.user.role)) {
            return NextResponse.json(
                { message: "You do not have permission to issue quotations." },
                { status: 403 }
            );
        }

        const { id } = await params;

        if (!id) {
            return NextResponse.json(
                { message: "Quotation ID is required." },
                { status: 400 }
            );
        }

        const result = await prisma.$transaction(
            async (tx) => {
                const quotation = await tx.quotation.findUnique({
                    where: { id },
                    include: {
                        company: true,
                        contact: true,
                        createdBy: true,
                        items: {
                            orderBy: {
                                sortOrder: "asc",
                            },
                            include: {
                                rfqServiceLinks: {
                                    select: {
                                        rfqShipmentServiceId: true,
                                    },
                                },
                            },
                        },
                        approvals: true,
                        snapshot: true,
                    },
                });

                if (!quotation) {
                    throw new Error("QUOTATION_NOT_FOUND");
                }

                if (quotation.snapshot) {
                    throw new Error("SNAPSHOT_ALREADY_EXISTS");
                }

                const margin = getMarginBasisPoints(
                    quotation.grossProfitMargin
                );

                const requiresApproval = margin < 100000n; // 10% in basis points

                if (requiresApproval) {
                    if (quotation.status !== "APPROVED") {
                        throw new Error("APPROVAL_REQUIRED");
                    }

                    const cooApproval = quotation.approvals.find(
                        (approval) =>
                            approval.requiredApprover === "COO"
                    );

                    if (
                        !cooApproval ||
                        cooApproval.decision !== "APPROVED"
                    ) {
                        throw new Error("COO_APPROVAL_NOT_CONFIRMED");
                    }
                } else if (quotation.status !== "DRAFT") {
                    throw new Error("INVALID_QUOTATION_STATUS");
                }

                const now = new Date();
                const issuedAt = now;
                const validUntil = new Date(now);

                validUntil.setDate(
                    validUntil.getDate() + quotation.validityDays
                );

                if (quotation.validityDays <= 0) {
                    throw new Error("INVALID_VALIDITY_PERIOD");
                }

                const snapshotData = serializeQuotation(
                    quotation,
                    issuedAt,
                    validUntil
                );

                const updateResult = await tx.quotation.updateMany({
                    where: {
                        id,
                        status: quotation.status,
                    },
                    data: {
                        status: "ISSUED",
                        issuedAt,
                        validUntil,
                    },
                });

                if (updateResult.count !== 1) {
                    throw new Error("QUOTATION_STATUS_CHANGED");
                }

                const snapshot = await tx.quotationSnapshot.create({
                    data: {
                        quotationId: id,
                        snapshotVersion: 1,
                        snapshotData,
                        generatedAt: issuedAt,
                    },
                });

                // Complete the SLA cases covered by this issued quotation.
if (quotation.rfqId) {
    const rfqServiceIds = [
        ...new Set(
            quotation.items.flatMap((item) =>
                item.rfqServiceLinks.map(
                    (link) => link.rfqShipmentServiceId
                )
            )
        ),
    ];

    if (rfqServiceIds.length > 0) {
        const salCases = await tx.sALCase.findMany({
            where: {
                rfqShipmentServiceId: {
                    in: rfqServiceIds,
                },
                status: {
                    in: ["READY", "IN_PROGRESS"],
                },
                deliveredAt: null,
            },
            select: {
                id: true,
                rfqShipmentServiceId: true,
                serviceCategory: true,
            },
        });

        for (const salCase of salCases) {
            const completion = await tx.sALCase.updateMany({
                where: {
                    id: salCase.id,
                    status: {
                        in: ["READY", "IN_PROGRESS"],
                    },
                    deliveredAt: null,
                },
                data: {
                    status: "COMPLETED",
                    deliveredAt: issuedAt,
                },
            });

            // Create the event only when this transaction
            // successfully completes the SLA case.
            if (completion.count === 1) {
                await tx.sALEvent.create({
                    data: {
                        salCaseId: salCase.id,
                        eventType: "QUOTATION_DELIVERED",
                        eventAt: issuedAt,
                        actorId: session.user.id,
                        notes:
                            "SLA case completed when the linked quotation was successfully issued.",
                        details: {
                            quotationId: quotation.id,
                            quotationReference: quotation.reference,
                            rfqId: quotation.rfqId,
                            rfqShipmentServiceId:
                                salCase.rfqShipmentServiceId,
                            serviceCategory: salCase.serviceCategory,
                            issuedAt: issuedAt.toISOString(),
                        },
                    },
                });
            }
        }
    }
}

                // Update the source RFQ only when the quotation is successfully issued.
                if (quotation.rfqId) {
                    const rfqUpdate = await tx.rFQ.updateMany({
                        where: {
                            id: quotation.rfqId,
                            status: "READY_FOR_QUOTATION",
                        },
                        data: {
                            status: "QUOTED",
                        },
                    });

                    // If another quotation has already moved this RFQ to QUOTED,
                    // allow issuance. Any other status must prevent issuance.
                    if (rfqUpdate.count === 0) {
                        const sourceRFQ = await tx.rFQ.findUnique({
                            where: {
                                id: quotation.rfqId,
                            },
                            select: {
                                status: true,
                            },
                        });

                        if (sourceRFQ?.status !== "QUOTED") {
                            throw new Error("RFQ_NOT_AVAILABLE_FOR_QUOTATION");
                        }
                    }
                }

                return {
                    reference: quotation.reference,
                    status: "ISSUED",
                    issuedAt,
                    validUntil,
                    snapshotId: snapshot.id,
                };
            },
            {
                maxWait: 10000,
                timeout: 20000,
            }
        );

        return NextResponse.json({
            message: "Quotation issued successfully.",
            quotation: result,
        });
    } catch (error) {
        if (error.message === "QUOTATION_NOT_FOUND") {
            return NextResponse.json(
                { message: "Quotation not found." },
                { status: 404 }
            );
        }

        if (error.message === "SNAPSHOT_ALREADY_EXISTS") {
            return NextResponse.json(
                { message: "This quotation has already been issued." },
                { status: 409 }
            );
        }

        if (error.message === "APPROVAL_REQUIRED") {
            return NextResponse.json(
                {
                    message:
                        "This quotation requires COO approval before issuance.",
                },
                { status: 409 }
            );
        }

        if (error.message === "COO_APPROVAL_NOT_CONFIRMED") {
            return NextResponse.json(
                {
                    message:
                        "A confirmed COO approval record is required before issuance.",
                },
                { status: 409 }
            );
        }

        if (error.message === "INVALID_QUOTATION_STATUS") {
            return NextResponse.json(
                {
                    message:
                        "Only eligible draft or approved quotations can be issued.",
                },
                { status: 409 }
            );
        }

        if (error.message === "INVALID_VALIDITY_PERIOD") {
            return NextResponse.json(
                { message: "Quotation validity period must be positive." },
                { status: 400 }
            );
        }

        if (error.message === "QUOTATION_STATUS_CHANGED") {
            return NextResponse.json(
                {
                    message:
                        "Quotation status changed. Refresh and try again.",
                },
                { status: 409 }
            );
        }


        if (error.message === "RFQ_NOT_AVAILABLE_FOR_QUOTATION") {
            return NextResponse.json(
                {
                    message:
                        "The source RFQ is no longer available for quotation issuance.",
                },
                { status: 409 }
            );
        }

        console.error("POST quotation issue error:", error);

        return NextResponse.json(
            { message: "Unable to issue quotation." },
            { status: 500 }
        );
    }
}
