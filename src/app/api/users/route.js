
import { NextResponse, connection } from "next/server";
import { requireApiUser } from "@/lib/apiAuth";
import { prisma } from "@/lib/prisma";

const authorizedRoles = [
    "SUPER_ADMIN",
    "OPERATIONS_SPECIALIST",
];

export async function GET() {
    await connection();

    try {
        const { user, response } = await requireApiUser();

        if (response) return response;

        if (!authorizedRoles.includes(user.role)) {
            return NextResponse.json(
                {
                    error:
                        "You are not authorized to access this resource.",
                },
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
