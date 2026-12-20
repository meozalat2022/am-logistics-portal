
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";

import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(request, { params }) {
    try {
        const session = await getServerSession(authOptions);

        if (!session?.user?.id) {
            return NextResponse.json(
                { error: "Unauthorized." },
                { status: 401 }
            );
        }

        if (session.user.role !== "SALES_EXECUTIVE") {
            return NextResponse.json(
                {
                    error:
                        "Only the Sales Executive who created the RFQ can respond to this information request.",
                },
                { status: 403 }
            );
        }

        const { rfqId, requestId } = await params;

        if (!rfqId || !requestId) {
            return NextResponse.json(
                { error: "RFQ ID and information request ID are required." },
                { status: 400 }
            );
        }

        let body;

        try {
            body = await request.json();
        } catch {
            return NextResponse.json(
                { error: "Invalid request body." },
                { status: 400 }
            );
        }

        const responseText =
            typeof body.responseText === "string"
                ? body.responseText.trim()
                : "";

        if (responseText.length > 5000) {
            return NextResponse.json(
                {
                    error: "Response text cannot exceed 5,000 characters.",
                },
                { status: 400 }
            );
        }

        const result = await prisma.$transaction(
            async (tx) => {
                const rfq = await tx.rFQ.findFirst({
                    where: {
                        id: rfqId,
                        createdById: session.user.id,
                    },
                    select: {
                        id: true,
                        reference: true,
                        status: true,
                    },
                });

                if (!rfq) {
                    throw new Error("RFQ_NOT_FOUND");
                }

                if (rfq.status !== "WAITING_FOR_CUSTOMER") {
                    throw new Error("RFQ_NOT_WAITING_FOR_CUSTOMER");
                }

                const informationRequest =
                    await tx.rFQInformationRequest.findFirst({
                        where: {
                            id: requestId,
                            rfqId: rfq.id,
                        },
                        select: {
                            id: true,
                            status: true,
                            requestText: true,
                        },
                    });

                if (!informationRequest) {
                    throw new Error("INFORMATION_REQUEST_NOT_FOUND");
                }

                if (informationRequest.status !== "OPEN") {
                    throw new Error("INFORMATION_REQUEST_NOT_OPEN");
                }

                const uploadedAttachments =
                    await tx.rFQAttachment.count({
                        where: {
                            rfqId: rfq.id,
                            informationRequestId: informationRequest.id,
                            uploadedById: session.user.id,
                        },
                    });

                if (!responseText && uploadedAttachments === 0) {
                    throw new Error("RESPONSE_REQUIRED");
                }

                // Prevent concurrent submissions for the same request.
                const requestUpdate =
                    await tx.rFQInformationRequest.updateMany({
                        where: {
                            id: informationRequest.id,
                            rfqId: rfq.id,
                            status: "OPEN",
                        },
                        data: {
                            responseText: responseText || null,
                            respondedById: session.user.id,
                            respondedAt: new Date(),
                            status: "RESPONDED",
                        },
                    });

                if (requestUpdate.count !== 1) {
                    throw new Error("INFORMATION_REQUEST_NOT_OPEN");
                }

                const updatedRequest =
                    await tx.rFQInformationRequest.findUnique({
                        where: {
                            id: informationRequest.id,
                        },
                        include: {
                            requestedBy: {
                                select: {
                                    id: true,
                                    name: true,
                                    email: true,
                                },
                            },
                            respondedBy: {
                                select: {
                                    id: true,
                                    name: true,
                                    email: true,
                                },
                            },
                            attachments: {
                                orderBy: { createdAt: "desc" },
                                select: {
                                    id: true,
                                    category: true,
                                    evidenceType: true,
                                    description: true,
                                    originalFilename: true,
                                    mimeType: true,
                                    sizeBytes: true,
                                    uploadedBy: {
                                        select: {
                                            id: true,
                                            name: true,
                                        },
                                    },
                                    createdAt: true,
                                },
                            },
                        },
                    });

                const remainingOpenRequests =
                    await tx.rFQInformationRequest.count({
                        where: {
                            rfqId: rfq.id,
                            status: "OPEN",
                        },
                    });

                let newRFQStatus = rfq.status;

                if (remainingOpenRequests === 0) {
                    newRFQStatus = "UNDER_REVIEW";

                    const rfqUpdate = await tx.rFQ.updateMany({
                        where: {
                            id: rfq.id,
                            status: "WAITING_FOR_CUSTOMER",
                        },
                        data: {
                            status: newRFQStatus,
                            lastMeaningfulActivityAt: new Date(),
                        },
                    });

                    if (rfqUpdate.count !== 1) {
                        throw new Error("RFQ_STATUS_CHANGED");
                    }

                    await tx.rFQStatusHistory.create({
                        data: {
                            rfqId: rfq.id,
                            oldStatus: rfq.status,
                            newStatus: newRFQStatus,
                            comments:
                                "Customer information response received. All open information requests have been answered.",
                            changedById: session.user.id,
                        },
                    });
                } else {
                    await tx.rFQ.update({
                        where: { id: rfq.id },
                        data: {
                            lastMeaningfulActivityAt: new Date(),
                        },
                    });
                }

                return {
                    rfqReference: rfq.reference,
                    rfqStatus: newRFQStatus,
                    remainingOpenRequests,
                    informationRequest: updatedRequest,
                };
            },
            {
                maxWait: 10000,
                timeout: 15000,
            }
        );

        return NextResponse.json(
            {
                message:
                    "Information request response submitted successfully.",
                ...result,
                informationRequest: {
                    ...result.informationRequest,
                    attachments: result.informationRequest.attachments.map(
                        (attachment) => ({
                            ...attachment,
                            sizeBytes: attachment.sizeBytes.toString(),
                        })
                    ),
                },
            },
            { status: 200 }
        );
    } catch (error) {
        if (error.message === "RFQ_NOT_FOUND") {
            return NextResponse.json(
                { error: "RFQ not found or you do not have access to it." },
                { status: 404 }
            );
        }

        if (error.message === "RFQ_NOT_WAITING_FOR_CUSTOMER") {
            return NextResponse.json(
                {
                    error:
                        "This RFQ is not currently waiting for customer information.",
                },
                { status: 409 }
            );
        }

        if (error.message === "INFORMATION_REQUEST_NOT_FOUND") {
            return NextResponse.json(
                { error: "Information request not found." },
                { status: 404 }
            );
        }

        if (error.message === "INFORMATION_REQUEST_NOT_OPEN") {
            return NextResponse.json(
                {
                    error:
                        "This information request has already been answered or resolved.",
                },
                { status: 409 }
            );
        }

        if (error.message === "RESPONSE_REQUIRED") {
            return NextResponse.json(
                {
                    error:
                        "Please provide a written response or upload at least one supporting attachment.",
                },
                { status: 400 }
            );
        }

        if (error.message === "RFQ_STATUS_CHANGED") {
            return NextResponse.json(
                {
                    error:
                        "The RFQ status changed while submitting the response. Refresh and try again.",
                },
                { status: 409 }
            );
        }

        console.error(
            "POST RFQ information request response error:",
            error
        );

        return NextResponse.json(
            { error: "Failed to submit the information request response." },
            { status: 500 }
        );
    }
}
