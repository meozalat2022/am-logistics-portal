
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const writeRoles = [
    "SUPER_ADMIN",
    "OPERATIONS_SPECIALIST",
];

export async function POST(request, { params }) {
    try {
        const session = await getServerSession(authOptions);

        if (!session?.user) {
            return NextResponse.json(
                { error: "Unauthorized." },
                { status: 401 }
            );
        }

        if (!writeRoles.includes(session.user.role)) {
            return NextResponse.json(
                { error: "You do not have permission to void collections." },
                { status: 403 }
            );
        }

        const { operationId, collectionId } = await params;

        if (
            typeof operationId !== "string" ||
            !operationId.trim() ||
            typeof collectionId !== "string" ||
            !collectionId.trim()
        ) {
            return NextResponse.json(
                { error: "Valid operation and collection IDs are required." },
                { status: 400 }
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

        if (
            typeof body.reason !== "string" ||
            !body.reason.trim()
        ) {
            return NextResponse.json(
                { error: "A reason is required to void a collection." },
                { status: 400 }
            );
        }

        const voidReason = body.reason.trim();

        if (voidReason.length > 1000) {
            return NextResponse.json(
                { error: "Void reason cannot exceed 1000 characters." },
                { status: 400 }
            );
        }

        const result = await prisma.$transaction(
            async (tx) => {
                const financialRecord =
                    await tx.operationFinancial.findUnique({
                        where: {
                            operationId: operationId.trim(),
                        },
                        select: {
                            id: true,
                        },
                    });

                if (!financialRecord) {
                    const error = new Error(
                        "No financial record exists for this operation."
                    );
                    error.code = "FINANCIAL_RECORD_NOT_FOUND";
                    throw error;
                }

                const collection =
                    await tx.collectionTransaction.findFirst({
                        where: {
                            id: collectionId.trim(),
                            operationFinancialId: financialRecord.id,
                        },
                        select: {
                            id: true,
                            status: true,
                        },
                    });

                if (!collection) {
                    const error = new Error(
                        "Collection was not found for this operation."
                    );
                    error.code = "COLLECTION_NOT_FOUND";
                    throw error;
                }

                if (collection.status !== "POSTED") {
                    const error = new Error(
                        "Only posted collections can be voided."
                    );
                    error.code = "COLLECTION_NOT_POSTED";
                    throw error;
                }

                const updateResult =
                    await tx.collectionTransaction.updateMany({
                        where: {
                            id: collection.id,
                            operationFinancialId: financialRecord.id,
                            status: "POSTED",
                        },
                        data: {
                            status: "VOIDED",
                            voidedById: session.user.id,
                            voidedAt: new Date(),
                            voidReason,
                        },
                    });

                if (updateResult.count !== 1) {
                    const error = new Error(
                        "The collection was changed by another request. Refresh and try again."
                    );
                    error.code = "COLLECTION_CONFLICT";
                    throw error;
                }

                return tx.collectionTransaction.findUnique({
                    where: {
                        id: collection.id,
                    },
                    include: {
                        createdBy: {
                            select: {
                                id: true,
                                name: true,
                            },
                        },
                        voidedBy: {
                            select: {
                                id: true,
                                name: true,
                            },
                        },
                        allocations: {
                            include: {
                                installment: {
                                    select: {
                                        id: true,
                                        description: true,
                                        amount: true,
                                        dueDate: true,
                                    },
                                },
                            },
                        },
                    },
                });
            },
            {
                maxWait: 10000,
                timeout: 15000,
                isolationLevel: "Serializable",
            }
        );

        return NextResponse.json(
            {
                message: "Collection voided successfully.",
                collection: result,
            },
            { status: 200 }
        );
    } catch (error) {
        console.error("POST collection void error:", error);

        if (error.code === "FINANCIAL_RECORD_NOT_FOUND") {
            return NextResponse.json(
                { error: error.message },
                { status: 404 }
            );
        }

        if (error.code === "COLLECTION_NOT_FOUND") {
            return NextResponse.json(
                { error: error.message },
                { status: 404 }
            );
        }

        if (
            error.code === "COLLECTION_NOT_POSTED" ||
            error.code === "COLLECTION_CONFLICT"
        ) {
            return NextResponse.json(
                { error: error.message },
                { status: 409 }
            );
        }

        if (error.code === "P2034") {
            return NextResponse.json(
                {
                    error:
                        "A concurrent financial update occurred. Please refresh and try again.",
                },
                { status: 409 }
            );
        }

        return NextResponse.json(
            { error: "Failed to void collection." },
            { status: 500 }
        );
    }
}
