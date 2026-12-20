
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";

import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const OPERATIONS_ROLES = [
  "SUPER_ADMIN",
  "OPERATIONS_SPECIALIST",
];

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
        {
          error:
            "Only Operations and Super Admin can mark an RFQ as ready for quotation.",
        },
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

    if (body.confirmReviewed !== true) {
      return NextResponse.json(
        {
          error:
            "You must confirm that the shipment requirements and supporting documents have been reviewed.",
        },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const rfq = await tx.rFQ.findUnique({
        where: { id: rfqId },
        select: {
          id: true,
          reference: true,
          status: true,
          shipments: {
            select: {
              id: true,
              services: {
                select: {
                  id: true,
                },
              },
            },
          },
          informationRequests: {
            select: {
              id: true,
              status: true,
            },
          },
          attachments: {
            where: {
              category: "CUSTOMER_REQUEST_EVIDENCE",
            },
            select: {
              id: true,
              evidenceType: true,
              description: true,
            },
          },
        },
      });

      if (!rfq) {
        throw new Error("RFQ_NOT_FOUND");
      }

      if (rfq.status !== "UNDER_REVIEW") {
        throw new Error("RFQ_STATUS_NOT_ALLOWED");
      }

      if (
        rfq.informationRequests.some(
          (item) => item.status !== "RESOLVED"
        )
      ) {
        throw new Error("INFORMATION_REQUESTS_NOT_RESOLVED");
      }

      if (rfq.shipments.length === 0) {
        throw new Error("NO_SHIPMENTS");
      }

      const shipmentWithoutServices = rfq.shipments.some(
        (shipment) => shipment.services.length === 0
      );

      if (shipmentWithoutServices) {
        throw new Error("SHIPMENT_WITHOUT_SERVICES");
      }

      if (rfq.attachments.length === 0) {
        throw new Error("CUSTOMER_EVIDENCE_REQUIRED");
      }

      const invalidEvidence = rfq.attachments.some(
        (attachment) =>
          !attachment.evidenceType ||
          (
            attachment.evidenceType === "OTHER" &&
            !attachment.description?.trim()
          )
      );

      if (invalidEvidence) {
        throw new Error("INVALID_CUSTOMER_EVIDENCE");
      }

      const updated = await tx.rFQ.updateMany({
        where: {
          id: rfq.id,
          status: "UNDER_REVIEW",
        },
        data: {
          status: "READY_FOR_QUOTATION",
          lastMeaningfulActivityAt: new Date(),
        },
      });

      if (updated.count !== 1) {
        throw new Error("RFQ_STATUS_CONFLICT");
      }

      await tx.rFQStatusHistory.create({
        data: {
          rfqId: rfq.id,
          oldStatus: "UNDER_REVIEW",
          newStatus: "READY_FOR_QUOTATION",
          comments:
            "Operations confirmed that shipment requirements and supporting documents have been reviewed and the RFQ is ready for quotation.",
          changedById: session.user.id,
        },
      });

      return {
        id: rfq.id,
        reference: rfq.reference,
        status: "READY_FOR_QUOTATION",
      };
    });

    return NextResponse.json({
      message: "RFQ marked as ready for quotation successfully.",
      rfq: result,
    });
  } catch (error) {
    const errors = {
      RFQ_NOT_FOUND: {
        status: 404,
        message: "RFQ not found.",
      },
      RFQ_STATUS_NOT_ALLOWED: {
        status: 409,
        message:
          "Only RFQs with UNDER_REVIEW status can be marked as ready for quotation.",
      },
      INFORMATION_REQUESTS_NOT_RESOLVED: {
        status: 409,
        message:
          "All information requests must be resolved before the RFQ can proceed.",
      },
      NO_SHIPMENTS: {
        status: 409,
        message:
          "At least one shipment is required before the RFQ can proceed.",
      },
      SHIPMENT_WITHOUT_SERVICES: {
        status: 409,
        message:
          "Every shipment must have at least one service.",
      },
      CUSTOMER_EVIDENCE_REQUIRED: {
        status: 409,
        message:
          "Customer request evidence must be attached before the RFQ can proceed.",
      },
      INVALID_CUSTOMER_EVIDENCE: {
        status: 409,
        message:
          "Customer request evidence must have an evidence type. Evidence type OTHER also requires a description.",
      },
      RFQ_STATUS_CONFLICT: {
        status: 409,
        message:
          "The RFQ status changed during this operation. Refresh and try again.",
      },
    };

    const knownError = errors[error.message];

    if (knownError) {
      return NextResponse.json(
        { error: knownError.message },
        { status: knownError.status }
      );
    }

    console.error("POST RFQ ready-for-quotation error:", error);

    return NextResponse.json(
      { error: "Failed to mark RFQ as ready for quotation." },
      { status: 500 }
    );
  }
}
