
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(request, { params }) {
    try {
        const session = await getServerSession(authOptions);

        if (!session?.user) {
            return NextResponse.json(
                { message: "Unauthorized." },
                { status: 401 }
            );
        }

        if (
            !["SUPER_ADMIN", "OPERATIONS_SPECIALIST"].includes(
                session.user.role
            )
        ) {
            return NextResponse.json(
                {
                    message:
                        "You do not have permission to start an RFQ review.",
                },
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

        let body = {};

        try {
            body = await request.json();
        } catch {
            // Comments are optional.
        }

        const comments =
            typeof body.comments === "string"
                ? body.comments.trim().slice(0, 2000)
                : "";

        const result = await prisma.$transaction(
            async (tx) => {
                const existing = await tx.rFQ.findUnique({
                    where: { id: rfqId },
                    select: {
                        id: true,
                        reference: true,
                        status: true,
                    },
                });

                if (!existing) {
                    throw new Error("RFQ_NOT_FOUND");
                }

                if (existing.status !== "SUBMITTED") {
                    throw new Error("RFQ_NOT_SUBMITTED");
                }

                const updated = await tx.rFQ.updateMany({
                    where: {
                        id: rfqId,
                        status: "SUBMITTED",
                    },
                    data: {
                        status: "UNDER_REVIEW",
                    },
                });

                if (updated.count !== 1) {
                    throw new Error("RFQ_STATUS_CHANGED");
                }

                await tx.rFQStatusHistory.create({
                    data: {
                        rfqId,
                        oldStatus: "SUBMITTED",
                        newStatus: "UNDER_REVIEW",
                        comments:
                            comments ||
                            "RFQ accepted for Operations review.",
                        changedById: session.user.id,
                    },
                });

                return {
                    id: existing.id,
                    reference: existing.reference,
                    oldStatus: "SUBMITTED",
                    status: "UNDER_REVIEW",
                };
            },
            {
                maxWait: 10000,
                timeout: 15000,
            }
        );

        return NextResponse.json({
            message: "RFQ successfully moved to Under Review.",
            rfq: result,
        });
    } catch (error) {
        if (error.message === "RFQ_NOT_FOUND") {
            return NextResponse.json(
                { message: "RFQ not found." },
                { status: 404 }
            );
        }

        if (
            error.message === "RFQ_NOT_SUBMITTED" ||
            error.message === "RFQ_STATUS_CHANGED"
        ) {
            return NextResponse.json(
                {
                    message:
                        "This RFQ is no longer in Submitted status. Refresh the page and try again.",
                },
                { status: 409 }
            );
        }

        console.error("Start RFQ review error:", error);

        return NextResponse.json(
            { message: "Unable to start RFQ review." },
            { status: 500 }
        );
    }
}
