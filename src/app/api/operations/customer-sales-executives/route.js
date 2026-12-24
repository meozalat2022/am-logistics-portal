
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const allowedRoles = ["SUPER_ADMIN", "OPERATIONS_SPECIALIST"];

export async function POST(request) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json(
        { message: "Unauthorized" },
        { status: 401 }
      );
    }

    if (!allowedRoles.includes(session.user.role)) {
      return NextResponse.json(
        {
          message:
            "You are not authorized to view customer Sales Executive assignments",
        },
        { status: 403 }
      );
    }

    let body;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { message: "Invalid request body" },
        { status: 400 }
      );
    }

    const customerId =
      typeof body?.customerId === "string"
        ? body.customerId.trim()
        : "";

    if (!customerId) {
      return NextResponse.json(
        { message: "Customer ID is required" },
        { status: 400 }
      );
    }

    const customer = await prisma.company.findFirst({
      where: {
        id: customerId,
        isActive: true,
        companyTypes: { has: "CUSTOMER" },
      },
      select: {
        id: true,
      },
    });

    if (!customer) {
      return NextResponse.json(
        { message: "Active customer not found" },
        { status: 404 }
      );
    }

    const assignments = await prisma.customerSalesAssignment.findMany({
      where: {
        companyId: customerId,
        unassignedAt: null,
        salesExecutive: {
          isActive: true,
          role: "SALES_EXECUTIVE",
        },
      },
      select: {
        salesExecutive: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
      orderBy: {
        salesExecutive: {
          name: "asc",
        },
      },
    });

    const salesExecutives = assignments.map(
      (assignment) => assignment.salesExecutive
    );

    return NextResponse.json({
      salesExecutives,
    });
  } catch (error) {
    console.error(
      "POST customer Sales Executives error:",
      error
    );

    return NextResponse.json(
      { message: "Unable to retrieve customer Sales Executives" },
      { status: 500 }
    );
  }
}
