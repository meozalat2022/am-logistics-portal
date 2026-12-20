
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";

import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const OPERATIONS_ROLES = [
  "SUPER_ADMIN",
  "OPERATIONS_SPECIALIST",
];

export async function POST(request, { params }) {
  request.headers.get("cookie");

  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized." },
        { status: 401 }
      );
    }

    if (!OPERATIONS_ROLES.includes(session.user.role)) {
      return NextResponse.json(
        {
          error:
            "Only Operations Specialists and Super Admins can resolve information requests.",
        },
        { status: 403 }
      );
    }

    const { rfqId, requestId } = await params;

    if (!rfqId || !requestId) {
      return NextResponse.json(
        {
          error: "RFQ ID and information request ID are required.",
        },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const informationRequest =
        await tx.rFQInformationRequest.findFirst({
          where: {
            id: requestId,
            rfqId,
          },
          select: {
            id: true,
            rfqId: true,
            status: true,
            responseText: true,
            respondedAt: true,
          },
        });

      if (!informationRequest) {
        throw new Error("INFORMATION_REQUEST_NOT_FOUND");
      }

      if (informationRequest.status !== "RESPONDED") {
        throw new Error("INFORMATION_REQUEST_NOT_RESPONDED");
      }

      const resolvedRequest =
        await tx.rFQInformationRequest.update({
          where: {
            id: informationRequest.id,
          },
          data: {
            status: "RESOLVED",
            resolvedAt: new Date(),
          },
          include: {
            requestedBy: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
            respondedBy: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
            attachments: {
              orderBy: {
                createdAt: "desc",
              },
              select: {
                id: true,
                category: true,
                evidenceType: true,
                description: true,
                originalFilename: true,
                mimeType: true,
                sizeBytes: true,
                uploadedBy: {
                  select: {
                    id: true,
                    name: true,
                  },
                },
                createdAt: true,
              },
            },
          },
        });

      return resolvedRequest;
    });

    return NextResponse.json({
      message: "Information request resolved successfully.",
      informationRequest: {
        ...result,
        attachments: result.attachments.map((attachment) => ({
          ...attachment,
          sizeBytes: attachment.sizeBytes.toString(),
        })),
      },
    });
  } catch (error) {
    if (error.message === "INFORMATION_REQUEST_NOT_FOUND") {
      return NextResponse.json(
        { error: "Information request not found." },
        { status: 404 }
      );
    }

    if (error.message === "INFORMATION_REQUEST_NOT_RESPONDED") {
      return NextResponse.json(
        {
          error:
            "Only information requests with a submitted response can be resolved.",
        },
        { status: 409 }
      );
    }

    console.error("POST RFQ information request resolution error:", error);

    return NextResponse.json(
      { error: "Failed to resolve the information request." },
      { status: 500 }
    );
  }
}
