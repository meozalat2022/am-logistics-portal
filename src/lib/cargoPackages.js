
const CARGO_SERVICE_TYPES = ["FCL", "LCL", "AIR_FREIGHT"];

const ALLOWED_PACKAGE_TYPES = [
  "CARTON",
  "PALLET",
  "CRATE",
  "DRUM",
  "OTHER",
];

const LIMITS = {
  grossWeightKg: 999999999.999,
  volumeCbm: 99999999.9999,
  volumetricFactor: 999999.99,
  calculatedWeightKg: 999999999.999,
};

function round(value, decimals) {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}


function parseNumericInput(value, fieldName) {
  if (
    typeof value !== "number" &&
    typeof value !== "string"
  ) {
    throw new Error(`${fieldName} must be a valid number.`);
  }

  if (
    typeof value === "string" &&
    value.trim() === ""
  ) {
    throw new Error(`${fieldName} is required.`);
  }

  const number = Number(value);

  if (!Number.isFinite(number)) {
    throw new Error(`${fieldName} must be a valid number.`);
  }

  return number;
}

function validatePackage(item, index) {
  const line = index + 1;

  if (!item || typeof item !== "object" || Array.isArray(item)) {
    throw new Error(`Packing line ${line} is invalid.`);
  }

  if (!ALLOWED_PACKAGE_TYPES.includes(item.packageType)) {
    throw new Error(`Packing line ${line} has an invalid package type.`);
  }

 const quantity = parseNumericInput(item.quantity, "Quantity");
const lengthCm = parseNumericInput(item.lengthCm, "Length");
const widthCm = parseNumericInput(item.widthCm, "Width");
const heightCm = parseNumericInput(item.heightCm, "Height");
const grossWeightKg = parseNumericInput(
  item.grossWeightKg,
  "Gross weight"
);

  if (!Number.isInteger(quantity) || quantity <= 0 || quantity > 1000000) {
    throw new Error(
      `Packing line ${line}: quantity must be a positive whole number.`
    );
  }

  for (const [name, value] of [
    ["Length", lengthCm],
    ["Width", widthCm],
    ["Height", heightCm],
  ]) {
    if (
      !Number.isFinite(value) ||
      value <= 0 ||
      value > 99999999.99 ||
      Number(value.toFixed(2)) !== value
    ) {
      throw new Error(
        `Packing line ${line}: ${name} must be positive and have no more than 2 decimal places.`
      );
    }
  }

  if (
    !Number.isFinite(grossWeightKg) ||
    grossWeightKg <= 0 ||
    grossWeightKg > LIMITS.grossWeightKg ||
    Number(grossWeightKg.toFixed(3)) !== grossWeightKg
  ) {
    throw new Error(
      `Packing line ${line}: gross weight must be positive and have no more than 3 decimal places.`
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

export function prepareCargoPackages({
  serviceType,
  packages,
  volumetricFactor,
}) {
  if (!CARGO_SERVICE_TYPES.includes(serviceType)) {
    throw new Error("Cargo packages are not supported for this service type.");
  }

  if (!Array.isArray(packages)) {
    throw new Error("Packages must be provided as an array.");
  }

  if (packages.length > 100) {
    throw new Error("A maximum of 100 packing lines is allowed.");
  }

  const validatedPackages = packages.map(validatePackage);

  const packageCount = validatedPackages.reduce(
    (sum, item) => sum + item.quantity,
    0
  );

  const hasPackages = validatedPackages.length > 0;

  const grossWeightKg = hasPackages
    ? round(
        validatedPackages.reduce(
          (sum, item) => sum + item.quantity * item.grossWeightKg,
          0
        ),
        3
      )
    : null;

  const volumeCbm = hasPackages
    ? round(
        validatedPackages.reduce(
          (sum, item) =>
            sum +
            (item.lengthCm *
              item.widthCm *
              item.heightCm *
              item.quantity) /
              1000000,
          0
        ),
        4
      )
    : null;

  if (
    hasPackages &&
    (!Number.isFinite(grossWeightKg) ||
      grossWeightKg > LIMITS.grossWeightKg)
  ) {
    throw new Error(
      "Total gross weight exceeds the maximum supported value."
    );
  }

  if (
    hasPackages &&
    (!Number.isFinite(volumeCbm) || volumeCbm > LIMITS.volumeCbm)
  ) {
    throw new Error(
      "Total cargo volume exceeds the maximum supported value."
    );
  }

  let factor = null;
  let volumetricWeightKg = null;
  let chargeableWeightKg = null;

  if (serviceType === "AIR_FREIGHT") {
    factor =
  volumetricFactor === undefined ||
  volumetricFactor === null ||
  volumetricFactor === ""
    ? 167
    : parseNumericInput(
        volumetricFactor,
        "Volumetric factor"
      );

    if (
      !Number.isFinite(factor) ||
      factor <= 0 ||
      factor > LIMITS.volumetricFactor ||
      Number(factor.toFixed(2)) !== factor
    ) {
      throw new Error(
        "The Air Freight volumetric factor must be positive and have no more than 2 decimal places."
      );
    }

    if (hasPackages) {
      volumetricWeightKg = round(volumeCbm * factor, 3);

      chargeableWeightKg = round(
        Math.max(grossWeightKg, volumetricWeightKg),
        3
      );

      if (
        !Number.isFinite(volumetricWeightKg) ||
        volumetricWeightKg > LIMITS.calculatedWeightKg
      ) {
        throw new Error(
          "Calculated volumetric weight exceeds the maximum supported value."
        );
      }

      if (
        !Number.isFinite(chargeableWeightKg) ||
        chargeableWeightKg > LIMITS.calculatedWeightKg
      ) {
        throw new Error(
          "Calculated chargeable weight exceeds the maximum supported value."
        );
      }
    }
  }

  return {
    packages: validatedPackages,
    totals: {
      packageCount,
      grossWeightKg,
      volumeCbm,
      volumetricFactor: factor,
      volumetricWeightKg,
      chargeableWeightKg,
    },
  };
}

export async function persistCargoPackages(
  tx,
  serviceId,
  preparedCargo
) {
  await tx.cargoPackage.deleteMany({
    where: { serviceId },
  });

  if (preparedCargo.packages.length > 0) {
    await tx.cargoPackage.createMany({
      data: preparedCargo.packages.map((item) => ({
        serviceId,
        ...item,
      })),
    });
  }

  return tx.operationService.update({
    where: { id: serviceId },
    data: {
      grossWeightKg: preparedCargo.totals.grossWeightKg,
      volumeCbm: preparedCargo.totals.volumeCbm,
      volumetricFactor: preparedCargo.totals.volumetricFactor,
      volumetricWeightKg: preparedCargo.totals.volumetricWeightKg,
      chargeableWeightKg: preparedCargo.totals.chargeableWeightKg,
    },
  });
}

export async function clearCargoPackages(tx, serviceId) {
  await tx.cargoPackage.deleteMany({
    where: { serviceId },
  });

  return tx.operationService.update({
    where: { id: serviceId },
    data: {
      grossWeightKg: null,
      volumeCbm: null,
      volumetricFactor: null,
      volumetricWeightKg: null,
      chargeableWeightKg: null,
    },
  });
}
