
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const allowedRoles = [
  "SUPER_ADMIN",
  "OPERATIONS_SPECIALIST",
];

const validStatuses = [
  "OPEN",
  "IN_PROGRESS",
  "COMPLETED",
  "ON_HOLD",
  "CANCELLED",
];

function optionalText(value, field, maxLength) {
  if (typeof value !== "string") {
    throw new Error(`${field} must be text.`);
  }

  const trimmed = value.trim();

  if (trimmed.length > maxLength) {
    throw new Error(`${field} cannot exceed ${maxLength} characters.`);
  }

  return trimmed || null;
}

// Preserve the existing Operations frontend response format.
function presentOperation(operation) {
  const { company, ...rest } = operation;

  return {
    ...rest,
    customerId: operation.companyId,
    customer: company,
  };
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
        { error: "You do not have permission to update operations." },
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

    const existing = await prisma.operation.findUnique({
      where: { id },
      select: {
        id: true,
        reference: true,
        status: true,
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Operation not found." },
        { status: 404 }
      );
    }

    const data = {};

    let statusNote = null;
    let statusChanged = false;

    try {
      if (Object.hasOwn(body, "customerId")) {
        if (
          typeof body.customerId !== "string" ||
          !body.customerId.trim()
        ) {
          throw new Error("A valid customer is required.");
        }

        const company = await prisma.company.findFirst({
          where: {
            id: body.customerId.trim(),
            companyTypes: { has: "CUSTOMER" },
            isActive: true,
          },
          select: { id: true },
        });

        if (!company) {
          throw new Error("Customer does not exist or is inactive.");
        }

        data.companyId = company.id;
      }

      if (Object.hasOwn(body, "title")) {
        data.title =
          body.title === null || body.title === ""
            ? null
            : optionalText(body.title, "Title", 255);
      }

      if (Object.hasOwn(body, "description")) {
        data.description =
          body.description === null || body.description === ""
            ? null
            : optionalText(body.description, "Description", 2000);
      }

      if (Object.hasOwn(body, "notes")) {
        data.notes =
          body.notes === null || body.notes === ""
            ? null
            : optionalText(body.notes, "Notes", 5000);
      }

      if (Object.hasOwn(body, "status")) {
        if (!validStatuses.includes(body.status)) {
          throw new Error("Invalid operation status.");
        }

        data.status = body.status;
        statusChanged = body.status !== existing.status;

        if (statusChanged) {
          statusNote = optionalText(
            body.statusNote ?? "",
            "Status note",
            2000
          );
        }
      }
    } catch (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 400 }
      );
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json(
        { error: "No valid fields were provided for updating." },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(
      async (tx) => {
        let completionTransition = false;

        if (Object.hasOwn(data, "status")) {
          // Only update if the status has not changed since it was read.
          // This prevents concurrent requests from creating incorrect history.
          const transition = await tx.operation.updateMany({
            where: {
              id,
              status: existing.status,
            },
            data,
          });

          if (transition.count !== 1) {
            const conflict = new Error(
              "The operation was updated by another user. Please refresh and try again."
            );
            conflict.code = "OPERATION_STATUS_CONFLICT";
            throw conflict;
          }

          completionTransition =
            statusChanged && data.status === "COMPLETED";

          // Record only genuine status changes.
          if (statusChanged) {
            await tx.operationStatusHistory.create({
              data: {
                operationId: id,
                status: data.status,
                note: statusNote,
                changedById: session.user.id,
              },
            });
          }
        } else {
          await tx.operation.update({
            where: { id },
            data,
          });
        }

        // Preserve the existing Agent Interaction workflow:
        // create pending interactions only when the operation
        // genuinely transitions to COMPLETED.
        if (completionTransition) {
          const services = await tx.operationService.findMany({
            where: {
              operationId: id,
              isArchived: false,
              agentCompanyId: { not: null },
              agentCompany: {
                isActive: true,
                companyTypes: { has: "AGENT" },
              },
            },
            select: {
              id: true,
              agentCompanyId: true,
            },
          });

          if (services.length > 0) {
            await tx.agentInteraction.createMany({
              data: services.map((service) => ({
                agentCompanyId: service.agentCompanyId,
                operationId: id,
                serviceId: service.id,
                createdById: session.user.id,
                interactionType: "OPERATION_COMPLETION",
                interactionDate: new Date(),
                notes: "Operation completed.",
                promptStatus: "PENDING",
              })),
            });
          }
        }

        return tx.operation.findUnique({
          where: { id },
          include: {
            company: true,
            services: true,
            statusHistory: {
              orderBy: {
                changedAt: "desc",
              },
              include: {
                changedBy: {
                  select: {
                    id: true,
                    name: true,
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
      }
    );

    return NextResponse.json({
      message: "Operation updated successfully.",
      operation: presentOperation(updated),
    });
  } catch (error) {
    console.error("PATCH operation error:", error);

    if (error.code === "OPERATION_STATUS_CONFLICT") {
      return NextResponse.json(
        { error: error.message },
        { status: 409 }
      );
    }

    if (error.code === "P2002") {
      return NextResponse.json(
        { error: "This operation reference already exists." },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { error: "Failed to update operation." },
      { status: 500 }
    );
  }
}
