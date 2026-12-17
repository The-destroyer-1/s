import { NextRequest, NextResponse } from "next/server";
import { authCookieName, verifySessionToken } from "@/lib/auth";

const publicPaths = new Set(["/login", "/api/auth/login", "/api/auth/logout"]);

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const sessionValid = await verifySessionToken(request.cookies.get(authCookieName)?.value);

  if (pathname === "/api/auth/login" || pathname === "/api/auth/logout") {
    return NextResponse.next();
  }

  if (pathname === "/login") {
    return sessionValid
      ? NextResponse.redirect(new URL("/", request.url))
      : NextResponse.next();
  }

  if (sessionValid) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Log in to continue." }, { status: 401 });
  }

  const loginUrl = new URL("/login", request.url);
  if (!publicPaths.has(pathname)) loginUrl.searchParams.set("next", pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
