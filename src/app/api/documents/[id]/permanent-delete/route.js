
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getDocumentAccessContext,
  canPermanentlyDeleteDocuments,
} from "@/lib/documentAccess";
import { deleteDocumentFile } from "@/lib/documentsStorage";

export async function POST(request, { params }) {
  try {
    const { user, status, message } = await getDocumentAccessContext();

    if (status) {
      return NextResponse.json(
        { error: message },
        { status }
      );
    }

    if (!canPermanentlyDeleteDocuments(user)) {
      return NextResponse.json(
        { error: "Only Super Admin can permanently delete documents." },
        { status: 403 }
      );
    }

    const { id } = await params;

    if (!id || typeof id !== "string") {
      return NextResponse.json(
        { error: "A valid document ID is required." },
        { status: 400 }
      );
    }

    const document = await prisma.document.findUnique({
      where: { id },
      select: {
        id: true,
        title: true,
        originalFilename: true,
        storagePath: true,
      },
    });

    if (!document) {
      return NextResponse.json(
        { error: "Document not found." },
        { status: 404 }
      );
    }

    // Delete the database record first.
    // Prisma cascades the deletion to all four document-link models.
    await prisma.document.delete({
      where: { id: document.id },
    });

    // Remove the physical file from the private Supabase bucket.
    try {
      await deleteDocumentFile(document.storagePath);
    } catch (storageError) {
      console.error(
        "Document database record was deleted, but physical file cleanup failed:",
        {
          documentId: document.id,
          error: storageError?.message,
        }
      );

      return NextResponse.json(
        {
          error:
            "The document record was deleted, but its stored file could not be removed. Please contact the system administrator for storage cleanup.",
          databaseDeleted: true,
          fileDeleted: false,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: "Document permanently deleted.",
      databaseDeleted: true,
      fileDeleted: true,
    });
  } catch (error) {
    console.error("Permanent document deletion error:", error);

    return NextResponse.json(
      { error: "Unable to permanently delete the document." },
      { status: 500 }
    );
  }
}
