
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/apiAuth";

export async function POST(request) {
  try {
   const { user: authenticatedUser, response } =
  await requireApiUser({ allowPasswordChange: true });

if (response) return response;

    const body = await request.json();

    const currentPassword =
      typeof body.currentPassword === "string"
        ? body.currentPassword
        : "";

    const newPassword =
      typeof body.newPassword === "string"
        ? body.newPassword
        : "";

    const confirmPassword =
      typeof body.confirmPassword === "string"
        ? body.confirmPassword
        : "";

    if (!currentPassword || !newPassword || !confirmPassword) {
      return NextResponse.json(
        { message: "All password fields are required." },
        { status: 400 }
      );
    }

    if (newPassword.length < 12) {
      return NextResponse.json(
        { message: "New password must be at least 12 characters long." },
        { status: 400 }
      );
    }

    if (newPassword.length > 128) {
      return NextResponse.json(
        { message: "New password cannot exceed 128 characters." },
        { status: 400 }
      );
    }

    if (newPassword !== confirmPassword) {
      return NextResponse.json(
        { message: "New password and confirmation do not match." },
        { status: 400 }
      );
    }

    if (currentPassword === newPassword) {
      return NextResponse.json(
        { message: "New password must be different from the current password." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
where: { id: authenticatedUser.id },
        select: {
        id: true,
        password: true,
        isActive: true,
        sessionVersion: true,
      },
    });

    if (!user || !user.isActive) {
      return NextResponse.json(
        { message: "Your account is inactive or unavailable." },
        { status: 403 }
      );
    }

    const currentPasswordValid = await bcrypt.compare(
      currentPassword,
      user.password
    );

    if (!currentPasswordValid) {
      return NextResponse.json(
        { message: "Current password is incorrect." },
        { status: 400 }
      );
    }

    const hashedPassword = await bcrypt.hash(newPassword, 12);

    const updateResult = await prisma.user.updateMany({
      where: {
        id: user.id,
        isActive: true,
        sessionVersion: user.sessionVersion,
      },
      data: {
        password: hashedPassword,
        mustChangePassword: false,
        passwordChangedAt: new Date(),
        sessionVersion: {
          increment: 1,
        },
      },
    });

    if (updateResult.count !== 1) {
      return NextResponse.json(
        {
          message:
            "Your account changed during this request. Please sign in again.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json({
      message: "Password changed successfully. Please sign in again.",
      requiresLogin: true,
    });
  } catch (error) {
    console.error("POST change-password error:", error);

    return NextResponse.json(
      { message: "Unable to change password. Please try again." },
      { status: 500 }
    );
  }
}
