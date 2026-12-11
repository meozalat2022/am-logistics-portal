
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const allowedRoles = [
  "SUPER_ADMIN",
  "OPERATIONS_SPECIALIST",
];

const validStatuses = [
  "PENDING",
  "BOOKED",
  "IN_PROGRESS",
  "ARRIVED",
  "CUSTOMS_CLEARANCE",
  "OUT_FOR_DELIVERY",
  "COMPLETED",
  "ON_HOLD",
  "CANCELLED",
];

const validServiceTypes = [
  "FCL",
  "LCL",
  "AIR_FREIGHT",
  "LAND_TRANSPORTATION",
  "CUSTOMS_CLEARANCE",
  "IOR",
];

const transportModes = {
  FCL: "SEA",
  LCL: "SEA",
  AIR_FREIGHT: "AIR",
  LAND_TRANSPORTATION: "LAND",
  CUSTOMS_CLEARANCE: "NOT_APPLICABLE",
  IOR: "NOT_APPLICABLE",
};

const validCurrencies = [
  "USD", "EUR", "EGP", "GBP", "AED", "SAR", "CNY",
];

function optionalText(value, field, maxLength) {
  if (value === null || value === "") return null;

  if (typeof value !== "string") {
    throw new Error(`${field} must be text.`);
  }

  const trimmed = value.trim();

  if (trimmed.length > maxLength) {
    throw new Error(`${field} cannot exceed ${maxLength} characters.`);
  }

  return trimmed || null;
}

function validDate(value, field) {
  if (value === null || value === "") return null;

  if (typeof value !== "string") {
    throw new Error(`${field} must be a valid date.`);
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new Error(`${field} must be a valid date.`);
  }

  return date;
}

function validAmount(value, field) {
  if (value === null || value === "") return null;

  const amountString = String(value).trim();

  if (!/^\d+(\.\d{1,2})?$/.test(amountString)) {
    throw new Error(
      `${field} must be a non-negative amount with up to 2 decimal places.`
    );
  }

  const amount = Number(amountString);

  if (!Number.isFinite(amount) || amount > 9999999999.99) {
    throw new Error(`${field} is outside the permitted range.`);
  }

  return amount.toFixed(2);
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
        { error: "You do not have permission to update services." },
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

    const existing = await prisma.operationService.findFirst({
      where: {
        id: serviceId,
        operationId: id,
        isArchived: false,
      },
      select: {
        id: true,
        status: true,
        etd: true,
        eta: true,
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Service not found in this operation." },
        { status: 404 }
      );
    }

    const data = {};

    try {
      if (Object.hasOwn(body, "serviceType")) {
        if (!validServiceTypes.includes(body.serviceType)) {
          throw new Error("Invalid service type.");
        }

        data.serviceType = body.serviceType;
        data.transportMode = transportModes[body.serviceType];
      }

      if (Object.hasOwn(body, "assignedToId")) {
        const assignedToId = optionalText(
          body.assignedToId,
          "Assigned employee",
          100
        );

        if (assignedToId) {
          const employee = await prisma.user.findFirst({
            where: {
              id: assignedToId,
              isActive: true,
              role: { in: allowedRoles },
            },
            select: { id: true },
          });

          if (!employee) {
            throw new Error(
              "Assigned employee is invalid, inactive, or not eligible."
            );
          }
        }

        data.assignedToId = assignedToId;
      }

      if (Object.hasOwn(body, "agentCompanyId")) {
        const agentCompanyId = optionalText(
          body.agentCompanyId,
          "Agent",
          100
        );

        if (agentCompanyId) {
          const agentCompany = await prisma.company.findFirst({
            where: {
              id: agentCompanyId,
              companyTypes: { has: "AGENT" },
              isActive: true,
            },
            select: { id: true },
          });

          if (!agentCompany) {
            throw new Error(
              "Selected agent does not exist, is inactive, or is not registered as an Agent."
            );
          }
        }

        data.agentCompanyId = agentCompanyId;
      }




      if (Object.hasOwn(body, "carrierCompanyId")) {
  const carrierCompanyId = optionalText(
    body.carrierCompanyId,
    "Registered Carrier",
    100
  );

  if (carrierCompanyId) {
    const carrierCompany = await prisma.company.findFirst({
      where: {
        id: carrierCompanyId,
        companyTypes: { has: "CARRIER" },
        isActive: true,
      },
      select: { id: true },
    });

    if (!carrierCompany) {
      throw new Error(
        "Selected Carrier does not exist, is inactive, or is not registered as a Carrier."
      );
    }
  }

  data.carrierCompanyId = carrierCompanyId;
}
      
      const textFields = {
        origin: 255,
        destination: 255,
        carrier: 255,
        agent: 255,
        bookingNumber: 100,
        containerNumber: 100,
        notes: 2000,
      };

      for (const [field, maxLength] of Object.entries(textFields)) {
        if (Object.hasOwn(body, field)) {
          data[field] = optionalText(body[field], field, maxLength);
        }
      }

      if (Object.hasOwn(body, "etd")) {
        data.etd = validDate(body.etd, "ETD");
      }

      if (Object.hasOwn(body, "eta")) {
        data.eta = validDate(body.eta, "ETA");
      }

      const etd = Object.hasOwn(data, "etd") ? data.etd : existing.etd;
      const eta = Object.hasOwn(data, "eta") ? data.eta : existing.eta;

      if (etd && eta && eta < etd) {
        throw new Error("ETA cannot be earlier than ETD.");
      }

      if (Object.hasOwn(body, "revenue")) {
        data.revenue = validAmount(body.revenue, "Revenue");
      }

      if (Object.hasOwn(body, "cost")) {
        data.cost = validAmount(body.cost, "Cost");
      }

      if (Object.hasOwn(body, "currency")) {
        if (
          typeof body.currency !== "string" ||
          !validCurrencies.includes(body.currency.trim().toUpperCase())
        ) {
          throw new Error("Unsupported currency.");
        }

        data.currency = body.currency.trim().toUpperCase();
      }

      if (
        Object.hasOwn(body, "status") &&
        !validStatuses.includes(body.status)
      ) {
        throw new Error("Invalid service status.");
      }
    } catch (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 400 }
      );
    }

    const statusChanged =
      Object.hasOwn(body, "status") &&
      body.status !== existing.status;

    if (Object.keys(data).length === 0 && !statusChanged) {
      return NextResponse.json(
        { error: "No valid fields were provided for updating." },
        { status: 400 }
      );
    }

    let statusNote = null;

    if (statusChanged) {
      try {
        statusNote = optionalText(
          body.statusNote ?? "",
          "Status note",
          2000
        );
      } catch (error) {
        return NextResponse.json(
          { error: error.message },
          { status: 400 }
        );
      }
    }

    const result = await prisma.$transaction(async (tx) => {
      const updatedService = await tx.operationService.update({
        where: { id: serviceId },
        data: {
          ...data,
          ...(statusChanged ? { status: body.status } : {}),
        },
      });

      if (statusChanged) {
        await tx.serviceStatusHistory.create({
          data: {
            serviceId,
            status: body.status,
            note: statusNote,
            changedById: session.user.id,
          },
        });
      }

            return tx.operationService.findUnique({
        where: { id: serviceId },
        carrierCompany: {
  select: {
    id: true,
    companyCode: true,
    companyName: true,
    companyTypes: true,
  },
},
        include: {
          agentCompany: {
            select: {
              id: true,
              companyCode: true,
              companyName: true,
              companyTypes: true,
            },
          },
          assignedTo: {
            select: { id: true, name: true, email: true },
          },
          statusHistory: {
            include: {
              changedBy: {
                select: { id: true, name: true },
              },
            },
            orderBy: { changedAt: "desc" },
          },
        },
      });
    });

    return NextResponse.json({
      message: statusChanged
        ? "Service and status history updated successfully."
        : "Service updated successfully.",
      service: result,
    });
  } catch (error) {
    console.error("PATCH service error:", error);

    return NextResponse.json(
      { error: "Failed to update service." },
      { status: 500 }
    );
  }
}

export async function DELETE(request, { params }) {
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
        { error: "You do not have permission to archive services." },
        { status: 403 }
      );
    }

    const { id, serviceId } = await params;

    const service = await prisma.operationService.findFirst({
      where: {
        id: serviceId,
        operationId: id,
        isArchived: false,
      },
      include: {
        operation: {
          include: {
            services: {
              where: { isArchived: false },
              select: { id: true },
            },
          },
        },
      },
    });

    if (!service) {
      return NextResponse.json(
        { error: "Active service not found." },
        { status: 404 }
      );
    }

    if (service.operation.services.length <= 1) {
      return NextResponse.json(
        { error: "An operation must have at least one active service." },
        { status: 400 }
      );
    }

    const archivedService = await prisma.operationService.update({
      where: { id: serviceId },
      data: {
        isArchived: true,
        archivedAt: new Date(),
      },
    });

    return NextResponse.json({
      message: "Service archived successfully.",
      service: archivedService,
    });
  } catch (error) {
    console.error("Archive service error:", error);

    return NextResponse.json(
      { error: "Failed to archive service." },
      { status: 500 }
    );
  }
}
