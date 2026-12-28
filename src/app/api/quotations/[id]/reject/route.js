
import { NextResponse, connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/apiAuth";

const REJECT_ROLES = ["SUPER_ADMIN", "OPERATIONS_SPECIALIST"];

export async function POST(request, { params }) {
    await connection();

    try {
        const { user, response } = await requireApiUser();

        if (response) return response;

        if (!REJECT_ROLES.includes(user.role)) {
            return NextResponse.json(
                {
                    message:
                        "You do not have permission to record customer rejection.",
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

        const rejectedByName =
            typeof body.rejectedByName === "string"
                ? body.rejectedByName.trim()
                : "";

        const rejectedByEmail =
            typeof body.rejectedByEmail === "string"
                ? body.rejectedByEmail.trim()
                : "";

        const rejectionReason =
            typeof body.rejectionReason === "string"
                ? body.rejectionReason.trim()
                : "";

        if (!rejectedByName) {
            return NextResponse.json(
                { message: "Customer representative name is required." },
                { status: 400 }
            );
        }

        if (!rejectionReason) {
            return NextResponse.json(
                { message: "Customer rejection reason is required." },
                { status: 400 }
            );
        }

        if (
            rejectedByEmail &&
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rejectedByEmail)
        ) {
            return NextResponse.json(
                { message: "Please provide a valid customer email address." },
                { status: 400 }
            );
        }

        let rejectionDate = new Date();

        if (body.rejectionDate !== undefined) {
            rejectionDate = new Date(body.rejectionDate);

            if (Number.isNaN(rejectionDate.getTime())) {
                return NextResponse.json(
                    { message: "Invalid rejection date." },
                    { status: 400 }
                );
            }

            if (rejectionDate > new Date()) {
                return NextResponse.json(
                    { message: "Rejection date cannot be in the future." },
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
                        rejection: {
                            select: { id: true },
                        },
                        acceptance: {
                            select: { id: true },
                        },
                    },
                });

                if (!quotation) {
                    throw new Error("QUOTATION_NOT_FOUND");
                }

                if (quotation.rejection) {
                    throw new Error("REJECTION_ALREADY_RECORDED");
                }

                if (quotation.acceptance || quotation.status === "ACCEPTED") {
                    throw new Error("QUOTATION_ALREADY_ACCEPTED");
                }

                if (quotation.status !== "ISSUED") {
                    throw new Error("INVALID_QUOTATION_STATUS");
                }

                const updateResult = await tx.quotation.updateMany({
                    where: {
                        id,
                        status: "ISSUED",
                    },
                    data: {
                        status: "REJECTED",
                    },
                });

                if (updateResult.count !== 1) {
                    throw new Error("QUOTATION_STATUS_CHANGED");
                }

                const rejection =
                    await tx.quotationRejection.create({
                        data: {
                            quotationId: id,
                            rejectedByName,
                            rejectedByEmail: rejectedByEmail || null,
                            rejectionReason,
                            rejectionDate,
                            recordedById: user.id,
                        },
                    });

                return {
                    reference: quotation.reference,
                    status: "REJECTED",
                    rejection: {
                        id: rejection.id,
                        rejectedByName: rejection.rejectedByName,
                        rejectedByEmail: rejection.rejectedByEmail,
                        rejectionReason: rejection.rejectionReason,
                        rejectionDate:
                            rejection.rejectionDate.toISOString(),
                    },
                };
            },
            {
                maxWait: 30000,
                timeout: 20000,
            }
        );

        return NextResponse.json({
            message: "Customer rejection recorded successfully.",
            quotation: result,
        });
    } catch (error) {
        if (error.message === "QUOTATION_NOT_FOUND") {
            return NextResponse.json(
                { message: "Quotation not found." },
                { status: 404 }
            );
        }

        if (error.message === "REJECTION_ALREADY_RECORDED") {
            return NextResponse.json(
                {
                    message:
                        "Customer rejection has already been recorded for this quotation.",
                },
                { status: 409 }
            );
        }

        if (error.message === "QUOTATION_ALREADY_ACCEPTED") {
            return NextResponse.json(
                {
                    message:
                        "An accepted quotation cannot be marked as customer-rejected.",
                },
                { status: 409 }
            );
        }

        if (error.message === "INVALID_QUOTATION_STATUS") {
            return NextResponse.json(
                {
                    message:
                        "Only issued quotations can be marked as customer-rejected.",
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

        if (error instanceof SyntaxError) {
            return NextResponse.json(
                { message: "Invalid request body." },
                { status: 400 }
            );
        }

        console.error("POST quotation rejection error:", error);

        return NextResponse.json(
            { message: "Unable to record customer rejection." },
            { status: 500 }
        );
    }
}
