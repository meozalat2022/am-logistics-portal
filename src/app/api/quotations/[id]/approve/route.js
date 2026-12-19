
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const APPROVAL_ROLE = "SUPER_ADMIN";
const MAX_COMMENTS_LENGTH = 2000;

function clean(value) {
  return typeof value === "string" ? value.trim() : "";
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

    if (session.user.role !== APPROVAL_ROLE) {
      return NextResponse.json(
        { message: "Only Super Admin can decide quotation approvals" },
        { status: 403 }
      );
    }

    const { id } = await params;

    if (!id) {
      return NextResponse.json(
        { message: "Quotation ID is required" },
        { status: 400 }
      );
    }

    const body = await request.json();
    const decision = clean(body.decision).toUpperCase();
    const comments = clean(body.comments);

    if (!["APPROVED", "REJECTED"].includes(decision)) {
      return NextResponse.json(
        { message: "Decision must be APPROVED or REJECTED" },
        { status: 400 }
      );
    }

    if (decision === "REJECTED" && !comments) {
      return NextResponse.json(
        { message: "A reason is required when rejecting a quotation" },
        { status: 400 }
      );
    }

    if (comments.length > MAX_COMMENTS_LENGTH) {
      return NextResponse.json(
        {
          message: `Comments cannot exceed ${MAX_COMMENTS_LENGTH} characters`,
        },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(
      async (tx) => {
        const quotation = await tx.quotation.findUnique({
          where: { id },
          select: {
            id: true,
            reference: true,
            status: true,
          },
        });

        if (!quotation) {
          throw new Error("QUOTATION_NOT_FOUND");
        }

        if (quotation.status !== "PENDING_APPROVAL") {
          throw new Error("QUOTATION_NOT_PENDING");
        }

        const approval = await tx.quotationApproval.findUnique({
          where: {
            quotationId_requiredApprover: {
              quotationId: id,
              requiredApprover: "COO",
            },
          },
          select: {
            id: true,
            decision: true,
          },
        });

        if (!approval) {
          throw new Error("APPROVAL_RECORD_NOT_FOUND");
        }

        if (approval.decision !== "PENDING") {
          throw new Error("APPROVAL_ALREADY_DECIDED");
        }

        const now = new Date();
        const nextQuotationStatus =
          decision === "APPROVED" ? "APPROVED" : "REJECTED";

        // Conditional update prevents a second decision from overwriting
        // an approval already processed by another request.
        const approvalUpdate = await tx.quotationApproval.updateMany({
          where: {
            id: approval.id,
            decision: "PENDING",
          },
          data: {
            decision,
            comments: comments || null,
            decidedById: session.user.id,
            decisionDate: now,
          },
        });

        if (approvalUpdate.count !== 1) {
          throw new Error("APPROVAL_ALREADY_DECIDED");
        }

        const quotationUpdate = await tx.quotation.updateMany({
          where: {
            id,
            status: "PENDING_APPROVAL",
          },
          data: {
            status: nextQuotationStatus,
          },
        });

        if (quotationUpdate.count !== 1) {
          throw new Error("QUOTATION_STATUS_CHANGED");
        }

        return tx.quotation.findUnique({
          where: { id },
          include: {
            approvals: {
              include: {
                assignedTo: {
                  select: {
                    id: true,
                    name: true,
                    email: true,
                  },
                },
                decidedBy: {
                  select: {
                    id: true,
                    name: true,
                    email: true,
                  },
                },
              },
            },
          },
        });
      },
      {
        maxWait: 10000,
        timeout: 20000,
      }
    );

    return NextResponse.json({
      message:
        decision === "APPROVED"
          ? "Quotation approved successfully"
          : "Quotation rejected successfully",
      quotation: result,
    });
  } catch (error) {
    if (error.message === "QUOTATION_NOT_FOUND") {
      return NextResponse.json(
        { message: "Quotation not found" },
        { status: 404 }
      );
    }

    if (error.message === "QUOTATION_NOT_PENDING") {
      return NextResponse.json(
        {
          message:
            "Only quotations awaiting approval can receive an approval decision",
        },
        { status: 409 }
      );
    }

    if (error.message === "APPROVAL_RECORD_NOT_FOUND") {
      return NextResponse.json(
        { message: "Pending approval record was not found" },
        { status: 409 }
      );
    }

    if (error.message === "APPROVAL_ALREADY_DECIDED") {
      return NextResponse.json(
        { message: "This approval has already been decided" },
        { status: 409 }
      );
    }

    if (error.message === "QUOTATION_STATUS_CHANGED") {
      return NextResponse.json(
        {
          message:
            "The quotation status changed while processing the decision. Refresh and try again.",
        },
        { status: 409 }
      );
    }

    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { message: "Invalid request body" },
        { status: 400 }
      );
    }

    console.error("POST quotation approval error:", error);

    return NextResponse.json(
      { message: "Unable to process quotation approval" },
      { status: 500 }
    );
  }
}
