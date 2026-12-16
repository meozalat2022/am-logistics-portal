
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  prepareCargoPackages,
  persistCargoPackages,
} from "@/lib/cargoPackages";

// Do not add force-dynamic here.
// The project uses Next.js cacheComponents.

const allowedRoles = [
  "SUPER_ADMIN",
  "OPERATIONS_SPECIALIST",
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

function validDate(value, field) {
  if (value === undefined || value === null || value === "") {
    return null;
  }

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
  if (value === undefined || value === null || value === "") {
    return null;
  }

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

function validMeasurement(value, fieldName, decimalPlaces = 3) {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  const measurementString = String(value).trim();

  const pattern = new RegExp(
    `^\\d+(\\.\\d{1,${decimalPlaces}})?$`
  );

  if (!pattern.test(measurementString)) {
    throw new Error(
      `${fieldName} must be a non-negative number with up to ${decimalPlaces} decimal places.`
    );
  }

  const measurement = Number(measurementString);

  if (!Number.isFinite(measurement)) {
    throw new Error(`${fieldName} must be a valid number.`);
  }

  return measurement;
}


export async function POST(request, { params }) {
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
        { error: "You do not have permission to add services." },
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

    const operation = await prisma.operation.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!operation) {
      return NextResponse.json(
        { error: "Operation not found." },
        { status: 404 }
      );
    }

    const serviceTypes = Object.keys(transportModes);

    if (!serviceTypes.includes(body.serviceType)) {
      return NextResponse.json(
        { error: "A valid service type is required." },
        { status: 400 }
      );
    }

    try {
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

      const agentCompanyId = optionalText(
        body.agentCompanyId,
        "Registered Agent",
        100
      );

      if (agentCompanyId) {
        const agentCompany = await prisma.company.findFirst({
          where: {
            id: agentCompanyId,
            isActive: true,
            companyTypes: {
              has: "AGENT",
            },
          },
          select: {
            id: true,
          },
        });

        if (!agentCompany) {
          throw new Error(
            "Selected Agent is invalid, inactive, or not classified as an Agent."
          );
        }
      }

      const carrierCompanyId = optionalText(
        body.carrierCompanyId,
        "Registered Carrier",
        100
      );

      if (carrierCompanyId) {
        const carrierCompany = await prisma.company.findFirst({
          where: {
            id: carrierCompanyId,
            isActive: true,
            companyTypes: {
              has: "CARRIER",
            },
          },
          select: {
            id: true,
          },
        });

        if (!carrierCompany) {
          throw new Error(
            "Selected Carrier is invalid, inactive, or not classified as a Carrier."
          );
        }
      }



      


      
             const supportsCargoMeasurements = [
        "FCL",
        "LCL",
        "AIR_FREIGHT",
      ].includes(body.serviceType);

      let preparedCargo = null;

      if (Object.hasOwn(body, "packages")) {
        if (supportsCargoMeasurements) {
          preparedCargo = prepareCargoPackages({
            serviceType: body.serviceType,
            packages: body.packages,
            volumetricFactor: body.volumetricFactor,
          });
        } else if (
          !Array.isArray(body.packages) ||
          body.packages.length > 0
        ) {
          throw new Error(
            "Cargo packages are not supported for this service type."
          );
        }
      }

      const grossWeightKg = supportsCargoMeasurements
        ? validMeasurement(body.grossWeightKg, "Gross weight", 3)
        : null;

      const volumeCbm = supportsCargoMeasurements
        ? validMeasurement(body.volumeCbm, "Volume", 4)
        : null;

      let volumetricFactor = null;
      let volumetricWeightKg = null;
      let chargeableWeightKg = null;

      if (body.serviceType === "AIR_FREIGHT") {
        volumetricFactor = validMeasurement(
          body.volumetricFactor ?? 167,
          "Volumetric factor",
          2
        );

        if (volumetricFactor === null || volumetricFactor <= 0) {
          throw new Error(
            "Volumetric factor must be greater than zero."
          );
        }

        if (volumeCbm !== null) {
          volumetricWeightKg = Number(
            (volumeCbm * volumetricFactor).toFixed(3)
          );
        }

        if (grossWeightKg !== null || volumetricWeightKg !== null) {
          chargeableWeightKg = Number(
            Math.max(
              grossWeightKg || 0,
              volumetricWeightKg || 0
            ).toFixed(3)
          );
        }
      }

      const etd = validDate(body.etd, "ETD");
      const eta = validDate(body.eta, "ETA");

      if (etd && eta && eta < etd) {
        throw new Error("ETA cannot be earlier than ETD.");
      }

      const currency = (
        optionalText(body.currency ?? "USD", "Currency", 3) || "USD"
      ).toUpperCase();

      if (!validCurrencies.includes(currency)) {
        throw new Error("Unsupported currency.");
      }

      const serviceData = {
        operationId: id,
        serviceType: body.serviceType,
        transportMode: transportModes[body.serviceType],
        status: "PENDING",
        assignedToId,
        origin: optionalText(body.origin, "Origin", 255),
        destination: optionalText(body.destination, "Destination", 255),
        carrier: optionalText(body.carrier, "Carrier", 255),
        carrierCompanyId,
        agent: optionalText(body.agent, "Agent", 255),
        agentCompanyId,
        bookingNumber: optionalText(body.bookingNumber, "Booking number", 100),
        containerNumber: optionalText(
          body.containerNumber,
          "Container number",
          100
        ),
        etd,
        eta,
               grossWeightKg: preparedCargo
          ? preparedCargo.totals.grossWeightKg
          : grossWeightKg,
        volumeCbm: preparedCargo
          ? preparedCargo.totals.volumeCbm
          : volumeCbm,
        volumetricFactor: preparedCargo
          ? preparedCargo.totals.volumetricFactor
          : volumetricFactor,
        volumetricWeightKg: preparedCargo
          ? preparedCargo.totals.volumetricWeightKg
          : volumetricWeightKg,
        chargeableWeightKg: preparedCargo
          ? preparedCargo.totals.chargeableWeightKg
          : chargeableWeightKg,
        revenue: validAmount(body.revenue, "Revenue"),
        cost: validAmount(body.cost, "Cost"),
        currency,
        notes: optionalText(body.notes, "Notes", 2000),
      };

      const service = await prisma.$transaction(async (tx) => {
        const created = await tx.operationService.create({
          data: serviceData,
        });

        await tx.serviceStatusHistory.create({
          data: {
            serviceId: created.id,
            status: "PENDING",
            note: "Service created.",
            changedById: session.user.id,
          },
        });

                if (preparedCargo) {
          await persistCargoPackages(
            tx,
            created.id,
            preparedCargo
          );
        }

        return tx.operationService.findUnique({
          where: { id: created.id },
          include: {
            carrierCompany: {
              select: {
                id: true,
                companyCode: true,
                companyName: true,
                companyTypes: true,
              },
            },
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

      return NextResponse.json(
        {
          message: "Service added successfully.",
          service,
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
    console.error("POST operation service error:", error);

    return NextResponse.json(
      { error: "Failed to add service." },
      { status: 500 }
    );
  }
}
