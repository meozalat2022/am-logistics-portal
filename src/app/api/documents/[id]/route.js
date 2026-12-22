
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getDocumentAccessContext,
  canManageDocuments,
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

async function getAuthorizedDocument(id, user) {
  return prisma.document.findFirst({
    where: {
      AND: [
        { id },
        { isArchived: false },
        buildDocumentAccessWhere(user),
      ],
    },
  });
}

export async function PATCH(request, { params }) {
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
        { error: "You are not authorized to edit documents." },
        { status: 403 }
      );
    }

    const { id } = await params;

    if (!id) {
      return NextResponse.json(
        { error: "Document ID is required." },
        { status: 400 }
      );
    }

    const existingDocument = await getAuthorizedDocument(
      id,
      access.user
    );

    if (!existingDocument) {
      return NextResponse.json(
        { error: "Document not found or access denied." },
        { status: 404 }
      );
    }

    const body = await request.json();

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return NextResponse.json(
        { error: "Invalid request body." },
        { status: 400 }
      );
    }

    const allowedFields = ["title", "description", "category"];

    const unexpectedFields = Object.keys(body).filter(
      (field) => !allowedFields.includes(field)
    );

    if (unexpectedFields.length > 0) {
      return NextResponse.json(
        {
          error: `Unsupported fields: ${unexpectedFields.join(", ")}`,
        },
        { status: 400 }
      );
    }

    const updateData = {};

    if (Object.prototype.hasOwnProperty.call(body, "title")) {
      if (
        typeof body.title !== "string" ||
        !body.title.trim() ||
        body.title.trim().length > 250
      ) {
        return NextResponse.json(
          {
            error: "Title is required and must not exceed 250 characters.",
          },
          { status: 400 }
        );
      }

      updateData.title = body.title.trim();
    }

    if (
      Object.prototype.hasOwnProperty.call(body, "description")
    ) {
      if (
        body.description !== null &&
        typeof body.description !== "string"
      ) {
        return NextResponse.json(
          { error: "Description must be a string or null." },
          { status: 400 }
        );
      }

      const description = body.description?.trim() || "";

      if (description.length > 5000) {
        return NextResponse.json(
          {
            error: "Description must not exceed 5,000 characters.",
          },
          { status: 400 }
        );
      }

      updateData.description = description || null;
    }

    if (Object.prototype.hasOwnProperty.call(body, "category")) {
      if (!VALID_CATEGORIES.includes(body.category)) {
        return NextResponse.json(
          { error: "Invalid document category." },
          { status: 400 }
        );
      }

      updateData.category = body.category;
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { error: "No valid fields were provided for updating." },
        { status: 400 }
      );
    }

    const document = await prisma.document.update({
      where: { id },
      data: updateData,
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

    return NextResponse.json({
      message: "Document updated successfully.",
      document: {
        ...document,
        sizeBytes: document.sizeBytes.toString(),
      },
    });
  } catch (error) {
    console.error("PATCH /api/documents/[id] error:", error);

    return NextResponse.json(
      { error: "Unable to update document." },
      { status: 500 }
    );
  }
}

export async function DELETE(request, { params }) {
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
        { error: "You are not authorized to archive documents." },
        { status: 403 }
      );
    }

    const { id } = await params;

    if (!id) {
      return NextResponse.json(
        { error: "Document ID is required." },
        { status: 400 }
      );
    }

    const existingDocument = await getAuthorizedDocument(
      id,
      access.user
    );

    if (!existingDocument) {
      return NextResponse.json(
        { error: "Document not found or access denied." },
        { status: 404 }
      );
    }

    await prisma.document.update({
      where: { id },
      data: {
        isArchived: true,
        archivedAt: new Date(),
      },
    });

    return NextResponse.json({
      message: "Document archived successfully.",
      documentId: id,
    });
  } catch (error) {
    console.error("DELETE /api/documents/[id] error:", error);

    return NextResponse.json(
      { error: "Unable to archive document." },
      { status: 500 }
    );
  }
}
