
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const writeRoles = [
  "SUPER_ADMIN",
  "OPERATIONS_SPECIALIST",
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

function parseMoney(value, field) {
  if (
    (typeof value !== "string" && typeof value !== "number") ||
    !/^\d+(?:\.\d{1,2})?$/.test(String(value).trim())
  ) {
    throw new Error(`${field} must be a valid amount with up to 2 decimal places.`);
  }

  const normalized = String(value).trim();
  const [whole, fraction = ""] = normalized.split(".");
  const normalizedWhole = whole.replace(/^0+(?=\d)/, "");

  if (normalizedWhole.length > 16) {
    throw new Error(`${field} exceeds the maximum supported amount.`);
  }

  const cents =
    BigInt(normalizedWhole) * 100n +
    BigInt(fraction.padEnd(2, "0"));

  if (cents <= 0n) {
    throw new Error(`${field} must be greater than zero.`);
  }

  return {
    cents,
    decimal: `${normalizedWhole}.${fraction.padEnd(2, "0")}`,
  };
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

function parseInstallments(installments) {
  if (!Array.isArray(installments) || installments.length === 0) {
    throw new Error("At least one payment installment is required.");
  }

  if (installments.length > 100) {
    throw new Error("A maximum of 100 installments is allowed.");
  }

  let totalCents = 0n;

  const parsed = installments.map((installment, index) => {
    const number = index + 1;

    if (
      !installment ||
      typeof installment !== "object" ||
      Array.isArray(installment)
    ) {
      throw new Error(`Installment ${number} is invalid.`);
    }

    const amount = parseMoney(
      installment.amount,
      `Installment ${number} amount`
    );

    if (
      typeof installment.dueDate !== "string" ||
      !installment.dueDate.trim()
    ) {
      throw new Error(`Installment ${number} requires a due date.`);
    }

    const dueDate = new Date(installment.dueDate);

    if (Number.isNaN(dueDate.getTime())) {
      throw new Error(`Installment ${number} has an invalid due date.`);
    }

    const description = optionalText(
      installment.description,
      `Installment ${number} description`,
      255
    );

    totalCents += amount.cents;

    return {
      amount: amount.decimal,
      dueDate,
      description,
    };
  });

  return {
    installments: parsed,
    totalCents,
  };
}

export async function POST(request) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json(
        { error: "Unauthorized." },
        { status: 401 }
      );
    }

    if (!writeRoles.includes(session.user.role)) {
      return NextResponse.json(
        { error: "You do not have permission to create financial records." },
        { status: 403 }
      );
    }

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

    let operationId;
    let totalAmountDue;
    let currency;
    let notes;
    let parsedInstallments;

    try {
      if (
        typeof body.operationId !== "string" ||
        !body.operationId.trim()
      ) {
        throw new Error("A valid operation ID is required.");
      }

      operationId = body.operationId.trim();

      totalAmountDue = parseMoney(
        body.totalAmountDue,
        "Total amount due"
      );

      currency =
        typeof body.currency === "string"
          ? body.currency.trim().toUpperCase()
          : "USD";

      if (!validCurrencies.includes(currency)) {
        throw new Error("Unsupported currency.");
      }

      notes = optionalText(body.notes, "Notes", 5000);

      parsedInstallments = parseInstallments(body.installments);

      if (
        parsedInstallments.totalCents !== totalAmountDue.cents
      ) {
        throw new Error(
          "The sum of installment amounts must equal the total amount due."
        );
      }
    } catch (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 400 }
      );
    }

    const financialRecord = await prisma.$transaction(
      async (tx) => {
        const operation = await tx.operation.findUnique({
          where: { id: operationId },
          select: { id: true },
        });

        if (!operation) {
          const error = new Error("Operation not found.");
          error.code = "OPERATION_NOT_FOUND";
          throw error;
        }

        const existing = await tx.operationFinancial.findUnique({
          where: { operationId },
          select: { id: true },
        });

        if (existing) {
          const error = new Error(
            "A financial record already exists for this operation."
          );
          error.code = "FINANCIAL_RECORD_EXISTS";
          throw error;
        }

        return tx.operationFinancial.create({
          data: {
            operationId,
            totalAmountDue: totalAmountDue.decimal,
            currency,
            notes,
            createdById: session.user.id,
            installments: {
              create: parsedInstallments.installments,
            },
          },
          include: {
            createdBy: {
              select: {
                id: true,
                name: true,
              },
            },
            installments: {
              orderBy: [
                { dueDate: "asc" },
                { createdAt: "asc" },
              ],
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
        message: "Financial record created successfully.",
        financialRecord,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST operation financial error:", error);

    if (error.code === "OPERATION_NOT_FOUND") {
      return NextResponse.json(
        { error: error.message },
        { status: 404 }
      );
    }

    if (
      error.code === "FINANCIAL_RECORD_EXISTS" ||
      error.code === "P2002"
    ) {
      return NextResponse.json(
        {
          error:
            "A financial record already exists for this operation.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { error: "Failed to create operation financial record." },
      { status: 500 }
    );
  }
}
