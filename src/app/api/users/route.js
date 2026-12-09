
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const authorizedRoles = [
  "SUPER_ADMIN",
  "OPERATIONS_SPECIALIST",
];

export async function GET(request) {
  request.headers.get("cookie");
  try {
    // Access request-specific data to prevent build-time prerendering.

    const session = await getServerSession(authOptions);

    if (!session) {
      return NextResponse.json(
        { error: "Unauthorized." },
        { status: 401 }
      );
    }

    if (!authorizedRoles.includes(session.user.role)) {
      return NextResponse.json(
        { error: "You are not authorized to access this resource." },
        { status: 403 }
      );
    }

    const users = await prisma.user.findMany({
      where: {
        isActive: true,
        role: {
          in: authorizedRoles,
        },
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
      },
      orderBy: {
        name: "asc",
      },
    });

    return NextResponse.json({ users });
  } catch (error) {
    console.error("GET /api/users error:", error);

    return NextResponse.json(
      { error: "Failed to retrieve users." },
      { status: 500 }
    );
  }
}
