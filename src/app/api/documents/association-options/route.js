
import { NextResponse, connection } from "next/server";
import {
  getDocumentAccessContext,
  canManageDocuments,
} from "@/lib/documentAccess";
import { prisma } from "@/lib/prisma";

const SEARCH_PERMISSIONS = {
  company: [
    "SUPER_ADMIN",
    "OPERATIONS_SPECIALIST",
    "OPERATIONS_MANAGER",
  ],
  rfq: [
    "SUPER_ADMIN",
    "OPERATIONS_SPECIALIST",
  ],
  quotation: [
    "SUPER_ADMIN",
    "OPERATIONS_SPECIALIST",
  ],
  operation: [
    "SUPER_ADMIN",
    "OPERATIONS_SPECIALIST",
    "OPERATIONS_MANAGER",
  ],
};

const MAX_RESULTS = 20;
const MAX_QUERY_LENGTH = 100;

function buildSearchResponse(options) {
  return NextResponse.json({ options });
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

    if (!canManageDocuments(access.user)) {
      return NextResponse.json(
        { error: "You are not authorized to search association records." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);

    const type = searchParams.get("type");
    const query = (searchParams.get("q") || "").trim();

    if (!type || !SEARCH_PERMISSIONS[type]) {
      return NextResponse.json(
        { error: "A valid association type is required." },
        { status: 400 }
      );
    }

    if (!SEARCH_PERMISSIONS[type].includes(access.user.role)) {
      return NextResponse.json(
        {
          error: `You are not authorized to search ${type} records.`,
        },
        { status: 403 }
      );
    }

    if (query.length > MAX_QUERY_LENGTH) {
      return NextResponse.json(
        {
          error: `Search query cannot exceed ${MAX_QUERY_LENGTH} characters.`,
        },
        { status: 400 }
      );
    }

    const searchTerm = query || undefined;

    switch (type) {
      case "company": {
        const options = await prisma.company.findMany({
          where: {
            companyTypes: {
              has: "CUSTOMER",
            },
            ...(searchTerm
              ? {
                  OR: [
                    {
                      companyCode: {
                        contains: searchTerm,
                        mode: "insensitive",
                      },
                    },
                    {
                      companyName: {
                        contains: searchTerm,
                        mode: "insensitive",
                      },
                    },
                  ],
                }
              : {}),
          },
          select: {
            id: true,
            companyCode: true,
            companyName: true,
          },
          orderBy: {
            companyName: "asc",
          },
          take: MAX_RESULTS,
        });

        return buildSearchResponse(
          options.map((company) => ({
            id: company.id,
            label: `${company.companyCode} — ${company.companyName}`,
            details: company.companyName,
          }))
        );
      }

      case "rfq": {
        const options = await prisma.rFQ.findMany({
          where: searchTerm
            ? {
                OR: [
                  {
                    reference: {
                      contains: searchTerm,
                      mode: "insensitive",
                    },
                  },
                  {
                    subject: {
                      contains: searchTerm,
                      mode: "insensitive",
                    },
                  },
                  {
                    company: {
                      companyName: {
                        contains: searchTerm,
                        mode: "insensitive",
                      },
                    },
                  },
                ],
              }
            : {},
          select: {
            id: true,
            reference: true,
            subject: true,
            status: true,
            company: {
              select: {
                companyName: true,
              },
            },
          },
          orderBy: {
            createdAt: "desc",
          },
          take: MAX_RESULTS,
        });

        return buildSearchResponse(
          options.map((rfq) => ({
            id: rfq.id,
            label: rfq.reference,
            details: [
              rfq.subject,
              rfq.company.companyName,
              rfq.status,
            ]
              .filter(Boolean)
              .join(" • "),
          }))
        );
      }

      case "quotation": {
        const options = await prisma.quotation.findMany({
          where: searchTerm
            ? {
                OR: [
                  {
                    reference: {
                      contains: searchTerm,
                      mode: "insensitive",
                    },
                  },
                  {
                    customerNameSnapshot: {
                      contains: searchTerm,
                      mode: "insensitive",
                    },
                  },
                  {
                    company: {
                      companyName: {
                        contains: searchTerm,
                        mode: "insensitive",
                      },
                    },
                  },
                ],
              }
            : {},
          select: {
            id: true,
            reference: true,
            customerNameSnapshot: true,
            status: true,
            revisionNumber: true,
            company: {
              select: {
                companyName: true,
              },
            },
          },
          orderBy: {
            createdAt: "desc",
          },
          take: MAX_RESULTS,
        });

        return buildSearchResponse(
          options.map((quotation) => ({
            id: quotation.id,
            label: quotation.reference,
            details: [
              quotation.customerNameSnapshot ||
                quotation.company.companyName,
              quotation.status,
              `Revision ${quotation.revisionNumber}`,
            ]
              .filter(Boolean)
              .join(" • "),
          }))
        );
      }

      case "operation": {
        const options = await prisma.operation.findMany({
          where: searchTerm
            ? {
                OR: [
                  {
                    reference: {
                      contains: searchTerm,
                      mode: "insensitive",
                    },
                  },
                  {
                    title: {
                      contains: searchTerm,
                      mode: "insensitive",
                    },
                  },
                  {
                    company: {
                      companyName: {
                        contains: searchTerm,
                        mode: "insensitive",
                      },
                    },
                  },
                ],
              }
            : {},
          select: {
            id: true,
            reference: true,
            title: true,
            status: true,
            company: {
              select: {
                companyName: true,
              },
            },
          },
          orderBy: {
            createdAt: "desc",
          },
          take: MAX_RESULTS,
        });

        return buildSearchResponse(
          options.map((operation) => ({
            id: operation.id,
            label: operation.reference,
            details: [
              operation.title,
              operation.company.companyName,
              operation.status,
            ]
              .filter(Boolean)
              .join(" • "),
          }))
        );
      }

      default:
        return NextResponse.json(
          { error: "Unsupported association type." },
          { status: 400 }
        );
    }
  } catch (error) {
    console.error(
      "GET /api/documents/association-options error:",
      error
    );

    return NextResponse.json(
      { error: "Unable to search association records." },
      { status: 500 }
    );
  }
}
