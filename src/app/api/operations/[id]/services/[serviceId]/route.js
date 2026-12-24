
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  prepareCargoPackages,
  persistCargoPackages,
  clearCargoPackages,
} from "@/lib/cargoPackages";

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

const cargoServiceTypes = [
  "FCL",
  "LCL",
  "AIR_FREIGHT",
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
  "USD",
  "EUR",
  "EGP",
  "GBP",
  "AED",
  "SAR",
  "CNY",
];

const DECIMAL_LIMITS = {
  grossWeightKg: 999999999.999,
  volumeCbm: 99999999.9999,
  volumetricFactor: 999999.99,
};

function optionalText(value, field, maxLength) {
  if (value === null || value === "") return null;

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

async function prepareFinancialSnapshot({
  amount,
  recordedAt,
  currency,
  fieldName,
}) {
  if (amount === null) {
    return {
      recordedAt: null,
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

function validMeasurement(value, fieldName, decimalPlaces = 3, maxValue) {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  if (
    typeof value === "boolean" ||
    (typeof value !== "string" && typeof value !== "number")
  ) {
    throw new Error(`${fieldName} must be a valid number.`);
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

  if (
    !Number.isFinite(measurement) ||
    (maxValue !== undefined && measurement > maxValue)
  ) {
    throw new Error(
      `${fieldName} is outside the permitted range.`
    );
  }

  return measurement;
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
        serviceType: true,
        etd: true,
        eta: true,
        grossWeightKg: true,
        volumeCbm: true,
        volumetricFactor: true,

        revenue: true,
        revenueRecordedAt: true,
        revenueExchangeRate: true,
        revenueInUSD: true,
        revenueExchangeRateAppliedAt: true,

        cost: true,
        costRecordedAt: true,
        costExchangeRate: true,
        costInUSD: true,
        costExchangeRateAppliedAt: true,

        currency: true,
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Service not found in this operation." },
        { status: 404 }
      );
    }

    const data = {};

    let preparedCargo = null;
    let clearCargo = false;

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
          data[field] = optionalText(
            body[field],
            field,
            maxLength
          );
        }
      }

      if (Object.hasOwn(body, "etd")) {
        data.etd = validDate(body.etd, "ETD");
      }

      if (Object.hasOwn(body, "eta")) {
        data.eta = validDate(body.eta, "ETA");
      }

      const etd = Object.hasOwn(data, "etd")
        ? data.etd
        : existing.etd;

      const eta = Object.hasOwn(data, "eta")
        ? data.eta
        : existing.eta;

      if (etd && eta && eta < etd) {
        throw new Error("ETA cannot be earlier than ETD.");
      }

     

      const effectiveServiceType = Object.hasOwn(body, "serviceType")
        ? body.serviceType
        : existing.serviceType;

      const supportsCargoMeasurements =
        cargoServiceTypes.includes(effectiveServiceType);

      if (Object.hasOwn(body, "packages")) {
        if (supportsCargoMeasurements) {
          preparedCargo = prepareCargoPackages({
            serviceType: effectiveServiceType,
            packages: body.packages,
            volumetricFactor:
              body.volumetricFactor ??
              existing.volumetricFactor ??
              167,
          });
        } else {
          if (
            !Array.isArray(body.packages) ||
            body.packages.length > 0
          ) {
            throw new Error(
              "Cargo packages are not supported for this service type."
            );
          }

          clearCargo = true;
        }
      }

      // Remove cargo records when changing from a cargo service
      // to a service type that does not support cargo measurements.
      if (
        !supportsCargoMeasurements &&
        cargoServiceTypes.includes(existing.serviceType)
      ) {
        clearCargo = true;
      }

      const measurementFields = [
        "grossWeightKg",
        "volumeCbm",
        "volumetricFactor",
      ];

      const measurementsChanged =
        measurementFields.some((field) =>
          Object.hasOwn(body, field)
        ) ||
        Object.hasOwn(body, "serviceType");

      if (preparedCargo) {
        data.grossWeightKg =
          preparedCargo.totals.grossWeightKg;

        data.volumeCbm =
          preparedCargo.totals.volumeCbm;

        data.volumetricFactor =
          preparedCargo.totals.volumetricFactor;

        data.volumetricWeightKg =
          preparedCargo.totals.volumetricWeightKg;

        data.chargeableWeightKg =
          preparedCargo.totals.chargeableWeightKg;
      } else if (measurementsChanged) {
        if (!supportsCargoMeasurements) {
          data.grossWeightKg = null;
          data.volumeCbm = null;
          data.volumetricFactor = null;
          data.volumetricWeightKg = null;
          data.chargeableWeightKg = null;
        } else {
          const grossWeightKg = validMeasurement(
            Object.hasOwn(body, "grossWeightKg")
              ? body.grossWeightKg
              : existing.grossWeightKg,
            "Gross weight",
            3,
            DECIMAL_LIMITS.grossWeightKg
          );

          const volumeCbm = validMeasurement(
            Object.hasOwn(body, "volumeCbm")
              ? body.volumeCbm
              : existing.volumeCbm,
            "Volume",
            4,
            DECIMAL_LIMITS.volumeCbm
          );

          data.grossWeightKg = grossWeightKg;
          data.volumeCbm = volumeCbm;

          if (effectiveServiceType === "AIR_FREIGHT") {
            const volumetricFactor = validMeasurement(
              Object.hasOwn(body, "volumetricFactor")
                ? body.volumetricFactor
                : existing.volumetricFactor ?? 167,
              "Volumetric factor",
              2,
              DECIMAL_LIMITS.volumetricFactor
            );

            if (
              volumetricFactor === null ||
              volumetricFactor <= 0
            ) {
              throw new Error(
                "Volumetric factor must be greater than zero."
              );
            }

            const volumetricWeightKg =
              volumeCbm !== null
                ? Number(
                  (volumeCbm * volumetricFactor).toFixed(3)
                )
                : null;

            const chargeableWeightKg =
              grossWeightKg !== null ||
                volumetricWeightKg !== null
                ? Number(
                  Math.max(
                    grossWeightKg || 0,
                    volumetricWeightKg || 0
                  ).toFixed(3)
                )
                : null;

            data.volumetricFactor = volumetricFactor;
            data.volumetricWeightKg = volumetricWeightKg;
            data.chargeableWeightKg = chargeableWeightKg;
          } else {
            data.volumetricFactor = null;
            data.volumetricWeightKg = null;
            data.chargeableWeightKg = null;
          }
        }
      }

      if (Object.hasOwn(body, "currency")) {
        if (
          typeof body.currency !== "string" ||
          !validCurrencies.includes(
            body.currency.trim().toUpperCase()
          )
        ) {
          throw new Error("Unsupported currency.");
        }

        data.currency = body.currency.trim().toUpperCase();
      }


      // Prepare effective financial values.
const effectiveCurrency = data.currency || existing.currency;

const effectiveRevenue = Object.hasOwn(body, "revenue")
  ? validAmount(body.revenue, "Revenue")
  : existing.revenue === null
    ? null
    : String(existing.revenue);

const effectiveCost = Object.hasOwn(body, "cost")
  ? validAmount(body.cost, "Cost")
  : existing.cost === null
    ? null
    : String(existing.cost);

const effectiveRevenueDate = Object.hasOwn(body, "revenueRecordedAt")
  ? validDate(body.revenueRecordedAt, "Revenue recording date")
  : existing.revenueRecordedAt;

const effectiveCostDate = Object.hasOwn(body, "costRecordedAt")
  ? validDate(body.costRecordedAt, "Cost recording date")
  : existing.costRecordedAt;

// Recalculate revenue only when its amount/date or currency changes.
const revenueNeedsRecalculation =
  Object.hasOwn(body, "revenue") ||
  Object.hasOwn(body, "revenueRecordedAt") ||
  effectiveCurrency !== existing.currency;

if (revenueNeedsRecalculation) {
  const snapshot = await prepareFinancialSnapshot({
    amount: effectiveRevenue,
    recordedAt: effectiveRevenueDate,
    currency: effectiveCurrency,
    fieldName: "Revenue",
  });

  data.revenue = effectiveRevenue;
  data.revenueRecordedAt = snapshot.recordedAt;
  data.revenueExchangeRate = snapshot.exchangeRate;
  data.revenueInUSD = snapshot.amountInUSD;
  data.revenueExchangeRateAppliedAt = snapshot.appliedAt;
}

// Recalculate cost independently.
const costNeedsRecalculation =
  Object.hasOwn(body, "cost") ||
  Object.hasOwn(body, "costRecordedAt") ||
  effectiveCurrency !== existing.currency;

if (costNeedsRecalculation) {
  const snapshot = await prepareFinancialSnapshot({
    amount: effectiveCost,
    recordedAt: effectiveCostDate,
    currency: effectiveCurrency,
    fieldName: "Cost",
  });

  data.cost = effectiveCost;
  data.costRecordedAt = snapshot.recordedAt;
  data.costExchangeRate = snapshot.exchangeRate;
  data.costInUSD = snapshot.amountInUSD;
  data.costExchangeRateAppliedAt = snapshot.appliedAt;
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

    if (
      Object.keys(data).length === 0 &&
      !statusChanged &&
      !preparedCargo &&
      !clearCargo
    ) {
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

    const result = await prisma.$transaction(
      async (tx) => {
        await tx.operationService.update({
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

        if (preparedCargo) {
          await persistCargoPackages(
            tx,
            serviceId,
            preparedCargo
          );
        } else if (clearCargo) {
          await clearCargoPackages(tx, serviceId);
        }

        return tx.operationService.findUnique({
          where: { id: serviceId },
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

    const archivedService = await prisma.$transaction(
      async (tx) => {
        const service = await tx.operationService.findFirst({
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
          throw new Error("SERVICE_NOT_FOUND");
        }

        if (service.operation.services.length <= 1) {
          throw new Error("LAST_ACTIVE_SERVICE");
        }

        return tx.operationService.update({
          where: { id: serviceId },
          data: {
            isArchived: true,
            archivedAt: new Date(),
          },
        });
      },
      {
        isolationLevel: "Serializable",
        maxWait: 10000,
        timeout: 15000,
      }
    );

    return NextResponse.json({
      message: "Service archived successfully.",
      service: archivedService,
    });
  } catch (error) {
    if (error.message === "SERVICE_NOT_FOUND") {
      return NextResponse.json(
        { error: "Active service not found." },
        { status: 404 }
      );
    }

    if (error.message === "LAST_ACTIVE_SERVICE") {
      return NextResponse.json(
        {
          error: "An operation must have at least one active service.",
        },
        { status: 400 }
      );
    }

    if (error.code === "P2034") {
      return NextResponse.json(
        {
          error:
            "Another service update occurred simultaneously. Please refresh and try again.",
        },
        { status: 409 }
      );
    }

    console.error("Archive service error:", error);

    return NextResponse.json(
      { error: "Failed to archive service." },
      { status: 500 }
    );
  }
}

