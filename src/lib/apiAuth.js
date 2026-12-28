
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export async function requireApiUser({
  allowPasswordChange = false,
} = {}) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return {
      user: null,
      response: NextResponse.json(
        { message: "Unauthorized. Please sign in again." },
        { status: 401 }
      ),
    };
  }

  if (
    session.user.mustChangePassword === true &&
    !allowPasswordChange
  ) {
    return {
      user: null,
      response: NextResponse.json(
        {
          message:
            "You must change your password before accessing this resource.",
          code: "PASSWORD_CHANGE_REQUIRED",
        },
        { status: 403 }
      ),
    };
  }

  return {
    user: session.user,
    response: null,
  };
}
