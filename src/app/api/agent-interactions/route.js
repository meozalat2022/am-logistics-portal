
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const allowedRoles = [
  "SUPER_ADMIN",
  "OPERATIONS_SPECIALIST",
];

export async function GET(request) {
  request.headers.get("cookie");

  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json(
        { error: "Unauthorized." },
        { status: 401 }
      );
    }

    if (!allowedRoles.includes(session.user.role)) {
      return NextResponse.json(
        { error: "You do not have permission to view Agent interactions." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);

    const status = searchParams.get("status") || "PENDING";
    const operationId = searchParams.get("operationId");
    const agentCompanyId = searchParams.get("agentCompanyId");

    const validStatuses = [
      "PENDING",
      "DISMISSED",
      "EVALUATED",
    ];

    if (!validStatuses.includes(status)) {
      return NextResponse.json(
        { error: "Invalid interaction prompt status." },
        { status: 400 }
      );
    }

    const where = {
      promptStatus: status,
    };

    if (operationId) {
      where.operationId = operationId;
    }

    if (agentCompanyId) {
      where.agentCompanyId = agentCompanyId;
    }

    const interactions = await prisma.agentInteraction.findMany({
      where,
      include: {
        agent: {
          select: {
            id: true,
            companyCode: true,
            companyName: true,
            isActive: true,
          },
        },
        operation: {
          select: {
            id: true,
            reference: true,
            title: true,
            status: true,
          },
        },
        service: {
          select: {
            id: true,
            serviceType: true,
            origin: true,
            destination: true,
          },
        },
        createdBy: {
          select: {
            id: true,
            name: true,
          },
        },
        evaluation: {
          select: {
            id: true,
            responseSpeed: true,
            cooperation: true,
            quotationTimeliness: true,
            quotationQuality: true,
            reliability: true,
            comments: true,
          },
        },
      },
      orderBy: {
        interactionDate: "desc",
      },
    });

    return NextResponse.json({
      interactions,
      total: interactions.length,
    });
  } catch (error) {
    console.error("GET Agent interactions error:", error);

    return NextResponse.json(
      { error: "Failed to load Agent interactions." },
      { status: 500 }
    );
  }
}
