
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getDocumentAccessContext,
  canManageDocuments,
} from "@/lib/documentAccess";
import {
  uploadDocumentFile,
  deleteDocumentFile,
} from "@/lib/documentsStorage";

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

const RECORD_ACCESS_ROLES = [
  "SUPER_ADMIN",
  "OPERATIONS_SPECIALIST",
];

function parseLinks(value) {
  if (!value) {
    return {
      companyIds: [],
      rfqIds: [],
      quotationIds: [],
      operationIds: [],
    };
  }

  let parsed;

  try {
    parsed = JSON.parse(value);
  } catch {
    throw new Error("The links field must contain valid JSON.");
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Invalid document links format.");
  }

  const result = {};

  for (const field of [
    "companyIds",
    "rfqIds",
    "quotationIds",
    "operationIds",
  ]) {
    const ids = parsed[field] ?? [];

    if (
      !Array.isArray(ids) ||
      ids.some((id) => typeof id !== "string" || !id.trim())
    ) {
      throw new Error(`Invalid ${field} value.`);
    }

    result[field] = [...new Set(ids.map((id) => id.trim()))];

    if (result[field].length > 50) {
      throw new Error(`A maximum of 50 ${field} links is allowed.`);
    }
  }

  return result;
}

async function validateLinks(links, role) {
  const {
    companyIds,
    rfqIds,
    quotationIds,
    operationIds,
  } = links;

  if (
    !RECORD_ACCESS_ROLES.includes(role) &&
    (rfqIds.length > 0 || quotationIds.length > 0)
  ) {
    throw new Error(
      "You are not authorized to link documents to RFQs or quotations."
    );
  }

  if (companyIds.length > 0) {
    const companies = await prisma.company.findMany({
      where: {
        id: { in: companyIds },
        companyTypes: { has: "CUSTOMER" },
      },
      select: { id: true },
    });

    if (companies.length !== companyIds.length) {
      throw new Error(
        "One or more selected customers are invalid."
      );
    }
  }

  if (rfqIds.length > 0) {
    const rfqs = await prisma.rFQ.findMany({
      where: { id: { in: rfqIds } },
      select: { id: true },
    });

    if (rfqs.length !== rfqIds.length) {
      throw new Error("One or more selected RFQs are invalid.");
    }
  }

  if (quotationIds.length > 0) {
    const quotations = await prisma.quotation.findMany({
      where: { id: { in: quotationIds } },
      select: { id: true },
    });

    if (quotations.length !== quotationIds.length) {
      throw new Error(
        "One or more selected quotations are invalid."
      );
    }
  }

  if (operationIds.length > 0) {
    const operations = await prisma.operation.findMany({
      where: { id: { in: operationIds } },
      select: { id: true },
    });

    if (operations.length !== operationIds.length) {
      throw new Error(
        "One or more selected operations are invalid."
      );
    }
  }
}

function buildLinkData(links) {
  return {
    ...(links.companyIds.length > 0 && {
      companyLinks: {
        create: links.companyIds.map((id) => ({
          company: {
            connect: { id },
          },
        })),
      },
    }),

    ...(links.rfqIds.length > 0 && {
      rfqLinks: {
        create: links.rfqIds.map((id) => ({
          rfq: {
            connect: { id },
          },
        })),
      },
    }),

    ...(links.quotationIds.length > 0 && {
      quotationLinks: {
        create: links.quotationIds.map((id) => ({
          quotation: {
            connect: { id },
          },
        })),
      },
    }),

    ...(links.operationIds.length > 0 && {
      operationLinks: {
        create: links.operationIds.map((id) => ({
          operation: {
            connect: { id },
          },
        })),
      },
    }),
  };
}

export async function POST(request) {
  const access = await getDocumentAccessContext();

  if (!access.user) {
    return NextResponse.json(
      { error: access.message },
      { status: access.status }
    );
  }

  if (!canManageDocuments(access.user)) {
    return NextResponse.json(
      { error: "You are not authorized to upload documents." },
      { status: 403 }
    );
  }

  let uploadedFile = null;

  try {
    const formData = await request.formData();

    const file = formData.get("file");

    if (!file || typeof file.arrayBuffer !== "function") {
      return NextResponse.json(
        { error: "A valid file is required." },
        { status: 400 }
      );
    }

    const title =
      String(formData.get("title") || "").trim() ||
      String(file.name || "").trim();

    const description =
      String(formData.get("description") || "").trim();

    const category =
      String(formData.get("category") || "OTHER").trim();

    if (!title || title.length > 250) {
      return NextResponse.json(
        { error: "Document title is required and must not exceed 250 characters." },
        { status: 400 }
      );
    }

    if (description.length > 5000) {
      return NextResponse.json(
        { error: "Description must not exceed 5,000 characters." },
        { status: 400 }
      );
    }

    if (!VALID_CATEGORIES.includes(category)) {
      return NextResponse.json(
        { error: "Invalid document category." },
        { status: 400 }
      );
    }

    const links = parseLinks(formData.get("links"));

    await validateLinks(links, access.user.role);

    uploadedFile = await uploadDocumentFile({ file });

    const document = await prisma.document.create({
      data: {
        title,
        description: description || null,
        category,
        originalFilename: uploadedFile.originalFilename,
        storagePath: uploadedFile.storagePath,
        mimeType: uploadedFile.mimeType,
        sizeBytes: BigInt(uploadedFile.sizeBytes),
        uploadedById: access.user.id,
        ...buildLinkData(links),
      },
      include: {
        uploadedBy: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    return NextResponse.json(
      {
        message: "Document uploaded successfully.",
        document: {
          ...document,
          sizeBytes: document.sizeBytes.toString(),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/documents/upload error:", error);

    if (uploadedFile?.storagePath) {
      try {
        await deleteDocumentFile(uploadedFile.storagePath);
      } catch (cleanupError) {
        console.error(
          "Document upload rollback failed:",
          cleanupError
        );
      }
    }

    const clientErrors = [
      "The links field must contain valid JSON.",
      "Invalid document links format.",
      "Invalid companyIds value.",
      "Invalid rfqIds value.",
      "Invalid quotationIds value.",
      "Invalid operationIds value.",
      "One or more selected customers are invalid.",
      "One or more selected RFQs are invalid.",
      "One or more selected quotations are invalid.",
      "One or more selected operations are invalid.",
      "You are not authorized to link documents to RFQs or quotations.",
    ];

    if (
      error.message === "A maximum of 50 companyIds links is allowed." ||
      error.message === "A maximum of 50 rfqIds links is allowed." ||
      error.message === "A maximum of 50 quotationIds links is allowed." ||
      error.message === "A maximum of 50 operationIds links is allowed."
    ) {
      return NextResponse.json(
        { error: error.message },
        { status: 400 }
      );
    }

    if (clientErrors.includes(error.message)) {
      return NextResponse.json(
        { error: error.message },
        { status: 400 }
      );
    }

    if (
      error.message === "The uploaded file is empty or invalid." ||
      error.message === "The maximum document file size is 20 MB."
    ) {
      return NextResponse.json(
        { error: error.message },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: error.message || "Unable to upload document." },
      { status: 500 }
    );
  }
}
