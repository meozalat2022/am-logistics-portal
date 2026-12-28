
import { NextResponse, connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/apiAuth";

const allowedRoles = [
  "SUPER_ADMIN",
  "OPERATIONS_SPECIALIST",
];

const directoryTypes = {
  agents: "AGENT",
  "shipping-lines": "SHIPPING_LINE",
  "inland-contractors": "INLAND_CONTRACTOR",
  "customs-clearance-agents": "CUSTOMS_CLEARANCE_AGENT",
  carriers: "CARRIER",
};

export async function GET(request, { params }) {
  await connection();

  try {
    const { user, response } = await requireApiUser();

    if (response) return response;

    if (!allowedRoles.includes(user.role)) {
      return NextResponse.json(
        { message: "You do not have permission to search companies" },
        { status: 403 }
      );
    }

    const { type } = await params;
    const companyType = directoryTypes[type];

    if (!companyType) {
      return NextResponse.json(
        { message: "Invalid company directory" },
        { status: 400 }
      );
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim() || "";

    if (search.length < 2) {
      return NextResponse.json({ companies: [] });
    }

    const companies = await prisma.company.findMany({
      where: {
        isActive: true,
        companyTypes: {
          isEmpty: false,
        },
        NOT: {
          companyTypes: {
            has: companyType,
          },
        },
        OR: [
          {
            companyName: {
              contains: search,
              mode: "insensitive",
            },
          },
          {
            companyCode: {
              contains: search,
              mode: "insensitive",
            },
          },
        ],
      },
      select: {
        id: true,
        companyCode: true,
        companyName: true,
        country: true,
        companyTypes: true,
      },
      orderBy: {
        companyName: "asc",
      },
      take: 20,
    });

    return NextResponse.json({ companies });
  } catch (error) {
    console.error("GET available companies error:", error);

    return NextResponse.json(
      { message: "Unable to search companies" },
      { status: 500 }
    );
  }
}
