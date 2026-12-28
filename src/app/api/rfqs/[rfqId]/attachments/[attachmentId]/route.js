

import { NextResponse, connection } from "next/server";
import { requireApiUser } from "@/lib/apiAuth";
import { prisma } from "@/lib/prisma";
import {
  createRFQDocumentSignedUrl,
  deleteRFQDocument,
} from "@/lib/rfqStorage";


const ALLOWED_ROLES = [
  "SUPER_ADMIN",
  "OPERATIONS_SPECIALIST",
  "SALES_EXECUTIVE",
];

const OPERATIONS_ROLES = [
  "SUPER_ADMIN",
  "OPERATIONS_SPECIALIST",
];

export async function GET(request, { params }) {
await connection();
  try {
    
const { user, response } = await requireApiUser();

if (response) {
  return response;
}

if (!ALLOWED_ROLES.includes(user.role)) {
  return NextResponse.json(
    { error: "You do not have permission to access RFQ documents." },
    { status: 403 }
  );
}


   
    const { rfqId, attachmentId } = await params;

    if (!rfqId || !attachmentId) {
      return NextResponse.json(
        { error: "RFQ ID and attachment ID are required." },
        { status: 400 }
      );
    }

    const attachment = await prisma.rFQAttachment.findFirst({
      where: {
        id: attachmentId,
        rfqId,
      },
      select: {
        id: true,
        rfqId: true,
        storagePath: true,
        originalFilename: true,
        mimeType: true,
        sizeBytes: true,
        rfq: {
          select: {
            createdById: true,
          },
        },
      },
    });

    if (!attachment) {
      return NextResponse.json(
        { error: "RFQ document not found." },
        { status: 404 }
      );
    }

    const isOperationsUser = OPERATIONS_ROLES.includes(
      user.role
    );

    if (
      !isOperationsUser &&
      attachment.rfq.createdById !== user.id
    ) {
      return NextResponse.json(
        { error: "You do not have access to this RFQ document." },
        { status: 403 }
      );
    }

    const signedUrl = await createRFQDocumentSignedUrl(
      attachment.storagePath
    );

    return NextResponse.json({
      message: "Download link generated successfully.",
      download: {
        url: signedUrl,
        filename: attachment.originalFilename,
        mimeType: attachment.mimeType,
        sizeBytes: attachment.sizeBytes.toString(),
        expiresInSeconds: 300,
      },
    });
  } catch (error) {
    console.error("RFQ document download error:", error);

    return NextResponse.json(
      { error: "Unable to generate the RFQ document download link." },
      { status: 500 }
    );
  }
}

export async function DELETE(request, { params }) {
await connection();
  try {
    
const { user, response } = await requireApiUser();

if (response) {
  return response;
}

if (!ALLOWED_ROLES.includes(user.role)) {
  return NextResponse.json(
    { error: "You do not have permission to delete RFQ documents." },
    { status: 403 }
  );
}


    const { rfqId, attachmentId } = await params;

    if (!rfqId || !attachmentId) {
      return NextResponse.json(
        { error: "RFQ ID and attachment ID are required." },
        { status: 400 }
      );
    }

    const attachment = await prisma.rFQAttachment.findFirst({
      where: {
        id: attachmentId,
        rfqId,
      },
      select: {
        id: true,
        storagePath: true,
        rfq: {
          select: {
            id: true,
            status: true,
            createdById: true,
          },
        },
      },
    });

    if (!attachment) {
      return NextResponse.json(
        { error: "RFQ document not found." },
        { status: 404 }
      );
    }

    if (attachment.rfq.status !== "DRAFT") {
      return NextResponse.json(
        {
          error: "Documents can only be deleted while the RFQ is in DRAFT status.",
        },
        { status: 409 }
      );
    }

    const isOperationsUser = OPERATIONS_ROLES.includes(
      user.role
    );

    if (
      !isOperationsUser &&
      attachment.rfq.createdById !== user.id
    ) {
      return NextResponse.json(
        { error: "You do not have permission to delete this RFQ document." },
        { status: 403 }
      );
    }

    await deleteRFQDocument(attachment.storagePath);

    await prisma.rFQAttachment.delete({
      where: {
        id: attachment.id,
      },
    });

    return NextResponse.json({
      message: "RFQ document deleted successfully.",
      attachmentId: attachment.id,
    });
  } catch (error) {
    console.error("RFQ document deletion error:", error);

    return NextResponse.json(
      { error: "Unable to delete the RFQ document." },
      { status: 500 }
    );
  }
}
