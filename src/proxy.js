
import { NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";

export async function proxy(request) {
  const { pathname } = request.nextUrl;

  const isLoginPage = pathname === "/login";
  const isChangePasswordPage = pathname === "/change-password";

  const token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET,
  });

  const isAuthenticated =
    Boolean(token?.id) && token?.accountValid === true;

  // Unauthenticated users may only access the login page.
  if (!isAuthenticated) {
    if (isLoginPage) {
      return NextResponse.next();
    }

    const loginUrl = new URL("/login", request.url);
    return NextResponse.redirect(loginUrl);
  }

  // Employees must change their initial password first.
  if (token.mustChangePassword === true) {
    if (isChangePasswordPage) {
      return NextResponse.next();
    }

    const changePasswordUrl = new URL(
      "/change-password",
      request.url
    );

    return NextResponse.redirect(changePasswordUrl);
  }

  // Employees who have already changed their password
  // should not revisit the password-change page.
  if (isChangePasswordPage || isLoginPage) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)",
  ],
};
