
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getDocumentAccessContext,
  buildDocumentAccessWhere,
} from "@/lib/documentAccess";
import { createDocumentSignedUrl } from "@/lib/documentsStorage";

function encodeRFC5987Value(value) {
  return encodeURIComponent(value).replace(
    /['()*]/g,
    (character) =>
      `%${character.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

function createContentDisposition(filename) {
  const safeFilename = String(filename || "document")
    .replace(/[\r\n]/g, "")
    .replace(/[\\/]/g, "_")
    .trim() || "document";

  const fallbackFilename = safeFilename
    .replace(/[^\x20-\x7E]/g, "_")
    .replace(/["\\]/g, "_");

  return `attachment; filename="${fallbackFilename}"; filename*=UTF-8''${encodeRFC5987Value(safeFilename)}`;
}

export async function GET(request, { params }) {
  try {
    const access = await getDocumentAccessContext();

    if (!access.user) {
      return NextResponse.json(
        { error: access.message },
        { status: access.status }
      );
    }

    const { id } = await params;

    if (!id) {
      return NextResponse.json(
        { error: "Document ID is required." },
        { status: 400 }
      );
    }

    const { searchParams } = new URL(request.url);
    const mode = searchParams.get("mode") || "view";

    if (!["view", "download"].includes(mode)) {
      return NextResponse.json(
        { error: "Invalid document access mode." },
        { status: 400 }
      );
    }

    const document = await prisma.document.findFirst({
      where: {
        AND: [
          { id },
          { isArchived: false },
          buildDocumentAccessWhere(access.user),
        ],
      },
      select: {
        id: true,
        title: true,
        originalFilename: true,
        mimeType: true,
        sizeBytes: true,
        storagePath: true,
      },
    });

    if (!document) {
      return NextResponse.json(
        { error: "Document not found or access denied." },
        { status: 404 }
      );
    }

    // Keep preview behavior unchanged.
    if (mode === "view") {
      const signedUrl = await createDocumentSignedUrl(
        document.storagePath
      );

      return NextResponse.json({
        downloadUrl: signedUrl,
        mode,
        expiresIn: 300,
        document: {
          id: document.id,
          title: document.title,
          originalFilename: document.originalFilename,
          mimeType: document.mimeType,
          sizeBytes: document.sizeBytes.toString(),
        },
      });
    }

    // Download through our API to control the filename encoding.
    const signedUrl = await createDocumentSignedUrl(
      document.storagePath
    );

    const fileResponse = await fetch(signedUrl);

    if (!fileResponse.ok || !fileResponse.body) {
      throw new Error("Unable to retrieve the document from storage.");
    }

    return new Response(fileResponse.body, {
      status: 200,
      headers: {
        "Content-Type":
          document.mimeType || "application/octet-stream",
        "Content-Disposition": createContentDisposition(
          document.originalFilename
        ),
        "Content-Length": document.sizeBytes.toString(),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("GET /api/documents/[id]/download error:", error);

    return NextResponse.json(
      { error: "Unable to generate document access link." },
      { status: 500 }
    );
  }
}
