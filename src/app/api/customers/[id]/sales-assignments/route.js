
import { NextResponse, connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/apiAuth";

const managementRoles = ["SUPER_ADMIN", "OPERATIONS_MANAGER"];

async function authorize() {
  const { user, response } = await requireApiUser();

  if (response) {
    return {
      authorized: false,
      response,
    };
  }

  if (!managementRoles.includes(user.role)) {
    return {
      authorized: false,
      response: NextResponse.json(
        { message: "You are not authorized to manage customer assignments" },
        { status: 403 }
      ),
    };
  }

  return { authorized: true, user };
}

async function findCustomer(id) {
  return prisma.company.findFirst({
    where: {
      id,
      companyTypes: { has: "CUSTOMER" },
    },
    select: {
      id: true,
      companyName: true,
    },
  });
}

// GET: Retrieve assignment history and eligible Sales Executives.
export async function GET(request, { params }) {
  await connection();

  try {
    const auth = await authorize();

    if (!auth.authorized) {
      return auth.response;
    }

    const { id } = await params;

    const customer = await findCustomer(id);

    if (!customer) {
      return NextResponse.json(
        { message: "Customer not found" },
        { status: 404 }
      );
    }

    const [assignments, salesExecutives] = await Promise.all([
      prisma.customerSalesAssignment.findMany({
        where: { companyId: id },
        include: {
          salesExecutive: {
            select: {
              id: true,
              name: true,
              email: true,
              isActive: true,
            },
          },
          assignedBy: {
            select: {
              id: true,
              name: true,
            },
          },
          unassignedBy: {
            select: {
              id: true,
              name: true,
            },
          },
        },
        orderBy: { assignedAt: "desc" },
      }),

      prisma.user.findMany({
        where: {
          isActive: true,
          role: "SALES_EXECUTIVE",
        },
        select: {
          id: true,
          name: true,
          email: true,
        },
        orderBy: { name: "asc" },
      }),
    ]);

    return NextResponse.json({
      assignments,
      salesExecutives,
    });
  } catch (error) {
    console.error("GET customer sales assignments error:", error);

    return NextResponse.json(
      { message: "Unable to retrieve customer assignments" },
      { status: 500 }
    );
  }
}

// POST: Assign a Sales Executive to a customer.
export async function POST(request, { params }) {
  await connection();

  try {
    const auth = await authorize();

    if (!auth.authorized) {
      return auth.response;
    }

    const { id } = await params;
    const body = await request.json();

    const salesExecutiveId =
      typeof body.salesExecutiveId === "string"
        ? body.salesExecutiveId.trim()
        : "";

    if (!salesExecutiveId) {
      return NextResponse.json(
        { message: "Sales Executive is required" },
        { status: 400 }
      );
    }

    const customer = await findCustomer(id);

    if (!customer) {
      return NextResponse.json(
        { message: "Customer not found" },
        { status: 404 }
      );
    }

    const salesExecutive = await prisma.user.findFirst({
      where: {
        id: salesExecutiveId,
        isActive: true,
        role: "SALES_EXECUTIVE",
      },
      select: {
        id: true,
        name: true,
        email: true,
      },
    });

    if (!salesExecutive) {
      return NextResponse.json(
        {
          message:
            "The selected Sales Executive is not active or does not exist",
        },
        { status: 400 }
      );
    }

    const existingAssignment =
      await prisma.customerSalesAssignment.findFirst({
        where: {
          companyId: id,
          salesExecutiveId,
          unassignedAt: null,
        },
        select: { id: true },
      });

    if (existingAssignment) {
      return NextResponse.json(
        {
          message:
            "This Sales Executive is already assigned to the customer",
        },
        { status: 409 }
      );
    }

    const assignment = await prisma.customerSalesAssignment.create({
      data: {
        companyId: id,
        salesExecutiveId,
        assignedById: auth.user.id,
      },
      include: {
        salesExecutive: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        assignedBy: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    return NextResponse.json(
      {
        message: "Sales Executive assigned successfully",
        assignment,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error.code === "P2002") {
      return NextResponse.json(
        {
          message:
            "This Sales Executive is already actively assigned to the customer",
        },
        { status: 409 }
      );
    }

    console.error("POST customer sales assignment error:", error);

    return NextResponse.json(
      { message: "Unable to assign Sales Executive" },
      { status: 500 }
    );
  }
}

// DELETE: Unassign a Sales Executive while preserving assignment history.
export async function DELETE(request, { params }) {
  await connection();

  try {
    const auth = await authorize();

    if (!auth.authorized) {
      return auth.response;
    }

    const { id } = await params;
    const body = await request.json();

    const salesExecutiveId =
      typeof body.salesExecutiveId === "string"
        ? body.salesExecutiveId.trim()
        : "";

    if (!salesExecutiveId) {
      return NextResponse.json(
        { message: "Sales Executive is required" },
        { status: 400 }
      );
    }

    const customer = await findCustomer(id);

    if (!customer) {
      return NextResponse.json(
        { message: "Customer not found" },
        { status: 404 }
      );
    }

    const result = await prisma.customerSalesAssignment.updateMany({
      where: {
        companyId: id,
        salesExecutiveId,
        unassignedAt: null,
      },
      data: {
        unassignedAt: new Date(),
        unassignedById: auth.user.id,
      },
    });

    if (result.count === 0) {
      return NextResponse.json(
        {
          message:
            "No active assignment was found for this Sales Executive",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      message: "Sales Executive unassigned successfully",
    });
  } catch (error) {
    console.error("DELETE customer sales assignment error:", error);

    return NextResponse.json(
      { message: "Unable to unassign Sales Executive" },
      { status: 500 }
    );
  }
}
