
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const allowedRoles = [
  "SUPER_ADMIN",
  "OPERATIONS_MANAGER",
  "OPERATIONS_SPECIALIST",
  "SALES_EXECUTIVE",
];

export async function GET(request) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json(
        { message: "Unauthorized" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim() || "";
    const status = searchParams.get("status") || "";
    const mode = searchParams.get("mode") || "";

    const where = {
      ...(status ? { status } : {}),
      ...(mode ? { mode } : {}),
      ...(search
        ? {
            OR: [
              { reference: { contains: search, mode: "insensitive" } },
              { origin: { contains: search, mode: "insensitive" } },
              { destination: { contains: search, mode: "insensitive" } },
              {
                customer: {
                  companyName: { contains: search, mode: "insensitive" },
                },
              },
            ],
          }
        : {}),
    };

    const shipments = await prisma.shipment.findMany({
      where,
      include: {
        customer: {
          select: {
            id: true,
            companyName: true,
          },
        },
        createdBy: {
          select: {
            id: true,
            name: true,
          },
        },
        statusHistory: {
          orderBy: { changedAt: "desc" },
          take: 1,
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ shipments });
  } catch (error) {
    console.error("GET shipments error:", error);

    return NextResponse.json(
      { message: "Unable to retrieve shipments" },
      { status: 500 }
    );
  }
}


export async function POST(request) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json(
        { message: "Unauthorized" },
        { status: 401 }
      );
    }

    if (!allowedRoles.includes(session.user.role)) {
      return NextResponse.json(
        { message: "You do not have permission to create shipments" },
        { status: 403 }
      );
    }

    let body;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { message: "Invalid request data" },
        { status: 400 }
      );
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { message: "Invalid shipment data" },
        { status: 400 }
      );
    }

    // Required fields
    const requiredFields = [
      "reference",
      "customerId",
      "mode",
      "origin",
      "destination",
    ];

    for (const field of requiredFields) {
      if (
        typeof body[field] !== "string" ||
        !body[field].trim()
      ) {
        return NextResponse.json(
          { message: `${field} is required` },
          { status: 400 }
        );
      }
    }

    // Freight mode validation
    if (!["SEA", "AIR", "LAND"].includes(body.mode)) {
      return NextResponse.json(
        { message: "Invalid shipment mode" },
        { status: 400 }
      );
    }

    // Currency validation
    const allowedCurrencies = [
      "USD", "EUR", "EGP", "GBP", "AED", "SAR", "CNY",
    ];

    const currency = body.currency?.trim() || "USD";

    if (!allowedCurrencies.includes(currency)) {
      return NextResponse.json(
        { message: "Invalid currency" },
        { status: 400 }
      );
    }

    // Financial validation
    function validateAmount(value, fieldName) {
      if (value === "" || value == null) return null;

      const amount = Number(value);

      if (
        !Number.isFinite(amount) ||
        amount < 0 ||
        amount > 9999999999.99 ||
        !/^\d+(\.\d{1,2})?$/.test(String(value).trim())
      ) {
        throw new Error(
          `${fieldName} must be a valid non-negative amount with up to 2 decimal places`
        );
      }

      return amount;
    }

    let revenue;
    let cost;

    try {
      revenue = validateAmount(body.revenue, "Revenue");
      cost = validateAmount(body.cost, "Cost");
    } catch (error) {
      return NextResponse.json(
        { message: error.message },
        { status: 400 }
      );
    }

    // Date validation
    function validateDate(value, fieldName) {
      if (!value) return null;

      if (
        typeof value !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(value)
      ) {
        throw new Error(`${fieldName} must be a valid date`);
      }

      const date = new Date(`${value}T00:00:00.000Z`);

      if (
        Number.isNaN(date.getTime()) ||
        date.toISOString().slice(0, 10) !== value
      ) {
        throw new Error(`${fieldName} must be a valid date`);
      }

      return date;
    }

    let etd;
    let eta;

    try {
      etd = validateDate(body.etd, "ETD");
      eta = validateDate(body.eta, "ETA");

      if (etd && eta && eta < etd) {
        throw new Error("ETA cannot be earlier than ETD");
      }
    } catch (error) {
      return NextResponse.json(
        { message: error.message },
        { status: 400 }
      );
    }

    // Check customer exists and is active
    const customer = await prisma.customer.findUnique({
      where: { id: body.customerId.trim() },
      select: {
        id: true,
        isActive: true,
      },
    });

    if (!customer) {
      return NextResponse.json(
        { message: "Customer not found" },
        { status: 404 }
      );
    }

    if (!customer.isActive) {
      return NextResponse.json(
        {
          message:
            "Inactive customers cannot be assigned to new shipments",
        },
        { status: 400 }
      );
    }

    const reference = body.reference.trim();

    // Check duplicate reference
    const existingShipment = await prisma.shipment.findUnique({
      where: { reference },
      select: { id: true },
    });

    if (existingShipment) {
      return NextResponse.json(
        { message: "Shipment reference already exists" },
        { status: 409 }
      );
    }

    // Create shipment and initial status history
    const shipment = await prisma.$transaction(async (tx) => {
      const created = await tx.shipment.create({
        data: {
          reference,
          customerId: customer.id,
          createdById: session.user.id,
          mode: body.mode,
          origin: body.origin.trim(),
          destination: body.destination.trim(),
          carrier:
            typeof body.carrier === "string"
              ? body.carrier.trim() || null
              : null,
          agent:
            typeof body.agent === "string"
              ? body.agent.trim() || null
              : null,
          bookingNumber:
            typeof body.bookingNumber === "string"
              ? body.bookingNumber.trim() || null
              : null,
          containerNumber:
            typeof body.containerNumber === "string"
              ? body.containerNumber.trim() || null
              : null,
          etd,
          eta,
          revenue,
          cost,
          currency,
          notes:
            typeof body.notes === "string"
              ? body.notes.trim() || null
              : null,
        },
        include: {
          customer: {
            select: {
              id: true,
              companyName: true,
            },
          },
        },
      });

      await tx.shipmentStatusHistory.create({
        data: {
          shipmentId: created.id,
          status: created.status,
          note: "Shipment created",
          changedById: session.user.id,
        },
      });

      return created;
    });

    return NextResponse.json(
      {
        message: "Shipment created successfully",
        shipment,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST shipment error:", error);

    if (error.code === "P2002") {
      return NextResponse.json(
        { message: "Shipment reference already exists" },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { message: "Unable to create shipment" },
      { status: 500 }
    );
  }
}

