import { NextResponse, connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/apiAuth";

export async function GET() {
  await connection();
  try {

    const { user, response } = await requireApiUser();

    if (response) return response;

    if (user.role !== "SUPER_ADMIN") {
      return NextResponse.json(
        { success: false, message: "Forbidden." },
        { status: 403 }
      );
    }

    await prisma.$queryRaw`SELECT NOW() AS database_time`;

    return NextResponse.json({
      success: true,
      message: "Database connection successful.",
    });
  } catch (error) {
    console.error("GET /api/db-test error:", error);

    return NextResponse.json(
      { success: false, message: "Database connection failed." },
      { status: 500 }
    );
  }
}