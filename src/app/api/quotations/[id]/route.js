
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const EDIT_ROLES = ["SUPER_ADMIN", "OPERATIONS_SPECIALIST"];

const SERVICE_TYPES = [
  "FCL",
  "LCL",
  "AIR_FREIGHT",
  "LAND_TRANSPORTATION",
  "CUSTOMS_CLEARANCE",
  "IOR",
];

const MAX_ITEMS = 50;

function clean(value) {
  return typeof value === "string" ? value.trim() : "";
}

function nullableText(value) {
  return clean(value) || null;
}

function isValidCurrency(value) {
  return typeof value === "string" && /^[A-Z]{3}$/.test(value);
}

function parseScaled(value, scale, fieldName) {
  const input =
    typeof value === "number" || typeof value === "string"
      ? String(value).trim()
      : "";

  if (!input || !/^-?\d+(\.\d+)?$/.test(input)) {
    throw new Error(`${fieldName} must be a valid decimal number`);
  }

  const negative = input.startsWith("-");
  const unsigned = negative ? input.slice(1) : input;
  const [whole, fraction = ""] = unsigned.split(".");

  if (fraction.length > scale) {
    throw new Error(
      `${fieldName} supports a maximum of ${scale} decimal places`
    );
  }

  const factor = 10n ** BigInt(scale);
  const fractionalPart = BigInt(
    (fraction + "0".repeat(scale)).slice(0, scale) || "0"
  );

  const result = BigInt(whole) * factor + fractionalPart;
  return negative ? -result : result;
}

function divideRounded(numerator, denominator) {
  if (denominator <= 0n) {
    throw new Error("Invalid calculation denominator");
  }

  const negative = numerator < 0n;
  const absolute = negative ? -numerator : numerator;

  let quotient = absolute / denominator;
  const remainder = absolute % denominator;

  if (remainder * 2n >= denominator) {
    quotient += 1n;
  }

  return negative ? -quotient : quotient;
}

function multiplyToScale(a, aScale, b, bScale, resultScale) {
  return divideRounded(
    a * b * 10n ** BigInt(resultScale),
    10n ** BigInt(aScale + bScale)
  );
}

function formatScaled(value, scale) {
  const negative = value < 0n;
  const absolute = negative ? -value : value;
  const factor = 10n ** BigInt(scale);

  const whole = absolute / factor;
  const fraction = (absolute % factor)
    .toString()
    .padStart(scale, "0");

  return `${negative ? "-" : ""}${whole}.${fraction}`;
}

function calculateMargin(profitCents, revenueCents) {
  if (revenueCents === 0n) return "0.0000";

  return formatScaled(
    divideRounded(profitCents * 100n * 10000n, revenueCents),
    4
  );
}

function getTransportMode(serviceType) {
  switch (serviceType) {
    case "FCL":
    case "LCL":
      return "SEA";
    case "AIR_FREIGHT":
      return "AIR";
    case "LAND_TRANSPORTATION":
      return "LAND";
    case "CUSTOMS_CLEARANCE":
    case "IOR":
      return "NOT_APPLICABLE";
    default:
      throw new Error("Unsupported service type");
  }
}

function validateOptionalMeasurement(value, scale, fieldName) {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  const parsed = parseScaled(value, scale, fieldName);

  if (parsed <= 0n) {
    throw new Error(`${fieldName} must be greater than zero`);
  }

  return formatScaled(parsed, scale);
}

function prepareItem(item, index, calculationCurrency) {
  if (!item || typeof item !== "object" || Array.isArray(item)) {
    throw new Error(`Item ${index + 1} is invalid`);
  }

  const serviceType = clean(item.serviceType);
  const description = clean(item.description);

  if (!SERVICE_TYPES.includes(serviceType)) {
    throw new Error(`Item ${index + 1}: invalid service type`);
  }

  if (!description) {
    throw new Error(`Item ${index + 1}: description is required`);
  }

  const currency = clean(item.currency || calculationCurrency);

  if (!isValidCurrency(currency)) {
    throw new Error(`Item ${index + 1}: currency must be a 3-letter code`);
  }

  const quantity = parseScaled(
    item.quantity ?? "1",
    3,
    `Item ${index + 1} quantity`
  );

  const unitCost = parseScaled(
    item.unitCost ?? "0",
    4,
    `Item ${index + 1} unit cost`
  );

  const unitSellingPrice = parseScaled(
    item.unitSellingPrice ?? "0",
    4,
    `Item ${index + 1} unit selling price`
  );

  if (quantity <= 0n) {
    throw new Error(`Item ${index + 1}: quantity must be greater than zero`);
  }

  if (unitCost < 0n || unitSellingPrice < 0n) {
    throw new Error(`Item ${index + 1}: prices cannot be negative`);
  }

  const exchangeRate = parseScaled(
    item.exchangeRateToCalculationCurrency ??
      (currency === calculationCurrency ? "1" : ""),
    8,
    `Item ${index + 1} exchange rate`
  );

  if (exchangeRate <= 0n) {
    throw new Error(
      `Item ${index + 1}: a positive exchange rate is required`
    );
  }

  if (currency === calculationCurrency && exchangeRate !== 100000000n) {
    throw new Error(
      `Item ${index + 1}: exchange rate must be 1 when currencies match`
    );
  }

  const totalCost = multiplyToScale(quantity, 3, unitCost, 4, 2);
  const totalSellingPrice = multiplyToScale(
    quantity,
    3,
    unitSellingPrice,
    4,
    2
  );

  const costInCalculationCurrency = multiplyToScale(
    totalCost,
    2,
    exchangeRate,
    8,
    2
  );

  const revenueInCalculationCurrency = multiplyToScale(
    totalSellingPrice,
    2,
    exchangeRate,
    8,
    2
  );

  const grossProfit =
    revenueInCalculationCurrency - costInCalculationCurrency;

  const packageCount =
    item.packageCount === undefined ||
    item.packageCount === null ||
    item.packageCount === ""
      ? null
      : Number(item.packageCount);

  if (
    packageCount !== null &&
    (!Number.isInteger(packageCount) || packageCount <= 0)
  ) {
    throw new Error(
      `Item ${index + 1}: package count must be a positive integer`
    );
  }

  return {
    sortOrder: index,
    serviceType,
    transportMode: getTransportMode(serviceType),
    description,
    origin: nullableText(item.origin),
    destination: nullableText(item.destination),
    quantity: formatScaled(quantity, 3),
    packageType: nullableText(item.packageType),
    packageCount,
    grossWeightKg: validateOptionalMeasurement(
      item.grossWeightKg,
      3,
      `Item ${index + 1} gross weight`
    ),
    volumeCbm: validateOptionalMeasurement(
      item.volumeCbm,
      4,
      `Item ${index + 1} volume`
    ),
    currency,
    unitCost: formatScaled(unitCost, 4),
    unitSellingPrice: formatScaled(unitSellingPrice, 4),
    totalCost: formatScaled(totalCost, 2),
    totalSellingPrice: formatScaled(totalSellingPrice, 2),
    exchangeRateToCalculationCurrency: formatScaled(exchangeRate, 8),
    costInCalculationCurrency: formatScaled(
      costInCalculationCurrency,
      2
    ),
    revenueInCalculationCurrency: formatScaled(
      revenueInCalculationCurrency,
      2
    ),
    grossProfit: formatScaled(grossProfit, 2),
    grossProfitMargin: calculateMargin(
      grossProfit,
      revenueInCalculationCurrency
    ),
    internalNotes: nullableText(item.internalNotes),
  };
}

function isValidationError(error) {
  return (
    error instanceof SyntaxError ||
    (error instanceof Error &&
      /must be a valid decimal|supports a maximum|must be greater|must be a positive|cannot be negative|invalid service type|description is required|exchange rate|package count|quantity|unit cost|unit selling price|gross weight|volume/i.test(
        error.message
      ))
  );
}

export async function PATCH(request, { params }) {
  request.headers.get("cookie");

  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json(
        { message: "Unauthorized" },
        { status: 401 }
      );
    }

    if (!EDIT_ROLES.includes(session.user.role)) {
      return NextResponse.json(
        { message: "You do not have permission to edit quotations" },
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

    const body = await request.json();

    const companyId = clean(body.companyId);
    const contactId = clean(body.contactId);
    const calculationCurrency = clean(
      body.calculationCurrency || "USD"
    );

    if (!companyId) {
      return NextResponse.json(
        { message: "Customer is required" },
        { status: 400 }
      );
    }

    if (!isValidCurrency(calculationCurrency)) {
      return NextResponse.json(
        { message: "Calculation currency must be a 3-letter code" },
        { status: 400 }
      );
    }

    if (!Array.isArray(body.items) || body.items.length === 0) {
      return NextResponse.json(
        { message: "At least one quotation item is required" },
        { status: 400 }
      );
    }

    if (body.items.length > MAX_ITEMS) {
      return NextResponse.json(
        { message: `A quotation cannot contain more than ${MAX_ITEMS} items` },
        { status: 400 }
      );
    }

    const items = body.items.map((item, index) =>
      prepareItem(item, index, calculationCurrency)
    );

    let subtotal = 0n;
    let totalCostBase = 0n;
    let totalRevenueBase = 0n;

    for (const item of items) {
      subtotal += parseScaled(
        item.revenueInCalculationCurrency,
        2,
        "Item revenue"
      );

      totalCostBase += parseScaled(
        item.costInCalculationCurrency,
        2,
        "Item cost"
      );

      totalRevenueBase += parseScaled(
        item.revenueInCalculationCurrency,
        2,
        "Item revenue"
      );
    }

    const discountAmount = parseScaled(
      body.discountAmount ?? "0",
      2,
      "Discount amount"
    );

    const taxAmount = parseScaled(
      body.taxAmount ?? "0",
      2,
      "Tax amount"
    );

    if (discountAmount < 0n || taxAmount < 0n) {
      return NextResponse.json(
        { message: "Discount and tax amounts cannot be negative" },
        { status: 400 }
      );
    }

    if (discountAmount > subtotal) {
      return NextResponse.json(
        { message: "Discount cannot exceed the quotation subtotal" },
        { status: 400 }
      );
    }

    const totalAmount = subtotal - discountAmount + taxAmount;
    const grossProfitBase = totalRevenueBase - totalCostBase;
    const grossProfitMargin = calculateMargin(
      grossProfitBase,
      totalRevenueBase
    );

    const quotation = await prisma.$transaction(
      async (tx) => {
        const existing = await tx.quotation.findUnique({
          where: { id },
          select: {
            id: true,
            status: true,
          },
        });

        if (!existing) {
          const error = new Error("QUOTATION_NOT_FOUND");
          throw error;
        }

        if (existing.status !== "DRAFT") {
          const error = new Error("QUOTATION_NOT_EDITABLE");
          throw error;
        }

        const company = await tx.company.findUnique({
          where: { id: companyId },
          select: {
            id: true,
            companyName: true,
            companyTypes: true,
            address: true,
            country: true,
            isActive: true,
          },
        });

        if (!company || !company.isActive) {
          const error = new Error("CUSTOMER_NOT_FOUND");
          throw error;
        }

        if (!company.companyTypes.includes("CUSTOMER")) {
          const error = new Error("CUSTOMER_CLASSIFICATION_INVALID");
          throw error;
        }

        let contact = null;

        if (contactId) {
          contact = await tx.companyContact.findFirst({
            where: {
              id: contactId,
              companyId,
              isActive: true,
            },
            select: {
              id: true,
              fullName: true,
              email: true,
            },
          });

          if (!contact) {
            const error = new Error("CONTACT_INVALID");
            throw error;
          }
        }

        // Conditional update prevents editing if the status changed
        // after the initial check.
        const updateResult = await tx.quotation.updateMany({
          where: {
            id,
            status: "DRAFT",
          },
          data: {
            companyId,
            contactId: contact?.id || null,
            calculationCurrency,

            subtotal: formatScaled(subtotal, 2),
            discountAmount: formatScaled(discountAmount, 2),
            taxAmount: formatScaled(taxAmount, 2),
            totalAmount: formatScaled(totalAmount, 2),

            totalCostBase: formatScaled(totalCostBase, 2),
            totalRevenueBase: formatScaled(totalRevenueBase, 2),
            grossProfitBase: formatScaled(grossProfitBase, 2),
            grossProfitMargin,

            customerNameSnapshot: company.companyName,
            contactNameSnapshot: contact?.fullName || null,
            contactEmailSnapshot: contact?.email || null,
            customerAddressSnapshot:
              [company.address, company.country]
                .filter(Boolean)
                .join(", ") || null,

            paymentTerms: nullableText(body.paymentTerms),
            customerTerms: nullableText(body.customerTerms),
            internalNotes: nullableText(body.internalNotes),
          },
        });

        if (updateResult.count !== 1) {
          const error = new Error("QUOTATION_NOT_EDITABLE");
          throw error;
        }

        await tx.quotationItem.deleteMany({
          where: { quotationId: id },
        });

        await tx.quotationItem.createMany({
          data: items.map((item) => ({
            ...item,
            quotationId: id,
          })),
        });

        return tx.quotation.findUnique({
          where: { id },
          include: {
            company: {
              select: {
                id: true,
                companyCode: true,
                companyName: true,
              },
            },
            contact: {
              select: {
                id: true,
                fullName: true,
                email: true,
                mobile: true,
              },
            },
            createdBy: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
            items: {
              orderBy: { sortOrder: "asc" },
            },
          },
        });
      },
      {
        maxWait: 10000,
        timeout: 20000,
      }
    );

    return NextResponse.json({
      message: "Draft quotation updated successfully",
      quotation,
    });
  } catch (error) {
    if (error.message === "QUOTATION_NOT_FOUND") {
      return NextResponse.json(
        { message: "Quotation not found" },
        { status: 404 }
      );
    }

    if (error.message === "QUOTATION_NOT_EDITABLE") {
      return NextResponse.json(
        { message: "Only draft quotations can be edited" },
        { status: 409 }
      );
    }

    if (error.message === "CUSTOMER_NOT_FOUND") {
      return NextResponse.json(
        { message: "Customer not found or inactive" },
        { status: 404 }
      );
    }

    if (error.message === "CUSTOMER_CLASSIFICATION_INVALID") {
      return NextResponse.json(
        { message: "The selected company is not classified as a customer" },
        { status: 400 }
      );
    }

    if (error.message === "CONTACT_INVALID") {
      return NextResponse.json(
        {
          message:
            "Selected contact does not belong to this customer or is inactive",
        },
        { status: 400 }
      );
    }

    if (isValidationError(error)) {
      return NextResponse.json(
        { message: error.message || "Invalid quotation data" },
        { status: 400 }
      );
    }

    console.error("PATCH quotation error:", error);

    return NextResponse.json(
      { message: "Unable to update draft quotation" },
      { status: 500 }
    );
  }
}
