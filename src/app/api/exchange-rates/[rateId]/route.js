
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { Prisma } from "@/generated/prisma/client";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const managementRoles = [
  "SUPER_ADMIN",
  "OPERATIONS_SPECIALIST",
];

function serializeRate(rate) {
  return {
    id: rate.id,
    currency: rate.currency,
    year: rate.year,
    month: rate.month,
    rateToUSD: rate.rateToUSD.toString(),
    createdAt: rate.createdAt,
    updatedAt: rate.updatedAt,
    createdBy: rate.createdBy
      ? {
          id: rate.createdBy.id,
          name: rate.createdBy.name,
        }
      : null,
    updatedBy: rate.updatedBy
      ? {
          id: rate.updatedBy.id,
          name: rate.updatedBy.name,
        }
      : null,
  };
}

export async function PATCH(request, { params }) {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    return NextResponse.json(
      { message: "Unauthorized." },
      { status: 401 }
    );
  }

  if (!managementRoles.includes(session.user.role)) {
    return NextResponse.json(
      { message: "You do not have permission to manage exchange rates." },
      { status: 403 }
    );
  }

  try {
    const { rateId } = await params;

    if (!rateId) {
      return NextResponse.json(
        { message: "Exchange rate ID is required." },
        { status: 400 }
      );
    }

    const body = await request.json();

    if (
      body.rateToUSD === undefined ||
      body.rateToUSD === null ||
      body.rateToUSD === ""
    ) {
      return NextResponse.json(
        { message: "Exchange rate is required." },
        { status: 400 }
      );
    }

    let rateToUSD;

    try {
      rateToUSD = new Prisma.Decimal(body.rateToUSD);
    } catch {
      return NextResponse.json(
        { message: "Enter a valid exchange rate." },
        { status: 400 }
      );
    }

    if (
      !rateToUSD.isFinite() ||
      rateToUSD.lte(0) ||
      rateToUSD.decimalPlaces() > 8
    ) {
      return NextResponse.json(
        {
          message:
            "Exchange rate must be positive and have no more than 8 decimal places.",
        },
        { status: 400 }
      );
    }

    const existingRate = await prisma.monthlyExchangeRate.findUnique({
      where: { id: rateId },
      select: { id: true },
    });

    if (!existingRate) {
      return NextResponse.json(
        { message: "Exchange rate not found." },
        { status: 404 }
      );
    }

    const updatedRate = await prisma.monthlyExchangeRate.update({
      where: { id: rateId },
      data: {
        rateToUSD,
        updatedById: session.user.id,
      },
      include: {
        createdBy: {
          select: {
            id: true,
            name: true,
          },
        },
        updatedBy: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    return NextResponse.json({
      message: "Exchange rate updated successfully.",
      rate: serializeRate(updatedRate),
    });
  } catch (error) {
    console.error("PATCH /api/exchange-rates/[rateId] error:", error);

    return NextResponse.json(
      { message: "Failed to update exchange rate." },
      { status: 500 }
    );
  }
}
