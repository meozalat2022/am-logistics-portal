
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  prepareCargoPackages,
  persistCargoPackages,
} from "@/lib/cargoPackages";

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

const cargoServiceTypes = [
  "FCL",
  "LCL",
  "AIR_FREIGHT",
];

const validCurrencies = [
  "USD",
  "EUR",
  "EGP",
  "GBP",
  "AED",
  "SAR",
  "CNY",
];

function optionalText(value, field, maxLength) {
  if (
    value === undefined ||
    value === null ||
    value === ""
  ) {
    return null;
  }

  if (typeof value !== "string") {
    throw new Error(`${field} must be text.`);
  }

  const trimmed = value.trim();

  if (trimmed.length > maxLength) {
    throw new Error(
      `${field} cannot exceed ${maxLength} characters.`
    );
  }

  return trimmed || null;
}

function validDate(value, field) {
  if (
    value === undefined ||
    value === null ||
    value === ""
  ) {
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
  if (
    value === undefined ||
    value === null ||
    value === ""
  ) {
    return null;
  }

  if (
    typeof value !== "number" &&
    typeof value !== "string"
  ) {
    throw new Error(
      `${field} must be a valid non-negative amount.`
    );
  }

  const amountString = String(value).trim();

  if (!/^\d+(\.\d{1,2})?$/.test(amountString)) {
    throw new Error(
      `${field} must be a non-negative amount with up to 2 decimal places.`
    );
  }

  const amount = Number(amountString);

  if (
    !Number.isFinite(amount) ||
    amount > 9999999999.99
  ) {
    throw new Error(
      `${field} is outside the permitted range.`
    );
  }

  return amount.toFixed(2);
}

function validMeasurement(
  value,
  fieldName,
  decimalPlaces = 3
) {
  if (
    value === undefined ||
    value === null ||
    value === ""
  ) {
    return null;
  }

  if (
    typeof value !== "number" &&
    typeof value !== "string"
  ) {
    throw new Error(
      `${fieldName} must be a valid number.`
    );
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
    throw new Error(
      `${fieldName} must be a valid number.`
    );
  }

  return measurement;
}

function round(value, decimals) {
  const factor = 10 ** decimals;

  return (
    Math.round((value + Number.EPSILON) * factor) /
    factor
  );
}


async function prepareFinancialSnapshot({
  amount,
  recordedAt,
  currency,
  fieldName,
}) {
  if (amount === null) {
    return {
      recordedAt,
      exchangeRate: null,
      amountInUSD: null,
      appliedAt: null,
    };
  }

  if (!recordedAt) {
    throw new Error(
      `${fieldName} recording date is required when an amount is entered.`
    );
  }

  let exchangeRate;

  if (currency === "USD") {
    exchangeRate = 1;
  } else {
    const year = recordedAt.getUTCFullYear();
    const month = recordedAt.getUTCMonth() + 1;

    const monthlyRate = await prisma.monthlyExchangeRate.findUnique({
      where: {
        currency_year_month: {
          currency,
          year,
          month,
        },
      },
      select: {
        rateToUSD: true,
      },
    });

    if (!monthlyRate) {
      throw new Error(
        `Missing exchange rate for ${currency} in ${year}-${String(month).padStart(2, "0")}. Please add the monthly exchange rate first.`
      );
    }

    exchangeRate = Number(monthlyRate.rateToUSD);
  }

  const amountInUSD = Number(
    (Number(amount) * exchangeRate).toFixed(2)
  );

  return {
    recordedAt,
    exchangeRate: exchangeRate.toFixed(8),
    amountInUSD: amountInUSD.toFixed(2),
    appliedAt: new Date(),
  };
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
        {
          error:
            "You do not have permission to add services.",
        },
        { status: 403 }
      );
    }

    const { id } = await params;

    let body;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        {
          error:
            "Request body must contain valid JSON.",
        },
        { status: 400 }
      );
    }

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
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

    if (
      typeof body.serviceType !== "string" ||
      !Object.hasOwn(transportModes, body.serviceType)
    ) {
      return NextResponse.json(
        { error: "A valid service type is required." },
        { status: 400 }
      );
    }

    const serviceType = body.serviceType;

    let serviceData;
    let preparedCargo = null;

    // Validate and prepare all data before opening the transaction.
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
            companyTypes: { has: "AGENT" },
          },
          select: { id: true },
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
            companyTypes: { has: "CARRIER" },
          },
          select: { id: true },
        });

        if (!carrierCompany) {
          throw new Error(
            "Selected Carrier is invalid, inactive, or not classified as a Carrier."
          );
        }
      }

      const supportsCargoMeasurements =
        cargoServiceTypes.includes(serviceType);

      if (Object.hasOwn(body, "packages")) {
        if (supportsCargoMeasurements) {
          preparedCargo = prepareCargoPackages({
            serviceType,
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

      if (!supportsCargoMeasurements) {
        const hasGrossWeight =
          body.grossWeightKg !== undefined &&
          body.grossWeightKg !== null &&
          body.grossWeightKg !== "";

        const hasVolume =
          body.volumeCbm !== undefined &&
          body.volumeCbm !== null &&
          body.volumeCbm !== "";

        if (hasGrossWeight || hasVolume) {
          throw new Error(
            "Gross weight and volume are not supported for this service type."
          );
        }
      }

      const grossWeightKg = supportsCargoMeasurements
        ? validMeasurement(
          body.grossWeightKg,
          "Gross weight",
          3
        )
        : null;

      const volumeCbm = supportsCargoMeasurements
        ? validMeasurement(
          body.volumeCbm,
          "Volume",
          4
        )
        : null;

      let volumetricFactor = null;
      let volumetricWeightKg = null;
      let chargeableWeightKg = null;

      if (serviceType === "AIR_FREIGHT") {
        volumetricFactor = validMeasurement(
          body.volumetricFactor ?? 167,
          "Volumetric factor",
          2
        );

        if (
          volumetricFactor === null ||
          volumetricFactor <= 0
        ) {
          throw new Error(
            "Volumetric factor must be greater than zero."
          );
        }

        if (volumeCbm !== null) {
          volumetricWeightKg = round(
            volumeCbm * volumetricFactor,
            3
          );
        }

        if (
          grossWeightKg !== null ||
          volumetricWeightKg !== null
        ) {
          chargeableWeightKg = round(
            Math.max(
              grossWeightKg || 0,
              volumetricWeightKg || 0
            ),
            3
          );
        }
      }

      // Cargo package calculations take precedence when
      // package lines are supplied.
      if (preparedCargo) {
        volumetricFactor =
          preparedCargo.totals.volumetricFactor;

        volumetricWeightKg =
          preparedCargo.totals.volumetricWeightKg;

        chargeableWeightKg =
          preparedCargo.totals.chargeableWeightKg;
      }

      const etd = validDate(body.etd, "ETD");
      const eta = validDate(body.eta, "ETA");

      if (etd && eta && eta < etd) {
        throw new Error(
          "ETA cannot be earlier than ETD."
        );
      }

      const currency = (
        optionalText(
          body.currency ?? "USD",
          "Currency",
          3
        ) || "USD"
      ).toUpperCase();

      if (!validCurrencies.includes(currency)) {
        throw new Error("Unsupported currency.");
      }

      const revenueRecordedAt = validDate(
        body.revenueRecordedAt,
        "Revenue recording date"
      );

      const costRecordedAt = validDate(
        body.costRecordedAt,
        "Cost recording date"
      );

      const revenueAmount = validAmount(
        body.revenue,
        "Revenue"
      );

      const costAmount = validAmount(
        body.cost,
        "Cost"
      );

      const revenueSnapshot = await prepareFinancialSnapshot({
        amount: revenueAmount,
        recordedAt: revenueRecordedAt,
        currency,
        fieldName: "Revenue",
      });

      const costSnapshot = await prepareFinancialSnapshot({
        amount: costAmount,
        recordedAt: costRecordedAt,
        currency,
        fieldName: "Cost",
      });

      serviceData = {
        operationId: id,
        serviceType,
        transportMode: transportModes[serviceType],
        status: "PENDING",

        assignedToId,

        origin: optionalText(
          body.origin,
          "Origin",
          255
        ),

        destination: optionalText(
          body.destination,
          "Destination",
          255
        ),

        carrier: optionalText(
          body.carrier,
          "Carrier",
          255
        ),

        carrierCompanyId,

        agent: optionalText(
          body.agent,
          "Agent",
          255
        ),

        agentCompanyId,

        bookingNumber: optionalText(
          body.bookingNumber,
          "Booking number",
          100
        ),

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

        volumetricFactor,
        volumetricWeightKg,
        chargeableWeightKg,

        revenue: revenueAmount,
        revenueRecordedAt: revenueSnapshot.recordedAt,
        revenueExchangeRate: revenueSnapshot.exchangeRate,
        revenueInUSD: revenueSnapshot.amountInUSD,
        revenueExchangeRateAppliedAt: revenueSnapshot.appliedAt,

        cost: costAmount,
        costRecordedAt: costSnapshot.recordedAt,
        costExchangeRate: costSnapshot.exchangeRate,
        costInUSD: costSnapshot.amountInUSD,
        costExchangeRateAppliedAt: costSnapshot.appliedAt,

        currency,

        notes: optionalText(
          body.notes,
          "Notes",
          2000
        ),
      };
    } catch (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 400 }
      );
    }

    // Create service, status history, and cargo records atomically.
    const service = await prisma.$transaction(
      async (tx) => {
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
              select: {
                id: true,
                name: true,
                email: true,
              },
            },

            statusHistory: {
              include: {
                changedBy: {
                  select: {
                    id: true,
                    name: true,
                  },
                },
              },
              orderBy: {
                changedAt: "desc",
              },
            },

            cargoPackages: {
              orderBy: {
                createdAt: "asc",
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

    return NextResponse.json(
      {
        message: "Service added successfully.",
        service,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error(
      "POST operation service error:",
      error
    );

    return NextResponse.json(
      { error: "Failed to add service." },
      { status: 500 }
    );
  }
}
