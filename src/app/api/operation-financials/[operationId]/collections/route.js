
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const writeRoles = [
    "SUPER_ADMIN",
    "OPERATIONS_SPECIALIST",
];

const validPaymentMethods = [
    "CASH",
    "BANK_TRANSFER",
    "CHEQUE",
    "CARD",
    "OTHER",
];

function parseMoney(value, field) {
    if (
        (typeof value !== "string" && typeof value !== "number") ||
        !/^\d+(?:\.\d{1,2})?$/.test(String(value).trim())
    ) {
        throw new Error(
            `${field} must be a valid positive amount with up to 2 decimal places.`
        );
    }

    const normalized = String(value).trim();
    const [whole, fraction = ""] = normalized.split(".");
    const normalizedWhole = whole.replace(/^0+(?=\d)/, "");

    if (normalizedWhole.length > 16) {
        throw new Error(`${field} exceeds the maximum supported amount.`);
    }

    const cents =
        BigInt(normalizedWhole) * 100n +
        BigInt(fraction.padEnd(2, "0"));

    if (cents <= 0n) {
        throw new Error(`${field} must be greater than zero.`);
    }

    return {
        cents,
        decimal: `${normalizedWhole}.${fraction.padEnd(2, "0")}`,
    };
}

function decimalToCents(value) {
    const normalized = value.toFixed(2);
    const [whole, fraction] = normalized.split(".");

    return BigInt(whole) * 100n + BigInt(fraction);
}

function optionalText(value, field, maxLength) {
    if (value === undefined || value === null || value === "") {
        return null;
    }

    if (typeof value !== "string") {
        throw new Error(`${field} must be text.`);
    }

    const trimmed = value.trim();

    if (trimmed.length > maxLength) {
        throw new Error(`${field} cannot exceed ${maxLength} characters.`);
    }

    return trimmed || null;
}

function parseAllocations(allocations) {
    if (allocations === undefined || allocations === null) {
        return [];
    }

    if (!Array.isArray(allocations)) {
        throw new Error("Allocations must be an array.");
    }

    if (allocations.length > 100) {
        throw new Error("A maximum of 100 allocations is allowed.");
    }

    const seenInstallments = new Set();

    return allocations.map((allocation, index) => {
        const number = index + 1;

        if (
            !allocation ||
            typeof allocation !== "object" ||
            Array.isArray(allocation)
        ) {
            throw new Error(`Allocation ${number} is invalid.`);
        }

        if (
            typeof allocation.installmentId !== "string" ||
            !allocation.installmentId.trim()
        ) {
            throw new Error(
                `Allocation ${number} requires a valid installment ID.`
            );
        }

        const installmentId = allocation.installmentId.trim();

        if (seenInstallments.has(installmentId)) {
            throw new Error(
                `Installment ${installmentId} appears more than once.`
            );
        }

        seenInstallments.add(installmentId);

        const amount = parseMoney(
            allocation.amount,
            `Allocation ${number} amount`
        );

        return {
            installmentId,
            amount,
        };
    });
}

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
                { error: "You do not have permission to record collections." },
                { status: 403 }
            );
        }

        const { operationId } = await params;

        if (
            typeof operationId !== "string" ||
            !operationId.trim()
        ) {
            return NextResponse.json(
                { error: "A valid operation ID is required." },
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

        let amount;
        let collectedAt;
        let paymentMethod;
        let reference;
        let notes;
        let allocations;

        try {
            amount = parseMoney(body.amount, "Collection amount");

            if (body.collectedAt === undefined) {
                collectedAt = new Date();
            } else {
                if (
                    typeof body.collectedAt !== "string" ||
                    !body.collectedAt.trim()
                ) {
                    throw new Error("Collection date must be a valid date.");
                }

                collectedAt = new Date(body.collectedAt);

                if (Number.isNaN(collectedAt.getTime())) {
                    throw new Error("Collection date must be a valid date.");
                }
            }

            paymentMethod =
                body.paymentMethod === undefined
                    ? "OTHER"
                    : body.paymentMethod;

            if (!validPaymentMethods.includes(paymentMethod)) {
                throw new Error("Invalid collection payment method.");
            }

            reference = optionalText(body.reference, "Reference", 255);
            notes = optionalText(body.notes, "Notes", 5000);

            allocations = parseAllocations(body.allocations);

            const allocatedCents = allocations.reduce(
                (total, allocation) => total + allocation.amount.cents,
                0n
            );

            if (allocatedCents > amount.cents) {
                throw new Error(
                    "Total allocations cannot exceed the collection amount."
                );
            }
        } catch (error) {
            return NextResponse.json(
                { error: error.message },
                { status: 400 }
            );
        }

        const collection = await prisma.$transaction(
            async (tx) => {
                const financialRecord = await tx.operationFinancial.findUnique({
                    where: {
                        operationId: operationId.trim(),
                    },
                    select: {
                        id: true,
                        totalAmountDue: true,
                        currency: true,
                    },
                });

                if (!financialRecord) {
                    const error = new Error(
                        "No financial record exists for this operation."
                    );
                    error.code = "FINANCIAL_RECORD_NOT_FOUND";
                    throw error;
                }

                // Check the total posted collections against the customer receivable.
                const collectionTotals =
                    await tx.collectionTransaction.aggregate({
                        where: {
                            operationFinancialId: financialRecord.id,
                            status: "POSTED",
                        },
                        _sum: {
                            amount: true,
                        },
                    });

                const alreadyCollectedCents = collectionTotals._sum.amount
                    ? decimalToCents(collectionTotals._sum.amount)
                    : 0n;

                const totalDueCents = decimalToCents(
                    financialRecord.totalAmountDue
                );

                if (
                    alreadyCollectedCents + amount.cents >
                    totalDueCents
                ) {
                    const error = new Error(
                        "This collection would exceed the remaining customer receivable."
                    );
                    error.code = "COLLECTION_EXCEEDS_BALANCE";
                    throw error;
                }

                // Validate every installment allocation.
                if (allocations.length > 0) {
                    const installmentIds = allocations.map(
                        (allocation) => allocation.installmentId
                    );

                    const installments = await tx.paymentInstallment.findMany({
                        where: {
                            id: {
                                in: installmentIds,
                            },
                            operationFinancialId: financialRecord.id,
                        },
                        include: {
                            allocations: {
                                where: {
                                    collection: {
                                        status: "POSTED",
                                    },
                                },
                                select: {
                                    amount: true,
                                },
                            },
                        },
                    });

                    if (installments.length !== allocations.length) {
                        const error = new Error(
                            "One or more installments do not belong to this operation."
                        );
                        error.code = "INVALID_INSTALLMENT";
                        throw error;
                    }

                    const installmentMap = new Map(
                        installments.map((installment) => [
                            installment.id,
                            installment,
                        ])
                    );

                    for (const allocation of allocations) {
                        const installment = installmentMap.get(
                            allocation.installmentId
                        );

                        const allocatedSoFar = installment.allocations.reduce(
                            (total, item) =>
                                total + decimalToCents(item.amount),
                            0n
                        );

                        const outstanding =
                            decimalToCents(installment.amount) - allocatedSoFar;

                        if (allocation.amount.cents > outstanding) {
                            const error = new Error(
                                `Allocation exceeds the outstanding balance of installment ${allocation.installmentId}.`
                            );
                            error.code = "ALLOCATION_EXCEEDS_BALANCE";
                            throw error;
                        }
                    }
                }

                return tx.collectionTransaction.create({
                    data: {
                        operationFinancialId: financialRecord.id,
                        amount: amount.decimal,
                        collectedAt,
                        paymentMethod,
                        reference,
                        notes,
                        status: "POSTED",
                        createdById: session.user.id,

                        allocations: {
                            create: allocations.map((allocation) => ({
                                installment: {
                                    connect: {
                                        id: allocation.installmentId,
                                    },
                                },
                                amount: allocation.amount.decimal,
                            })),
                        },
                    },
                    include: {
                        createdBy: {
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
                message: "Collection recorded successfully.",
                collection,
            },
            { status: 201 }
        );
    } catch (error) {
        console.error("POST collection error:", error);

        if (error.code === "FINANCIAL_RECORD_NOT_FOUND") {
            return NextResponse.json(
                { error: error.message },
                { status: 404 }
            );
        }

        if (
            error.code === "COLLECTION_EXCEEDS_BALANCE" ||
            error.code === "ALLOCATION_EXCEEDS_BALANCE" ||
            error.code === "INVALID_INSTALLMENT"
        ) {
            return NextResponse.json(
                { error: error.message },
                { status: 400 }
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

        if (error.code === "P2002") {
            return NextResponse.json(
                { error: "A conflicting collection allocation was detected." },
                { status: 409 }
            );
        }

        return NextResponse.json(
            { error: "Failed to record collection." },
            { status: 500 }
        );
    }
}
