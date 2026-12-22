
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getDocumentAccessContext,
  canManageDocuments,
  buildDocumentAccessWhere,
} from "@/lib/documentAccess";

const LINK_PERMISSIONS = {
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

const LINK_CONFIG = {
  company: {
    delegate: "documentCompanyLink",
    foreignKey: "companyId",
  },
  rfq: {
    delegate: "documentRFQLink",
    foreignKey: "rfqId",
  },
  quotation: {
    delegate: "documentQuotationLink",
    foreignKey: "quotationId",
  },
  operation: {
    delegate: "documentOperationLink",
    foreignKey: "operationId",
  },
};

async function getAuthorizedDocument(id, user) {
  return prisma.document.findFirst({
    where: {
      AND: [
        { id },
        { isArchived: false },
        buildDocumentAccessWhere(user),
      ],
    },
    select: { id: true },
  });
}

async function validateTargetRecord(type, recordId) {
  switch (type) {
    case "company":
      return prisma.company.findFirst({
        where: {
          id: recordId,
          companyTypes: { has: "CUSTOMER" },
        },
        select: { id: true },
      });

    case "rfq":
      return prisma.rFQ.findUnique({
        where: { id: recordId },
        select: { id: true },
      });

    case "quotation":
      return prisma.quotation.findUnique({
        where: { id: recordId },
        select: { id: true },
      });

    case "operation":
      return prisma.operation.findUnique({
        where: { id: recordId },
        select: { id: true },
      });

    default:
      return null;
  }
}

function validateRequestBody(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return "Invalid request body.";
  }

  const allowedFields = ["type", "recordId"];

  if (Object.keys(body).some((field) => !allowedFields.includes(field))) {
    return "Only type and recordId are accepted.";
  }

  if (typeof body.type !== "string" || !LINK_CONFIG[body.type]) {
    return "Invalid association type.";
  }

  if (typeof body.recordId !== "string" || !body.recordId.trim()) {
    return "A valid recordId is required.";
  }

  return null;
}

async function authorizeDocumentRequest(params) {
  const access = await getDocumentAccessContext();

  if (!access.user) {
    return {
      error: NextResponse.json(
        { error: access.message },
        { status: access.status }
      ),
    };
  }

  if (!canManageDocuments(access.user)) {
    return {
      error: NextResponse.json(
        { error: "You are not authorized to manage document associations." },
        { status: 403 }
      ),
    };
  }

  const { id } = await params;

  if (!id) {
    return {
      error: NextResponse.json(
        { error: "Document ID is required." },
        { status: 400 }
      ),
    };
  }

  const document = await getAuthorizedDocument(id, access.user);

  if (!document) {
    return {
      error: NextResponse.json(
        { error: "Document not found or access denied." },
        { status: 404 }
      ),
    };
  }

  return { id, user: access.user };
}

async function authorizeLinkRequest(request, params) {
  const authorization = await authorizeDocumentRequest(params);

  if (authorization.error) {
    return authorization;
  }

  let body;

  try {
    body = await request.json();
  } catch {
    return {
      error: NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      ),
    };
  }

  const validationError = validateRequestBody(body);

  if (validationError) {
    return {
      error: NextResponse.json(
        { error: validationError },
        { status: 400 }
      ),
    };
  }

  const { type, recordId } = body;
  const { id, user } = authorization;

  if (!LINK_PERMISSIONS[type].includes(user.role)) {
    return {
      error: NextResponse.json(
        {
          error: `You are not authorized to manage ${type} associations.`,
        },
        { status: 403 }
      ),
    };
  }

  return {
    id,
    type,
    recordId: recordId.trim(),
    user,
  };
}

// GET: Return only associations the current user is allowed to manage.
export async function GET(request, { params }) {
  try {
    const authorization = await authorizeDocumentRequest(params);

    if (authorization.error) {
      return authorization.error;
    }

    const { id, user } = authorization;

    const canViewCompany = LINK_PERMISSIONS.company.includes(user.role);
    const canViewRFQ = LINK_PERMISSIONS.rfq.includes(user.role);
    const canViewQuotation = LINK_PERMISSIONS.quotation.includes(user.role);
    const canViewOperation = LINK_PERMISSIONS.operation.includes(user.role);

    const [
      companyLinks,
      rfqLinks,
      quotationLinks,
      operationLinks,
    ] = await Promise.all([
      canViewCompany
        ? prisma.documentCompanyLink.findMany({
            where: { documentId: id },
            select: {
              createdAt: true,
              company: {
                select: {
                  id: true,
                  companyCode: true,
                  companyName: true,
                },
              },
            },
            orderBy: { createdAt: "asc" },
          })
        : [],

      canViewRFQ
        ? prisma.documentRFQLink.findMany({
            where: { documentId: id },
            select: {
              createdAt: true,
              rfq: {
                select: {
                  id: true,
                  reference: true,
                  subject: true,
                  status: true,
                  company: {
                    select: { companyName: true },
                  },
                },
              },
            },
            orderBy: { createdAt: "asc" },
          })
        : [],

      canViewQuotation
        ? prisma.documentQuotationLink.findMany({
            where: { documentId: id },
            select: {
              createdAt: true,
              quotation: {
                select: {
                  id: true,
                  reference: true,
                  customerNameSnapshot: true,
                  status: true,
                  revisionNumber: true,
                  company: {
                    select: { companyName: true },
                  },
                },
              },
            },
            orderBy: { createdAt: "asc" },
          })
        : [],

      canViewOperation
        ? prisma.documentOperationLink.findMany({
            where: { documentId: id },
            select: {
              createdAt: true,
              operation: {
                select: {
                  id: true,
                  reference: true,
                  title: true,
                  status: true,
                  company: {
                    select: { companyName: true },
                  },
                },
              },
            },
            orderBy: { createdAt: "asc" },
          })
        : [],
    ]);

    return NextResponse.json({
      links: {
        company: companyLinks.map((link) => ({
          recordId: link.company.id,
          companyCode: link.company.companyCode,
          companyName: link.company.companyName,
          createdAt: link.createdAt,
        })),

        rfq: rfqLinks.map((link) => ({
          recordId: link.rfq.id,
          reference: link.rfq.reference,
          subject: link.rfq.subject,
          status: link.rfq.status,
          companyName: link.rfq.company.companyName,
          createdAt: link.createdAt,
        })),

        quotation: quotationLinks.map((link) => ({
          recordId: link.quotation.id,
          reference: link.quotation.reference,
          customerName:
            link.quotation.customerNameSnapshot ||
            link.quotation.company.companyName,
          status: link.quotation.status,
          revisionNumber: link.quotation.revisionNumber,
          createdAt: link.createdAt,
        })),

        operation: operationLinks.map((link) => ({
          recordId: link.operation.id,
          reference: link.operation.reference,
          title: link.operation.title,
          status: link.operation.status,
          companyName: link.operation.company.companyName,
          createdAt: link.createdAt,
        })),
      },
    });
  } catch (error) {
    console.error("GET /api/documents/[id]/links error:", error);

    return NextResponse.json(
      { error: "Unable to retrieve document associations." },
      { status: 500 }
    );
  }
}

// POST: Create an association.
export async function POST(request, { params }) {
  try {
    const authorization = await authorizeLinkRequest(request, params);

    if (authorization.error) {
      return authorization.error;
    }

    const { id, type, recordId } = authorization;

    const target = await validateTargetRecord(type, recordId);

    if (!target) {
      return NextResponse.json(
        { error: `The selected ${type} record was not found.` },
        { status: 404 }
      );
    }

    const config = LINK_CONFIG[type];
    const delegate = prisma[config.delegate];

    const result = await delegate.createMany({
      data: [
        {
          documentId: id,
          [config.foreignKey]: recordId,
        },
      ],
      skipDuplicates: true,
    });

    if (result.count === 0) {
      return NextResponse.json({
        message: "This association already exists.",
        linked: false,
        type,
        recordId,
      });
    }

    return NextResponse.json(
      {
        message: "Document association created successfully.",
        linked: true,
        type,
        recordId,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/documents/[id]/links error:", error);

    return NextResponse.json(
      { error: "Unable to create document association." },
      { status: 500 }
    );
  }
}

// DELETE: Remove an association without deleting the document or file.
export async function DELETE(request, { params }) {
  try {
    const authorization = await authorizeLinkRequest(request, params);

    if (authorization.error) {
      return authorization.error;
    }

    const { id, type, recordId } = authorization;

    const config = LINK_CONFIG[type];
    const delegate = prisma[config.delegate];

    const result = await delegate.deleteMany({
      where: {
        documentId: id,
        [config.foreignKey]: recordId,
      },
    });

    if (result.count === 0) {
      return NextResponse.json(
        { error: "The requested association does not exist." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      message: "Document association removed successfully.",
      removed: true,
      type,
      recordId,
      documentPreserved: true,
      filePreserved: true,
    });
  } catch (error) {
    console.error("DELETE /api/documents/[id]/links error:", error);

    return NextResponse.json(
      { error: "Unable to remove document association." },
      { status: 500 }
    );
  }
}
