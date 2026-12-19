
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const SUBMIT_ROLES = ["SUPER_ADMIN", "OPERATIONS_SPECIALIST"];

// grossProfitMargin is stored as a percentage with four decimal places.
// 10.0000% = 100000; 15.0000% = 150000.
const APPROVAL_THRESHOLD = 100000n;
const WARNING_THRESHOLD = 150000n;

function parseMargin(value) {
  const input = String(value ?? "").trim();

  if (!/^-?\d+(\.\d{1,4})?$/.test(input)) {
    throw new Error("INVALID_GP_MARGIN");
  }

  const negative = input.startsWith("-");
  const unsigned = negative ? input.slice(1) : input;
  const [whole, fraction = ""] = unsigned.split(".");

  const scaled =
    BigInt(whole) * 10000n +
    BigInt((fraction + "0000").slice(0, 4));

  return negative ? -scaled : scaled;
}

export async function POST(request, { params }) {
  request.headers.get("cookie");

  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json(
        { message: "Unauthorized" },
        { status: 401 }
      );
    }

    if (!SUBMIT_ROLES.includes(session.user.role)) {
      return NextResponse.json(
        { message: "You do not have permission to submit quotations" },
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

    const result = await prisma.$transaction(
      async (tx) => {
        const quotation = await tx.quotation.findUnique({
          where: { id },
          select: {
            id: true,
            reference: true,
            status: true,
            grossProfitMargin: true,
          },
        });

        if (!quotation) {
          throw new Error("QUOTATION_NOT_FOUND");
        }

        if (quotation.status !== "DRAFT") {
          throw new Error("QUOTATION_NOT_DRAFT");
        }

        const margin = parseMargin(quotation.grossProfitMargin);

        // Below 10%: COO approval is mandatory.
        if (margin < APPROVAL_THRESHOLD) {
          const approver = await tx.user.findFirst({
            where: {
              role: "SUPER_ADMIN",
              isActive: true,
            },
            orderBy: {
              createdAt: "asc",
            },
            select: {
              id: true,
            },
          });

          if (!approver) {
            throw new Error("NO_ACTIVE_SUPER_ADMIN");
          }

          const existingApproval =
            await tx.quotationApproval.findUnique({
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

          if (existingApproval) {
            if (existingApproval.decision !== "PENDING") {
              throw new Error("EXISTING_APPROVAL_CONFLICT");
            }

            await tx.quotationApproval.update({
              where: {
                id: existingApproval.id,
              },
              data: {
                assignedToId: approver.id,
              },
            });
          } else {
            await tx.quotationApproval.create({
              data: {
                quotationId: id,
                requiredApprover: "COO",
                assignedToId: approver.id,
                decision: "PENDING",
              },
            });
          }

          const updateResult = await tx.quotation.updateMany({
            where: {
              id,
              status: "DRAFT",
            },
            data: {
              status: "PENDING_APPROVAL",
            },
          });

          if (updateResult.count !== 1) {
            throw new Error("QUOTATION_STATUS_CHANGED");
          }

          const updatedQuotation =
            await tx.quotation.findUnique({
              where: { id },
              include: {
                approvals: true,
              },
            });

          return {
            type: "PENDING_APPROVAL",
            quotation: updatedQuotation,
          };
        }

        // 10% to below 15%: warning only.
        // 15% or above: no approval required.
        // Both remain DRAFT until the separate Issue action.
        return {
          type:
            margin < WARNING_THRESHOLD
              ? "WARNING"
              : "NO_APPROVAL_REQUIRED",
          quotation,
        };
      },
      {
        maxWait: 10000,
        timeout: 20000,
      }
    );

    if (result.type === "PENDING_APPROVAL") {
      return NextResponse.json({
        message:
          "Quotation submitted successfully and is awaiting COO approval",
        quotation: result.quotation,
        approvalRequired: true,
        status: "PENDING_APPROVAL",
      });
    }

    if (result.type === "WARNING") {
      return NextResponse.json({
        message:
          "GP margin is below 15%. A warning applies, but approval is not required. The quotation remains a draft until issued.",
        quotation: result.quotation,
        approvalRequired: false,
        warning: true,
        status: "DRAFT",
      });
    }

    return NextResponse.json({
      message:
        "No approval is required. The quotation remains a draft until issued.",
      quotation: result.quotation,
      approvalRequired: false,
      warning: false,
      status: "DRAFT",
    });
  } catch (error) {
    if (error.message === "QUOTATION_NOT_FOUND") {
      return NextResponse.json(
        { message: "Quotation not found" },
        { status: 404 }
      );
    }

    if (error.message === "QUOTATION_NOT_DRAFT") {
      return NextResponse.json(
        { message: "Only draft quotations can be submitted" },
        { status: 409 }
      );
    }

    if (error.message === "NO_ACTIVE_SUPER_ADMIN") {
      return NextResponse.json(
        {
          message:
            "No active Super Admin account is available to receive the approval request",
        },
        { status: 409 }
      );
    }

    if (error.message === "EXISTING_APPROVAL_CONFLICT") {
      return NextResponse.json(
        {
          message:
            "An existing approval record has already been decided. The quotation requires administrative review.",
        },
        { status: 409 }
      );
    }

    if (error.message === "QUOTATION_STATUS_CHANGED") {
      return NextResponse.json(
        {
          message:
            "The quotation status changed during submission. Please refresh and try again.",
        },
        { status: 409 }
      );
    }

    if (error.message === "INVALID_GP_MARGIN") {
      console.error("Invalid quotation GP margin:", error);

      return NextResponse.json(
        { message: "Quotation GP margin is invalid" },
        { status: 500 }
      );
    }

    console.error("POST quotation submission error:", error);

    return NextResponse.json(
      { message: "Unable to submit quotation" },
      { status: 500 }
    );
  }
}
