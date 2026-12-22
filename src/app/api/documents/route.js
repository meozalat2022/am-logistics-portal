
import { NextResponse, connection } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getDocumentAccessContext,
  buildDocumentAccessWhere,
} from "@/lib/documentAccess";

const VALID_CATEGORIES = [
  "CUSTOMER_DOCUMENT",
  "COMMERCIAL_DOCUMENT",
  "SHIPPING_DOCUMENT",
  "CUSTOMS_DOCUMENT",
  "FINANCIAL_DOCUMENT",
  "LEGAL_DOCUMENT",
  "INTERNAL_DOCUMENT",
  "OTHER",
];

const COMPANY_ACCESS_ROLES = [
  "SUPER_ADMIN",
  "OPERATIONS_SPECIALIST",
  "OPERATIONS_MANAGER",
];

const RFQ_ACCESS_ROLES = [
  "SUPER_ADMIN",
  "OPERATIONS_SPECIALIST",
];

const QUOTATION_ACCESS_ROLES = [
  "SUPER_ADMIN",
  "SALES_EXECUTIVE",
  "OPERATIONS_SPECIALIST",
  "FINANCE",
];

const OPERATION_ACCESS_ROLES = [
  "SUPER_ADMIN",
  "OPERATIONS_SPECIALIST",
  "OPERATIONS_MANAGER",
];

function buildDocumentIncludes(user) {
  const include = {
    uploadedBy: {
      select: {
        id: true,
        name: true,
        email: true,
      },
    },
    companyLinks: false,
    rfqLinks: false,
    quotationLinks: false,
    operationLinks: false,
  };

  if (COMPANY_ACCESS_ROLES.includes(user.role)) {
    include.companyLinks = {
      include: {
        company: {
          select: {
            id: true,
            companyName: true,
            companyTypes: true,
          },
        },
      },
    };
  } else if (user.role === "SALES_EXECUTIVE") {
    include.companyLinks = {
      where: {
        company: {
          salesExecutiveAssignments: {
            some: {
              salesExecutiveId: user.id,
              unassignedAt: null,
            },
          },
        },
      },
      include: {
        company: {
          select: {
            id: true,
            companyName: true,
            companyTypes: true,
          },
        },
      },
    };
  }

  if (RFQ_ACCESS_ROLES.includes(user.role)) {
    include.rfqLinks = {
      include: {
        rfq: {
          select: {
            id: true,
            reference: true,
            subject: true,
            status: true,
          },
        },
      },
    };
  } else if (user.role === "SALES_EXECUTIVE") {
    include.rfqLinks = {
      where: {
        rfq: {
          createdById: user.id,
        },
      },
      include: {
        rfq: {
          select: {
            id: true,
            reference: true,
            subject: true,
            status: true,
          },
        },
      },
    };
  }

  if (QUOTATION_ACCESS_ROLES.includes(user.role)) {
    include.quotationLinks = {
      include: {
        quotation: {
          select: {
            id: true,
            reference: true,
            status: true,
            companyId: true,
          },
        },
      },
    };
  }

  if (OPERATION_ACCESS_ROLES.includes(user.role)) {
    include.operationLinks = {
      include: {
        operation: {
          select: {
            id: true,
            reference: true,
            title: true,
            status: true,
            companyId: true,
          },
        },
      },
    };
  }

  return include;
}

export async function GET(request) {
    await connection();
  try {
    const access = await getDocumentAccessContext();

    if (!access.user) {
      return NextResponse.json(
        { error: access.message },
        { status: access.status }
      );
    }

    const user = access.user;
    const { searchParams } = new URL(request.url);

    const search = searchParams.get("search")?.trim() || "";
    const category = searchParams.get("category")?.trim() || "";

    const requestedPage = Number(searchParams.get("page") || 1);
    const requestedPageSize = Number(
      searchParams.get("pageSize") || 20
    );

    const page =
      Number.isInteger(requestedPage) && requestedPage > 0
        ? requestedPage
        : 1;

    const pageSize =
      Number.isInteger(requestedPageSize) &&
      requestedPageSize > 0
        ? Math.min(requestedPageSize, 100)
        : 20;

    if (category && !VALID_CATEGORIES.includes(category)) {
      return NextResponse.json(
        { error: "Invalid document category." },
        { status: 400 }
      );
    }

    const accessWhere = buildDocumentAccessWhere(user);

    const where = {
      AND: [
        accessWhere,
        { isArchived: false },
        ...(category ? [{ category }] : []),
        ...(search
          ? [
              {
                OR: [
                  {
                    title: {
                      contains: search,
                      mode: "insensitive",
                    },
                  },
                  {
                    originalFilename: {
                      contains: search,
                      mode: "insensitive",
                    },
                  },
                  {
                    description: {
                      contains: search,
                      mode: "insensitive",
                    },
                  },
                ],
              },
            ]
          : []),
      ],
    };

    const [documents, total] = await prisma.$transaction([
      prisma.document.findMany({
        where,
        include: buildDocumentIncludes(user),
        orderBy: {
          createdAt: "desc",
        },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.document.count({ where }),
    ]);

    const serializedDocuments = documents.map((document) => ({
      ...document,
      sizeBytes: document.sizeBytes.toString(),
    }));

    return NextResponse.json({
      documents: serializedDocuments,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  } catch (error) {
    console.error("GET /api/documents error:", error);

    return NextResponse.json(
      { error: "Unable to retrieve documents." },
      { status: 500 }
    );
  }
}
