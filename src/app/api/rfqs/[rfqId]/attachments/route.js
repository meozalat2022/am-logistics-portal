
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { uploadRFQDocument } from "@/lib/rfqStorage";

const ALLOWED_ROLES = [
  "SUPER_ADMIN",
  "OPERATIONS_SPECIALIST",
  "SALES_EXECUTIVE",
];

const OPERATIONS_ROLES = ["SUPER_ADMIN", "OPERATIONS_SPECIALIST"];

const MAX_FILE_SIZE = 20 * 1024 * 1024;

const ALLOWED_EXTENSIONS = new Set([
  "pdf",
  "jpg",
  "jpeg",
  "png",
  "webp",
  "eml",
  "msg",
  "doc",
  "docx",
  "xls",
  "xlsx",
]);

const ALLOWED_CATEGORIES = [
  "CUSTOMER_REQUEST_EVIDENCE",
  "SUPPORTING_DOCUMENT",
  "CARGO_PHOTO",
  "OTHER",
];

const ALLOWED_EVIDENCE_TYPES = [
  "CUSTOMER_EMAIL",
  "WHATSAPP",
  "SIGNED_REQUEST",
  "CUSTOMER_DOCUMENT",
  "OTHER",
];

const MIME_TYPES_BY_EXTENSION = {
  pdf: ["application/pdf"],
  jpg: ["image/jpeg"],
  jpeg: ["image/jpeg"],
  png: ["image/png"],
  webp: ["image/webp"],
  eml: ["message/rfc822", "application/octet-stream"],
  msg: [
    "application/vnd.ms-outlook",
    "application/octet-stream",
  ],
  doc: ["application/msword", "application/octet-stream"],
  docx: [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/octet-stream",
  ],
  xls: [
    "application/vnd.ms-excel",
    "application/octet-stream",
  ],
  xlsx: [
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/octet-stream",
  ],
};

export async function POST(request, { params }) {
  request.headers.get("cookie");

  let uploadedStoragePath = null;

  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized." },
        { status: 401 }
      );
    }

    if (!ALLOWED_ROLES.includes(session.user.role)) {
      return NextResponse.json(
        { error: "You do not have permission to upload RFQ documents." },
        { status: 403 }
      );
    }

    const { rfqId } = await params;

    if (!rfqId) {
      return NextResponse.json(
        { error: "RFQ ID is required." },
        { status: 400 }
      );
    }

    const isOperationsUser = OPERATIONS_ROLES.includes(
      session.user.role
    );

    const rfq = await prisma.rFQ.findUnique({
      where: { id: rfqId },
      select: {
        id: true,
        createdById: true,
        status: true,
      },
    });

    if (!rfq) {
      return NextResponse.json(
        { error: "RFQ not found." },
        { status: 404 }
      );
    }

    if (
      !isOperationsUser &&
      rfq.createdById !== session.user.id
    ) {
      return NextResponse.json(
        { error: "You do not have access to this RFQ." },
        { status: 403 }
      );
    }

    if (["CLOSED", "CANCELLED"].includes(rfq.status)) {
      return NextResponse.json(
        { error: "Documents cannot be uploaded to a closed or cancelled RFQ." },
        { status: 409 }
      );
    }

    if (
      session.user.role === "SALES_EXECUTIVE" &&
      !["DRAFT", "WAITING_FOR_CUSTOMER"].includes(rfq.status)
    ) {
      return NextResponse.json(
        {
          error:
            "Sales Executives can upload documents only to their draft RFQs or while responding to a customer information request.",
        },
        { status: 403 }
      );
    }

    const formData = await request.formData();

    const file = formData.get("file");
    const category = formData.get("category");
    const evidenceType = formData.get("evidenceType") || null;
    const description = String(
      formData.get("description") || ""
    ).trim();

    const shipmentId = String(
      formData.get("shipmentId") || ""
    ).trim() || null;

    const informationRequestId = String(
      formData.get("informationRequestId") || ""
    ).trim() || null;

    if (
      !file ||
      typeof file.arrayBuffer !== "function" ||
      typeof file.name !== "string"
    ) {
      return NextResponse.json(
        { error: "Please provide a valid file." },
        { status: 400 }
      );
    }

    if (file.size <= 0) {
      return NextResponse.json(
        { error: "The uploaded file is empty." },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "The maximum allowed file size is 20 MB." },
        { status: 400 }
      );
    }

    const extension = file.name
      .split(".")
      .pop()
      .toLowerCase();

    if (!ALLOWED_EXTENSIONS.has(extension)) {
      return NextResponse.json(
        { error: "This file extension is not allowed." },
        { status: 400 }
      );
    }

    const allowedMimeTypes = MIME_TYPES_BY_EXTENSION[extension];
    const mimeType = file.type || "application/octet-stream";

    if (
      mimeType !== "application/octet-stream" &&
      !allowedMimeTypes.includes(mimeType)
    ) {
      return NextResponse.json(
        { error: "The file type does not match its extension." },
        { status: 400 }
      );
    }

    if (!ALLOWED_CATEGORIES.includes(category)) {
      return NextResponse.json(
        { error: "A valid attachment category is required." },
        { status: 400 }
      );
    }

    if (
      evidenceType &&
      !ALLOWED_EVIDENCE_TYPES.includes(evidenceType)
    ) {
      return NextResponse.json(
        { error: "Invalid evidence type." },
        { status: 400 }
      );
    }

    if (
      category === "CUSTOMER_REQUEST_EVIDENCE" &&
      !evidenceType
    ) {
      return NextResponse.json(
        { error: "Evidence type is required for customer request evidence." },
        { status: 400 }
      );
    }

    if (evidenceType === "OTHER" && !description) {
      return NextResponse.json(
        { error: "Please describe the other evidence type." },
        { status: 400 }
      );
    }

    if (shipmentId && informationRequestId) {
      return NextResponse.json(
        {
          error:
            "An attachment cannot be linked to both a shipment and an information request.",
        },
        { status: 400 }
      );
    }

    if (shipmentId) {
      const shipment = await prisma.rFQShipment.findFirst({
        where: {
          id: shipmentId,
          rfqId,
        },
        select: { id: true },
      });

      if (!shipment) {
        return NextResponse.json(
          { error: "The selected shipment does not belong to this RFQ." },
          { status: 400 }
        );
      }
    }

    if (informationRequestId) {
      const informationRequest =
        await prisma.rFQInformationRequest.findFirst({
          where: {
            id: informationRequestId,
            rfqId,
          },
          select: { id: true },
        });

      if (!informationRequest) {
        return NextResponse.json(
          {
            error:
              "The selected information request does not belong to this RFQ.",
          },
          { status: 400 }
        );
      }
    }

    const uploadedFile = await uploadRFQDocument({
      rfqId,
      file,
    });

    uploadedStoragePath = uploadedFile.storagePath;

    const attachment = await prisma.rFQAttachment.create({
      data: {
        rfqId,
        shipmentId,
        informationRequestId,
        category,
        evidenceType,
        description: description || null,
        originalFilename: uploadedFile.originalFilename,
        storagePath: uploadedFile.storagePath,
        mimeType: uploadedFile.mimeType,
        sizeBytes: BigInt(uploadedFile.sizeBytes),
        uploadedById: session.user.id,
      },
      select: {
        id: true,
        rfqId: true,
        shipmentId: true,
        informationRequestId: true,
        category: true,
        evidenceType: true,
        description: true,
        originalFilename: true,
        mimeType: true,
        sizeBytes: true,
        uploadedById: true,
        createdAt: true,
      },
    });

    return NextResponse.json(
      {
        message: "RFQ document uploaded successfully.",
        attachment: {
          ...attachment,
          sizeBytes: attachment.sizeBytes.toString(),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (uploadedStoragePath) {
      try {
        const { deleteRFQDocument } = await import(
          "@/lib/rfqStorage"
        );

        await deleteRFQDocument(uploadedStoragePath);
      } catch (cleanupError) {
        console.error(
          "RFQ document cleanup failed:",
          cleanupError
        );
      }
    }

    console.error("RFQ document upload error:", error);

    return NextResponse.json(
      { error: "Unable to upload the RFQ document." },
      { status: 500 }
    );
  }
}
