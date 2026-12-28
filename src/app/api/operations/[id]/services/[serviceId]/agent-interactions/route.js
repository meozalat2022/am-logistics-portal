import { NextResponse, connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/apiAuth";

const allowedRoles = [
  "SUPER_ADMIN",
  "OPERATIONS_SPECIALIST",
];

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

export async function POST(request, { params }) {
  await connection();

  try {
    const { user, response } = await requireApiUser();

    if (response) {
      return NextResponse.json(
        { error: "Unauthorized." },
        { status: 401 }
      );
    }

    if (!allowedRoles.includes(user.role)) {
      return NextResponse.json(
        { error: "You do not have permission to record Agent interactions." },
        { status: 403 }
      );
    }

    const { id, serviceId } = await params;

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

    const service = await prisma.operationService.findFirst({
      where: {
        id: serviceId,
        operationId: id,
        isArchived: false,
      },
      select: {
        id: true,
        operationId: true,
        agentCompanyId: true,
        agentCompany: {
          select: {
            id: true,
            companyName: true,
            companyCode: true,
            companyTypes: true,
            isActive: true,
          },
        },
      },
    });

    if (!service) {
      return NextResponse.json(
        { error: "Active service not found in this Operation." },
        { status: 404 }
      );
    }

    if (
      !service.agentCompanyId ||
      !service.agentCompany ||
      !service.agentCompany.isActive ||
      !service.agentCompany.companyTypes.includes("AGENT")
    ) {
      return NextResponse.json(
        { error: "This service does not have a valid registered Agent." },
        { status: 400 }
      );
    }

    try {
      const notes = optionalText(body.notes, "Interaction notes", 2000);

      const interaction = await prisma.agentInteraction.create({
        data: {
          agentCompanyId: service.agentCompanyId,
          operationId: service.operationId,
          serviceId: service.id,
          createdById: user.id,
          interactionType: "QUOTATION_RESPONSE",
          interactionDate: new Date(),
          notes,
          promptStatus: "PENDING",
        },
        include: {
          agent: {
            select: {
              id: true,
              companyCode: true,
              companyName: true,
            },
          },
          operation: {
            select: {
              id: true,
              reference: true,
            },
          },
          service: {
            select: {
              id: true,
              serviceType: true,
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

      return NextResponse.json(
        {
          message: "Agent interaction recorded successfully.",
          interaction,
        },
        { status: 201 }
      );
    } catch (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 400 }
      );
    }
  } catch (error) {
    console.error("POST Agent interaction error:", error);

    return NextResponse.json(
      { error: "Failed to record Agent interaction." },
      { status: 500 }
    );
  }
}
