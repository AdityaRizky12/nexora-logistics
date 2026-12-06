import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig, getDashboardPathByRole } from "@/lib/auth.config";

const { auth } = NextAuth(authConfig);

export default auth((req) => {
  const { pathname, search } = req.nextUrl;
  const user = req.auth?.user;

  if (!user) {
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("callbackUrl", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  const role = user.role;

  if (pathname.startsWith("/super-admin") && role !== "SUPER_ADMIN") {
    return NextResponse.redirect(new URL(getDashboardPathByRole(role), req.url));
  }

  if (
    pathname.startsWith("/admin") &&
    role !== "ADMIN" &&
    role !== "SUPER_ADMIN"
  ) {
    return NextResponse.redirect(new URL(getDashboardPathByRole(role), req.url));
  }

  if (pathname.startsWith("/customer") && role !== "CUSTOMER") {
    return NextResponse.redirect(new URL(getDashboardPathByRole(role), req.url));
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/super-admin/:path*", "/admin/:path*", "/customer/:path*"],
};
