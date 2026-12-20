import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";

import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const ALLOWED_ROLES = [
  "SUPER_ADMIN",
  "OPERATIONS_SPECIALIST",
  "SALES_EXECUTIVE",
];

const OPERATIONS_ROLES = [
  "SUPER_ADMIN",
  "OPERATIONS_SPECIALIST",
];

const REQUESTABLE_STATUSES = [
  "SUBMITTED",
  "UNDER_REVIEW",
];

export async function GET(request, { params }) {
  request.headers.get("cookie");

  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized." },
        { status: 401 }
      );
    }

    if (!ALLOWED_ROLES.includes(session.user.role)) {
      return NextResponse.json(
        { error: "You do not have permission to view information requests." },
        { status: 403 }
      );
    }

    const { rfqId } = await params;

    const rfq = await prisma.rFQ.findUnique({
      where: { id: rfqId },
      select: {
        id: true,
        reference: true,
        createdById: true,
        status: true,
      },
    });

    if (!rfq) {
      return NextResponse.json(
        { error: "RFQ not found." },
        { status: 404 }
      );
    }

    if (
      session.user.role === "SALES_EXECUTIVE" &&
      rfq.createdById !== session.user.id
    ) {
      return NextResponse.json(
        { error: "You do not have permission to access this RFQ." },
        { status: 403 }
      );
    }

    const informationRequests =
      await prisma.rFQInformationRequest.findMany({
        where: { rfqId },
        orderBy: { requestedAt: "desc" },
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

    const formattedRequests = informationRequests.map((item) => ({
      ...item,
      attachments: item.attachments.map((attachment) => ({
        ...attachment,
        sizeBytes: attachment.sizeBytes.toString(),
      })),
    }));

    return NextResponse.json({
      rfq: {
        id: rfq.id,
        reference: rfq.reference,
        status: rfq.status,
      },
      informationRequests: formattedRequests,
    });
  } catch (error) {
    console.error("GET RFQ information requests error:", error);

    return NextResponse.json(
      { error: "Failed to retrieve RFQ information requests." },
      { status: 500 }
    );
  }
}

export async function POST(request, { params }) {
  request.headers.get("cookie");

  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized." },
        { status: 401 }
      );
    }

    if (!OPERATIONS_ROLES.includes(session.user.role)) {
      return NextResponse.json(
        { error: "Only Operations and Super Admin can request customer information." },
        { status: 403 }
      );
    }

    const { rfqId } = await params;

    let body;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid request body." },
        { status: 400 }
      );
    }

    const requestText =
      typeof body.requestText === "string"
        ? body.requestText.trim()
        : "";

    if (!requestText) {
      return NextResponse.json(
        { error: "Request text is required." },
        { status: 400 }
      );
    }

    if (requestText.length > 5000) {
      return NextResponse.json(
        { error: "Request text cannot exceed 5,000 characters." },
        { status: 400 }
      );
    }

    const informationRequest = await prisma.$transaction(
      async (tx) => {
        const rfq = await tx.rFQ.findUnique({
          where: { id: rfqId },
          select: {
            id: true,
            reference: true,
            status: true,
          },
        });

        if (!rfq) {
          const error = new Error("RFQ_NOT_FOUND");
          throw error;
        }

        if (!REQUESTABLE_STATUSES.includes(rfq.status)) {
          const error = new Error("RFQ_STATUS_NOT_ALLOWED");
          throw error;
        }

        const createdRequest =
          await tx.rFQInformationRequest.create({
            data: {
              rfqId: rfq.id,
              requestedById: session.user.id,
              requestText,
            },
            include: {
              requestedBy: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                },
              },
            },
          });

        await tx.rFQ.update({
          where: { id: rfq.id },
          data: {
            status: "WAITING_FOR_CUSTOMER",
            lastMeaningfulActivityAt: new Date(),
          },
        });

        await tx.rFQStatusHistory.create({
          data: {
            rfqId: rfq.id,
            oldStatus: rfq.status,
            newStatus: "WAITING_FOR_CUSTOMER",
            comments: `Customer information requested: ${requestText}`,
            changedById: session.user.id,
          },
        });

        return {
          rfqReference: rfq.reference,
          informationRequest: createdRequest,
        };
      }
    );

    return NextResponse.json(
      {
        message: "Information request created successfully.",
        ...informationRequest,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error.message === "RFQ_NOT_FOUND") {
      return NextResponse.json(
        { error: "RFQ not found." },
        { status: 404 }
      );
    }

    if (error.message === "RFQ_STATUS_NOT_ALLOWED") {
      return NextResponse.json(
        {
          error:
            "Information can only be requested for RFQs with SUBMITTED or UNDER_REVIEW status.",
        },
        { status: 409 }
      );
    }

    console.error("POST RFQ information request error:", error);

    return NextResponse.json(
      { error: "Failed to create RFQ information request." },
      { status: 500 }
    );
  }
}