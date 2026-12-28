

import { NextResponse, connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/apiAuth";


const viewRoles = [
  "SUPER_ADMIN",
  "SALES_EXECUTIVE",
  "OPERATIONS_SPECIALIST",
];

const rfqStatuses = [
  "DRAFT",
  "SUBMITTED",
  "UNDER_REVIEW",
  "WAITING_FOR_CUSTOMER",
  "READY_FOR_QUOTATION",
  "QUOTED",
  "CLOSED",
  "CANCELLED",
];

const transportModes = ["SEA", "AIR", "LAND", "NOT_APPLICABLE"];

const serviceTypes = [
  "FCL",
  "LCL",
  "AIR_FREIGHT",
  "LAND_TRANSPORTATION",
  "CUSTOMS_CLEARANCE",
  "IOR",
];

const MAX_PAGE_SIZE = 100;

function clean(value) {
  return typeof value === "string" ? value.trim() : "";
}

function optionalText(value) {
  return clean(value) || null;
}

function parseOptionalNumber(value, fieldName, errors) {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  const parsed = Number(value);

  if (!Number.isFinite(parsed) || parsed < 0) {
    errors.push(`${fieldName} must be a valid non-negative number.`);
    return null;
  }

  return String(value);
}

function parseOptionalInteger(value, fieldName, errors) {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed < 0) {
    errors.push(`${fieldName} must be a non-negative whole number.`);
    return null;
  }

  return parsed;
}

function parseOptionalDate(value, fieldName, errors) {
  if (!value) return null;

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    errors.push(`${fieldName} must be a valid date.`);
    return null;
  }

  return date;
}

function prepareShipments(shipments) {
  if (!Array.isArray(shipments) || shipments.length === 0) {
    return {
      error: "At least one shipment is required.",
    };
  }

  const errors = [];

  const prepared = shipments.map((shipment, index) => {
    const item = shipment && typeof shipment === "object"
      ? shipment
      : {};

    const shipmentNumber = index + 1;

    const origin = clean(item.origin);
    const destination = clean(item.destination);
    const transportMode = clean(item.transportMode);

    if (!origin) {
      errors.push(`Shipment ${shipmentNumber}: Origin is required.`);
    }

    if (!destination) {
      errors.push(
        `Shipment ${shipmentNumber}: Destination is required.`
      );
    }

    if (!transportModes.includes(transportMode)) {
      errors.push(
        `Shipment ${shipmentNumber}: A valid transport mode is required.`
      );
    }

    const services = item.services === undefined ? [] : item.services;

    if (!Array.isArray(services)) {
      errors.push(
        `Shipment ${shipmentNumber}: Services must be an array.`
      );
    }

    const preparedServices = Array.isArray(services)
      ? services.map((service) => {
          if (typeof service === "string") {
            return {
              serviceType: clean(service),
              notes: null,
            };
          }

          return {
            serviceType: clean(service?.serviceType),
            notes: optionalText(service?.notes),
          };
        })
      : [];

    const serviceTypesForShipment = preparedServices.map(
      (service) => service.serviceType
    );

    if (
      new Set(serviceTypesForShipment).size !==
      serviceTypesForShipment.length
    ) {
      errors.push(
        `Shipment ${shipmentNumber}: Duplicate services are not allowed.`
      );
    }

    preparedServices.forEach((service) => {
      if (!serviceTypes.includes(service.serviceType)) {
        errors.push(
          `Shipment ${shipmentNumber}: Invalid service type "${service.serviceType}".`
        );
      }
    });

    const numberErrors = [];

    const quantity = parseOptionalNumber(
      item.quantity,
      `Shipment ${shipmentNumber} quantity`,
      numberErrors
    );

    const grossWeightKg = parseOptionalNumber(
      item.grossWeightKg,
      `Shipment ${shipmentNumber} gross weight`,
      numberErrors
    );

    const volumeCbm = parseOptionalNumber(
      item.volumeCbm,
      `Shipment ${shipmentNumber} volume`,
      numberErrors
    );

    const lengthCm = parseOptionalNumber(
      item.lengthCm,
      `Shipment ${shipmentNumber} length`,
      numberErrors
    );

    const widthCm = parseOptionalNumber(
      item.widthCm,
      `Shipment ${shipmentNumber} width`,
      numberErrors
    );

    const heightCm = parseOptionalNumber(
      item.heightCm,
      `Shipment ${shipmentNumber} height`,
      numberErrors
    );

    const packageCount = parseOptionalInteger(
      item.packageCount,
      `Shipment ${shipmentNumber} package count`,
      numberErrors
    );

    errors.push(...numberErrors);

    const cargoReadyDate = parseOptionalDate(
      item.cargoReadyDate,
      `Shipment ${shipmentNumber} cargo ready date`,
      errors
    );

    return {
      sortOrder: index,
      origin,
      destination,
      transportMode,
      cargoDescription: optionalText(item.cargoDescription),
      commodity: optionalText(item.commodity),
      quantity,
      packageType: optionalText(item.packageType),
      packageCount,
      grossWeightKg,
      volumeCbm,
      lengthCm,
      widthCm,
      heightCm,
      cargoReadyDate,
      handlingInstructions: optionalText(item.handlingInstructions),
      notes: optionalText(item.notes),
      services: {
        create: preparedServices.map((service) => ({
          serviceType: service.serviceType,
          notes: service.notes,
        })),
      },
    };
  });

  if (errors.length > 0) {
    return { error: errors[0] };
  }

  return prepared;
}


async function authorize() {
  const { user, response } = await requireApiUser();

  if (response) {
    return {
      authorized: false,
      response,
    };
  }

  if (!viewRoles.includes(user.role)) {
    return {
      authorized: false,
      response: NextResponse.json(
        { message: "You do not have permission to access RFQs" },
        { status: 403 }
      ),
    };
  }

  return {
    authorized: true,
    user,
  };
}



// GET: List RFQs
export async function GET(request) {
   await connection();
    try {
    const auth = await authorize();

    if (!auth.authorized) {
      return auth.response;
    }

    const { searchParams } = new URL(request.url);

    const pageValue = Number(searchParams.get("page") || 1);
    const pageSizeValue = Number(searchParams.get("pageSize") || 20);

    const page =
      Number.isInteger(pageValue) && pageValue > 0 ? pageValue : 1;

    const pageSize =
      Number.isInteger(pageSizeValue) && pageSizeValue > 0
        ? Math.min(pageSizeValue, MAX_PAGE_SIZE)
        : 20;

    const status = clean(searchParams.get("status"));
    const companyId = clean(searchParams.get("companyId"));
    const search = clean(searchParams.get("search"));

    if (status && !rfqStatuses.includes(status)) {
      return NextResponse.json(
        { message: "Invalid RFQ status" },
        { status: 400 }
      );
    }

    // Base visibility scope: independent of search, filters and pagination.
    const visibilityWhere = {
  ...(auth.user.role === "SALES_EXECUTIVE"
    ? { createdById: auth.user.id }
    : {}),
};

    // Table filters: applied only to the paginated RFQ list.
    const where = {
      ...visibilityWhere,
      ...(status ? { status } : {}),
      ...(companyId ? { companyId } : {}),
      ...(search
        ? {
            OR: [
              {
                reference: {
                  contains: search,
                  mode: "insensitive",
                },
              },
              {
                subject: {
                  contains: search,
                  mode: "insensitive",
                },
              },
              {
                customerReference: {
                  contains: search,
                  mode: "insensitive",
                },
              },
              {
                company: {
                  is: {
                    companyName: {
                      contains: search,
                      mode: "insensitive",
                    },
                  },
                },
              },
            ],
          }
        : {}),
    };

    const [rfqs, total, statusCounts] = await Promise.all([
      prisma.rFQ.findMany({
        where,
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
          assignedTo: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          shipments: {
            select: {
              id: true,
              origin: true,
              destination: true,
              transportMode: true,
              services: {
                select: {
                  serviceType: true,
                },
              },
            },
            orderBy: {
              sortOrder: "asc",
            },
          },
          _count: {
            select: {
              shipments: true,
              attachments: true,
              informationRequests: true,
              quotations: true,
            },
          },
        },
        orderBy: [
          {
            submittedAt: {
              sort: "desc",
              nulls: "last",
            },
          },
          { createdAt: "desc" },
        ],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),

      // Filtered total for table pagination.
      prisma.rFQ.count({ where }),

      // Organization/user-visible totals, independent of table filters.
      prisma.rFQ.groupBy({
        by: ["status"],
        where: visibilityWhere,
        _count: {
          _all: true,
        },
      }),
    ]);

    const countsByStatus = Object.fromEntries(
      statusCounts.map((item) => [
        item.status,
        item._count._all,
      ])
    );

    const summary = {
      total: statusCounts.reduce(
        (sum, item) => sum + item._count._all,
        0
      ),
      submitted: countsByStatus.SUBMITTED || 0,
      underReview: countsByStatus.UNDER_REVIEW || 0,
      waiting: countsByStatus.WAITING_FOR_CUSTOMER || 0,
      ready: countsByStatus.READY_FOR_QUOTATION || 0,
    };

    return NextResponse.json({
      rfqs,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
      summary,
    });
  } catch (error) {
    console.error("GET RFQs error:", error);

    return NextResponse.json(
      { message: "Unable to retrieve RFQs" },
      { status: 500 }
    );
  }
}


// POST: Create a draft RFQ
export async function POST(request) {
    await connection();
  try {
    const auth = await authorize();

    if (!auth.authorized) {
      return auth.response;
    }

    const body = await request.json();

    const companyId = clean(body.companyId);
    const contactId = clean(body.contactId);
    const subject = optionalText(body.subject);
    const customerReference = optionalText(body.customerReference);

    if (!companyId) {
      return NextResponse.json(
        { message: "Customer is required." },
        { status: 400 }
      );
    }

    if (!contactId) {
      return NextResponse.json(
        { message: "Customer contact is required." },
        { status: 400 }
      );
    }

    const shipments = prepareShipments(body.shipments);

    if (shipments?.error) {
      return NextResponse.json(
        { message: shipments.error },
        { status: 400 }
      );
    }

    const customer = await prisma.company.findFirst({
      where: {
        id: companyId,
        companyTypes: { has: "CUSTOMER" },
        isActive: true,
        ...(auth.user.role === "SALES_EXECUTIVE"
          ? {
              salesExecutiveAssignments: {
                some: {
                  salesExecutiveId: auth.user.id,
                  unassignedAt: null,
                },
              },
            }
          : {}),
      },
      select: {
        id: true,
      },
    });

    if (!customer) {
      return NextResponse.json(
        { message: "The selected customer was not found or is inactive." },
        { status: 404 }
      );
    }

    const contact = await prisma.companyContact.findFirst({
      where: {
        id: contactId,
        companyId,
        isActive: true,
      },
      select: {
        id: true,
      },
    });

    if (!contact) {
      return NextResponse.json(
        {
          message:
            "The selected contact does not belong to this customer or is inactive.",
        },
        { status: 400 }
      );
    }

    const rfq = await prisma.$transaction(async (tx) => {
      const createdRFQ = await tx.rFQ.create({
        data: {
          companyId,
          contactId,
          createdById: auth.user.id,
          status: "DRAFT",
          subject,
          customerReference,
          shipments: {
            create: shipments,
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
              phone: true,
              mobile: true,
              whatsapp: true,
            },
          },
          createdBy: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          shipments: {
            include: {
              services: true,
            },
            orderBy: {
              sortOrder: "asc",
            },
          },
        },
      });

      await tx.rFQStatusHistory.create({
        data: {
          rfqId: createdRFQ.id,
          oldStatus: null,
          newStatus: "DRAFT",
          comments: "RFQ draft created.",
          changedById: auth.user.id,
        },
      });

      return createdRFQ;
    });

    return NextResponse.json(
      {
        message: "RFQ draft created successfully.",
        rfq,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST RFQ creation error:", error);

    return NextResponse.json(
      { message: "Unable to create RFQ draft." },
      { status: 500 }
    );
  }
}
