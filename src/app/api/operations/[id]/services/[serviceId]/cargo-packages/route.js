
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const allowedRoles = ["SUPER_ADMIN", "OPERATIONS_SPECIALIST"];

const allowedPackageTypes = [
  "CARTON",
  "PALLET",
  "CRATE",
  "DRUM",
  "OTHER",
];

const cargoServiceTypes = ["FCL", "LCL", "AIR_FREIGHT"];

const DECIMAL_LIMITS = {
  grossWeightKg: 999999999.999,
  volumeCbm: 99999999.9999,
  volumetricFactor: 999999.99,
  calculatedWeightKg: 999999999.999,
};

function round(value, decimals) {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function parseNumericInput(value, fieldName, decimalPlaces = 3) {
  if (
    typeof value !== "number" &&
    typeof value !== "string"
  ) {
    throw new Error(`${fieldName} must be a valid number.`);
  }

  const input = String(value).trim();

  const pattern = new RegExp(
    `^\\d+(\\.\\d{1,${decimalPlaces}})?$`
  );

  if (!pattern.test(input)) {
    throw new Error(
      `${fieldName} must be a non-negative number with no more than ${decimalPlaces} decimal places.`
    );
  }

  const number = Number(input);

  if (!Number.isFinite(number)) {
    throw new Error(`${fieldName} must be a valid number.`);
  }

  return number;
}

function validatePackage(item, index) {
  const line = index + 1;

  if (
    !item ||
    typeof item !== "object" ||
    Array.isArray(item)
  ) {
    throw new Error(`Packing line ${line} is invalid.`);
  }

  if (!allowedPackageTypes.includes(item.packageType)) {
    throw new Error(
      `Packing line ${line} has an invalid package type.`
    );
  }

  const quantity = parseNumericInput(
    item.quantity,
    `Packing line ${line} quantity`,
    0
  );

  if (
    !Number.isInteger(quantity) ||
    quantity <= 0 ||
    quantity > 1000000
  ) {
    throw new Error(
      `Packing line ${line}: quantity must be a positive whole number not exceeding 1,000,000.`
    );
  }

  const lengthCm = parseNumericInput(
    item.lengthCm,
    `Packing line ${line} length`,
    2
  );

  const widthCm = parseNumericInput(
    item.widthCm,
    `Packing line ${line} width`,
    2
  );

  const heightCm = parseNumericInput(
    item.heightCm,
    `Packing line ${line} height`,
    2
  );

  const grossWeightKg = parseNumericInput(
    item.grossWeightKg,
    `Packing line ${line} gross weight`,
    3
  );

  const dimensions = [
    ["Length", lengthCm],
    ["Width", widthCm],
    ["Height", heightCm],
  ];

  for (const [name, value] of dimensions) {
    if (value <= 0 || value > 99999999.99) {
      throw new Error(
        `Packing line ${line}: ${name} must be positive and within the supported range.`
      );
    }
  }

  if (
    grossWeightKg <= 0 ||
    grossWeightKg > DECIMAL_LIMITS.grossWeightKg
  ) {
    throw new Error(
      `Packing line ${line}: gross weight is outside the supported range.`
    );
  }

  return {
    packageType: item.packageType,
    quantity,
    lengthCm,
    widthCm,
    heightCm,
    grossWeightKg,
  };
}

function validateVolumetricFactor(value) {
  const factor = parseNumericInput(
    value,
    "Volumetric factor",
    2
  );

  if (
    factor <= 0 ||
    factor > DECIMAL_LIMITS.volumetricFactor
  ) {
    throw new Error("INVALID_VOLUMETRIC_FACTOR");
  }

  return factor;
}

async function authorize() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    return {
      error: NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      ),
    };
  }

  if (!allowedRoles.includes(session.user.role)) {
    return {
      error: NextResponse.json(
        {
          error:
            "You are not authorized to manage cargo packages.",
        },
        { status: 403 }
      ),
    };
  }

  return { session };
}

export async function GET(request, { params }) {
  request.headers.get("cookie");

  try {
    const authorization = await authorize();

    if (authorization.error) {
      return authorization.error;
    }

    const { id, serviceId } = await params;

    const service = await prisma.operationService.findFirst({
      where: {
        id: serviceId,
        operationId: id,
        isArchived: false,
      },
      include: {
        cargoPackages: {
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!service) {
      return NextResponse.json(
        { error: "Service not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      packages: service.cargoPackages,
      totals: {
        packageCount: service.cargoPackages.reduce(
          (sum, item) => sum + item.quantity,
          0
        ),
        grossWeightKg:
          service.grossWeightKg === null
            ? null
            : Number(service.grossWeightKg),
        volumeCbm:
          service.volumeCbm === null
            ? null
            : Number(service.volumeCbm),
        volumetricFactor:
          service.volumetricFactor === null
            ? null
            : Number(service.volumetricFactor),
        volumetricWeightKg:
          service.volumetricWeightKg === null
            ? null
            : Number(service.volumetricWeightKg),
        chargeableWeightKg:
          service.chargeableWeightKg === null
            ? null
            : Number(service.chargeableWeightKg),
      },
    });
  } catch (error) {
    console.error("GET cargo packages error:", error);

    return NextResponse.json(
      { error: "Unable to load cargo packages." },
      { status: 500 }
    );
  }
}

export async function PUT(request, { params }) {
  request.headers.get("cookie");

  try {
    const authorization = await authorize();

    if (authorization.error) {
      return authorization.error;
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

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body) ||
      !Array.isArray(body.packages)
    ) {
      return NextResponse.json(
        {
          error:
            "Request body must contain a packages array.",
        },
        { status: 400 }
      );
    }

    if (body.packages.length > 100) {
      return NextResponse.json(
        {
          error:
            "A maximum of 100 packing lines is allowed.",
        },
        { status: 400 }
      );
    }

    let packages;

    try {
      packages = body.packages.map(validatePackage);
    } catch (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(
      async (tx) => {
        const service = await tx.operationService.findFirst({
          where: {
            id: serviceId,
            operationId: id,
            isArchived: false,
          },
          select: {
            id: true,
            serviceType: true,
            volumetricFactor: true,
          },
        });

        if (!service) {
          throw new Error("SERVICE_NOT_FOUND");
        }

        if (!cargoServiceTypes.includes(service.serviceType)) {
          throw new Error("CARGO_NOT_SUPPORTED");
        }

        const packageCount = packages.reduce(
          (sum, item) => sum + item.quantity,
          0
        );

        const grossWeight = round(
          packages.reduce(
            (sum, item) =>
              sum + item.quantity * item.grossWeightKg,
            0
          ),
          3
        );

        const volume = round(
          packages.reduce(
            (sum, item) =>
              sum +
              (
                item.lengthCm *
                item.widthCm *
                item.heightCm *
                item.quantity
              ) / 1000000,
            0
          ),
          4
        );

        const hasPackages = packages.length > 0;

        if (
          hasPackages &&
          (
            !Number.isFinite(grossWeight) ||
            grossWeight > DECIMAL_LIMITS.grossWeightKg
          )
        ) {
          throw new Error("GROSS_WEIGHT_LIMIT_EXCEEDED");
        }

        if (
          hasPackages &&
          (
            !Number.isFinite(volume) ||
            volume > DECIMAL_LIMITS.volumeCbm
          )
        ) {
          throw new Error("VOLUME_LIMIT_EXCEEDED");
        }

        let volumetricFactor = null;
        let volumetricWeight = null;
        let chargeableWeight = null;

        if (service.serviceType === "AIR_FREIGHT") {
          const factorInput =
            body.volumetricFactor === null ||
            body.volumetricFactor === undefined ||
            body.volumetricFactor === ""
              ? Number(service.volumetricFactor ?? 167)
              : body.volumetricFactor;

          volumetricFactor =
            validateVolumetricFactor(factorInput);

          if (hasPackages) {
            volumetricWeight = round(
              volume * volumetricFactor,
              3
            );

            chargeableWeight = round(
              Math.max(grossWeight, volumetricWeight),
              3
            );

            if (
              !Number.isFinite(volumetricWeight) ||
              volumetricWeight >
                DECIMAL_LIMITS.calculatedWeightKg
            ) {
              throw new Error(
                "VOLUMETRIC_WEIGHT_LIMIT_EXCEEDED"
              );
            }

            if (
              !Number.isFinite(chargeableWeight) ||
              chargeableWeight >
                DECIMAL_LIMITS.calculatedWeightKg
            ) {
              throw new Error(
                "CHARGEABLE_WEIGHT_LIMIT_EXCEEDED"
              );
            }
          }
        }

        await tx.cargoPackage.deleteMany({
          where: { serviceId },
        });

        if (packages.length > 0) {
          await tx.cargoPackage.createMany({
            data: packages.map((item) => ({
              serviceId,
              packageType: item.packageType,
              quantity: item.quantity,
              lengthCm: item.lengthCm,
              widthCm: item.widthCm,
              heightCm: item.heightCm,
              grossWeightKg: item.grossWeightKg,
            })),
          });
        }

        const updatedService =
          await tx.operationService.update({
            where: { id: serviceId },
            data: {
              grossWeightKg: hasPackages
                ? grossWeight
                : null,
              volumeCbm: hasPackages
                ? volume
                : null,
              volumetricFactor,
              volumetricWeightKg: volumetricWeight,
              chargeableWeightKg: chargeableWeight,
            },
            include: {
              cargoPackages: {
                orderBy: { createdAt: "asc" },
              },
            },
          });

        return {
          service: updatedService,
          totals: {
            packageCount,
            grossWeightKg: hasPackages
              ? grossWeight
              : null,
            volumeCbm: hasPackages
              ? volume
              : null,
            volumetricFactor,
            volumetricWeightKg: volumetricWeight,
            chargeableWeightKg: chargeableWeight,
          },
        };
      },
      {
        maxWait: 10000,
        timeout: 15000,
      }
    );

    return NextResponse.json({
      message: "Cargo packages saved successfully.",
      packages: result.service.cargoPackages,
      totals: result.totals,
    });
  } catch (error) {
    if (error.message === "SERVICE_NOT_FOUND") {
      return NextResponse.json(
        { error: "Service not found." },
        { status: 404 }
      );
    }

    if (error.message === "CARGO_NOT_SUPPORTED") {
      return NextResponse.json(
        {
          error:
            "Cargo packages are not supported for this service type.",
        },
        { status: 400 }
      );
    }

    if (error.message === "INVALID_VOLUMETRIC_FACTOR") {
      return NextResponse.json(
        {
          error:
            "The Air Freight volumetric factor must be positive and have no more than 2 decimal places.",
        },
        { status: 400 }
      );
    }

    const validationErrors = {
      GROSS_WEIGHT_LIMIT_EXCEEDED:
        "Total gross weight exceeds the maximum supported value.",
      VOLUME_LIMIT_EXCEEDED:
        "Total cargo volume exceeds the maximum supported value.",
      VOLUMETRIC_WEIGHT_LIMIT_EXCEEDED:
        "Calculated volumetric weight exceeds the maximum supported value.",
      CHARGEABLE_WEIGHT_LIMIT_EXCEEDED:
        "Calculated chargeable weight exceeds the maximum supported value.",
    };

    if (validationErrors[error.message]) {
      return NextResponse.json(
        { error: validationErrors[error.message] },
        { status: 400 }
      );
    }

    console.error("PUT cargo packages error:", error);

    return NextResponse.json(
      { error: "Unable to save cargo packages." },
      { status: 500 }
    );
  }
}
