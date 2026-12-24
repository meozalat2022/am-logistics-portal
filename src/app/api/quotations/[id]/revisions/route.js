
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const allowedRoles = [
  "SUPER_ADMIN",
  "OPERATIONS_SPECIALIST",
];

const revisionSourceStatuses = [
  "ISSUED",
  "REJECTED",
  "EXPIRED",
  "SUPERSEDED",
];

function clean(value) {
  return typeof value === "string" ? value.trim() : "";
}

async function authorize() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    return {
      authorized: false,
      response: NextResponse.json(
        { message: "Unauthorized" },
        { status: 401 }
      ),
    };
  }

  if (!allowedRoles.includes(session.user.role)) {
    return {
      authorized: false,
      response: NextResponse.json(
        { message: "You do not have permission to create quotation revisions" },
        { status: 403 }
      ),
    };
  }

  if (!session.user.id) {
    return {
      authorized: false,
      response: NextResponse.json(
        { message: "User session is missing an ID" },
        { status: 401 }
      ),
    };
  }

  return {
    authorized: true,
    session,
  };
}

export async function POST(request, { params }) {
  request.headers.get("cookie");

  try {
    const auth = await authorize();

    if (!auth.authorized) {
      return auth.response;
    }

    const { id } = await params;

    if (!id) {
      return NextResponse.json(
        { message: "Quotation ID is required" },
        { status: 400 }
      );
    }

    let body = {};

    try {
      body = await request.json();
    } catch {
      body = {};
    }

    const revisionReason = clean(body.revisionReason) || null;

    const quotation = await prisma.$transaction(async (tx) => {
      const source = await tx.quotation.findUnique({
        where: { id },
        include: {
          items: {
            orderBy: { sortOrder: "asc" },
          },
        },
      });

      if (!source) {
        const error = new Error("Quotation not found");
        error.status = 404;
        throw error;
      }

      if (!revisionSourceStatuses.includes(source.status)) {
        const error = new Error(
          `A revision cannot be created from a quotation with status ${source.status}`
        );
        error.status = 409;
        throw error;
      }

      if (!source.items.length) {
        const error = new Error(
          "A revision cannot be created because the source quotation has no service lines"
        );
        error.status = 409;
        throw error;
      }

      // All revisions in a chain share the original quotation as their root.
      const revisionRootId = source.revisionRootId || source.id;

      // Find the highest revision number in the entire chain.
      const highestRevision = await tx.quotation.aggregate({
        where: {
          OR: [
            { id: revisionRootId },
            { revisionRootId },
          ],
        },
        _max: {
          revisionNumber: true,
        },
      });

      const nextRevisionNumber =
        (highestRevision._max.revisionNumber || 1) + 1;

      const newQuotation = await tx.quotation.create({
        data: {
          companyId: source.companyId,
          contactId: source.contactId,
          createdById: auth.session.user.id,
           rfqId: source.rfqId,

          status: "DRAFT",

          revisionRootId,
          previousQuotationId: source.id,
          revisionNumber: nextRevisionNumber,
          revisionReason,

          validityDays: 7,
          issuedAt: null,
          validUntil: null,

          calculationCurrency: source.calculationCurrency,

          subtotal: source.subtotal,
          discountAmount: source.discountAmount,
          taxAmount: source.taxAmount,
          totalAmount: source.totalAmount,

          totalCostBase: source.totalCostBase,
          totalRevenueBase: source.totalRevenueBase,
          grossProfitBase: source.grossProfitBase,
          grossProfitMargin: source.grossProfitMargin,

          customerNameSnapshot: source.customerNameSnapshot,
          contactNameSnapshot: source.contactNameSnapshot,
          contactEmailSnapshot: source.contactEmailSnapshot,
          customerAddressSnapshot: source.customerAddressSnapshot,

          paymentTerms: source.paymentTerms,
          customerTerms: source.customerTerms,
          internalNotes: source.internalNotes,

          items: {
            create: source.items.map((item) => ({
              sortOrder: item.sortOrder,
              serviceType: item.serviceType,
              transportMode: item.transportMode,
              description: item.description,
              origin: item.origin,
              destination: item.destination,
              quantity: item.quantity,
              packageType: item.packageType,
              packageCount: item.packageCount,
              grossWeightKg: item.grossWeightKg,
              volumeCbm: item.volumeCbm,
              currency: item.currency,
              unitCost: item.unitCost,
              unitSellingPrice: item.unitSellingPrice,
              totalCost: item.totalCost,
              totalSellingPrice: item.totalSellingPrice,
              exchangeRateToCalculationCurrency:
                item.exchangeRateToCalculationCurrency,
              costInCalculationCurrency:
                item.costInCalculationCurrency,
              revenueInCalculationCurrency:
                item.revenueInCalculationCurrency,
              grossProfit: item.grossProfit,
              grossProfitMargin: item.grossProfitMargin,
              internalNotes: item.internalNotes,
            })),
          },
        },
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

      return newQuotation;
    });

    return NextResponse.json(
      {
        message: "Quotation revision created successfully",
        quotation,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error.status) {
      return NextResponse.json(
        { message: error.message },
        { status: error.status }
      );
    }

    if (error.code === "P2002") {
      return NextResponse.json(
        {
          message:
            "A revision with this number already exists. Please retry.",
        },
        { status: 409 }
      );
    }

    console.error("Create quotation revision error:", error);

    return NextResponse.json(
      { message: "Unable to create quotation revision" },
      { status: 500 }
    );
  }
}
