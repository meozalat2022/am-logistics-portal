
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const ACCEPT_ROLES = ["SUPER_ADMIN", "OPERATIONS_SPECIALIST"];

const ACCEPTANCE_METHODS = [
    "EMAIL",
    "SIGNED_DOCUMENT",
    "CUSTOMER_PORTAL",
    "WHATSAPP",
    "OTHER",
];

export async function POST(request, { params }) {
    try {
        const session = await getServerSession(authOptions);

        if (!session?.user) {
            return NextResponse.json(
                { message: "Unauthorized." },
                { status: 401 }
            );
        }

        if (!ACCEPT_ROLES.includes(session.user.role)) {
            return NextResponse.json(
                {
                    message:
                        "You do not have permission to record customer acceptance.",
                },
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

        const body = await request.json();

        const acceptedByName =
            typeof body.acceptedByName === "string"
                ? body.acceptedByName.trim()
                : "";

        const acceptedByEmail =
            typeof body.acceptedByEmail === "string"
                ? body.acceptedByEmail.trim()
                : "";

        const acceptanceMethod = body.acceptanceMethod;

        const acceptanceReference =
            typeof body.acceptanceReference === "string"
                ? body.acceptanceReference.trim()
                : "";

        const acceptanceNotes =
            typeof body.acceptanceNotes === "string"
                ? body.acceptanceNotes.trim()
                : "";

        if (!acceptedByName) {
            return NextResponse.json(
                { message: "Customer representative name is required." },
                { status: 400 }
            );
        }

        if (!ACCEPTANCE_METHODS.includes(acceptanceMethod)) {
            return NextResponse.json(
                { message: "A valid acceptance method is required." },
                { status: 400 }
            );
        }

        if (
            acceptedByEmail &&
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(acceptedByEmail)
        ) {
            return NextResponse.json(
                { message: "Please provide a valid customer email address." },
                { status: 400 }
            );
        }

        let acceptanceDate = new Date();

        if (body.acceptanceDate !== undefined) {
            acceptanceDate = new Date(body.acceptanceDate);

            if (Number.isNaN(acceptanceDate.getTime())) {
                return NextResponse.json(
                    { message: "Invalid acceptance date." },
                    { status: 400 }
                );
            }
        }

        const result = await prisma.$transaction(
            async (tx) => {
                const quotation = await tx.quotation.findUnique({
                    where: { id },
                    select: {
                        id: true,
                        reference: true,
                        status: true,
                        validUntil: true,
                        acceptance: {
                            select: {
                                id: true,
                            },
                        },
                    },
                });

                if (!quotation) {
                    throw new Error("QUOTATION_NOT_FOUND");
                }

                if (quotation.acceptance) {
                    throw new Error("ACCEPTANCE_ALREADY_RECORDED");
                }

                if (quotation.status !== "ISSUED") {
                    throw new Error("INVALID_QUOTATION_STATUS");
                }

                if (
                    quotation.validUntil &&
                    new Date() > quotation.validUntil
                ) {
                    throw new Error("QUOTATION_EXPIRED");
                }

                const updateResult = await tx.quotation.updateMany({
                    where: {
                        id,
                        status: "ISSUED",
                    },
                    data: {
                        status: "ACCEPTED",
                    },
                });

                if (updateResult.count !== 1) {
                    throw new Error("QUOTATION_STATUS_CHANGED");
                }

                const acceptance =
                    await tx.quotationAcceptance.create({
                        data: {
                            quotationId: id,
                            acceptedByName,
                            acceptedByEmail: acceptedByEmail || null,
                            acceptanceDate,
                            acceptanceMethod,
                            acceptanceReference:
                                acceptanceReference || null,
                            acceptanceNotes: acceptanceNotes || null,
                            recordedById: session.user.id,
                        },
                    });

                return {
                    reference: quotation.reference,
                    status: "ACCEPTED",
                    acceptance: {
                        id: acceptance.id,
                        acceptedByName: acceptance.acceptedByName,
                        acceptedByEmail: acceptance.acceptedByEmail,
                        acceptanceDate:
                            acceptance.acceptanceDate.toISOString(),
                        acceptanceMethod:
                            acceptance.acceptanceMethod,
                        acceptanceReference:
                            acceptance.acceptanceReference,
                        acceptanceNotes:
                            acceptance.acceptanceNotes,
                    },
                };
            },
            {
    maxWait: 30000,
    timeout: 20000,
}
        );

        return NextResponse.json({
            message: "Customer acceptance recorded successfully.",
            quotation: result,
        });
    } catch (error) {
        if (error.message === "QUOTATION_NOT_FOUND") {
            return NextResponse.json(
                { message: "Quotation not found." },
                { status: 404 }
            );
        }

        if (error.message === "ACCEPTANCE_ALREADY_RECORDED") {
            return NextResponse.json(
                {
                    message:
                        "Customer acceptance has already been recorded for this quotation.",
                },
                { status: 409 }
            );
        }

        if (error.message === "INVALID_QUOTATION_STATUS") {
            return NextResponse.json(
                {
                    message:
                        "Only issued quotations can be marked as accepted.",
                },
                { status: 409 }
            );
        }

        if (error.message === "QUOTATION_EXPIRED") {
            return NextResponse.json(
                {
                    message:
                        "This quotation has expired and cannot be accepted.",
                },
                { status: 409 }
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

        console.error("POST quotation acceptance error:", error);

        return NextResponse.json(
            { message: "Unable to record customer acceptance." },
            { status: 500 }
        );
    }
}
