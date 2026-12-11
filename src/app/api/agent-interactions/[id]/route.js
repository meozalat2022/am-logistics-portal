
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const allowedRoles = [
  "SUPER_ADMIN",
  "OPERATIONS_SPECIALIST",
];

function validateRating(value, field) {
  const rating = Number(value);

  if (
    !Number.isInteger(rating) ||
    rating < 1 ||
    rating > 5
  ) {
    throw new Error(`${field} must be an integer between 1 and 5.`);
  }

  return rating;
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

export async function PATCH(request, { params }) {
  request.headers.get("cookie");

  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json(
        { error: "Unauthorized." },
        { status: 401 }
      );
    }

    if (!allowedRoles.includes(session.user.role)) {
      return NextResponse.json(
        { error: "You do not have permission to manage Agent interactions." },
        { status: 403 }
      );
    }

    const { id } = await params;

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

    const interaction = await prisma.agentInteraction.findUnique({
      where: { id },
      include: {
        agent: {
          select: {
            id: true,
            companyName: true,
            companyCode: true,
            isActive: true,
            companyTypes: true,
          },
        },
      },
    });

    if (!interaction) {
      return NextResponse.json(
        { error: "Agent interaction not found." },
        { status: 404 }
      );
    }

    if (interaction.promptStatus !== "PENDING") {
      return NextResponse.json(
        { error: "This interaction prompt has already been processed." },
        { status: 409 }
      );
    }

    if (
      !interaction.agent.isActive ||
      !interaction.agent.companyTypes.includes("AGENT")
    ) {
      return NextResponse.json(
        { error: "The registered Agent is inactive or no longer classified as an Agent." },
        { status: 400 }
      );
    }

    if (body.action === "DISMISS") {
      const updated = await prisma.agentInteraction.updateMany({
        where: {
          id,
          promptStatus: "PENDING",
        },
        data: {
          promptStatus: "DISMISSED",
        },
      });

      if (updated.count === 0) {
        return NextResponse.json(
          { error: "This interaction prompt has already been processed." },
          { status: 409 }
        );
      }

      return NextResponse.json({
        message: "Evaluation prompt dismissed successfully.",
        promptStatus: "DISMISSED",
      });
    }

    if (body.action !== "EVALUATE") {
      return NextResponse.json(
        { error: "Action must be DISMISS or EVALUATE." },
        { status: 400 }
      );
    }

    try {
      const responseSpeed = validateRating(
        body.responseSpeed,
        "Response Speed"
      );

      const cooperation = validateRating(
        body.cooperation,
        "Cooperation"
      );

      const quotationTimeliness = validateRating(
        body.quotationTimeliness,
        "Quotation Timeliness"
      );

      const quotationQuality = validateRating(
        body.quotationQuality,
        "Quotation Quality"
      );

      const reliability = validateRating(
        body.reliability,
        "Reliability"
      );

      const comments = optionalText(
        body.comments,
        "Comments",
        2000
      );

      const evaluation = await prisma.$transaction(async (tx) => {
        const updated = await tx.agentInteraction.updateMany({
          where: {
            id,
            promptStatus: "PENDING",
          },
          data: {
            promptStatus: "EVALUATED",
          },
        });

        if (updated.count === 0) {
          throw new Error(
            "This interaction prompt has already been processed."
          );
        }

        return tx.agentEvaluation.create({
          data: {
            agentCompanyId: interaction.agentCompanyId,
            operationId: interaction.operationId,
            interactionId: interaction.id,
            createdById: session.user.id,
            source: "INTERACTION_PROMPT",
            interactionType: interaction.interactionType,
            interactionDate: interaction.interactionDate,
            responseSpeed,
            cooperation,
            quotationTimeliness,
            quotationQuality,
            reliability,
            comments,
          },
          include: {
            agent: {
              select: {
                id: true,
                companyCode: true,
                companyName: true,
              },
            },
            createdBy: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        });
      });

      return NextResponse.json({
        message: "Agent evaluation submitted successfully.",
        evaluation,
        promptStatus: "EVALUATED",
      });
    } catch (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 400 }
      );
    }
  } catch (error) {
    console.error("PATCH Agent interaction error:", error);

    return NextResponse.json(
      { error: "Failed to process Agent interaction." },
      { status: 500 }
    );
  }
}
