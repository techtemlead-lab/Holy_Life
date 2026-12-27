import { NextRequest, NextResponse } from "next/server";
import { authConfig } from "@/lib/auth/config";
import { ADMIN_SURFACE_HEADER, isAdminSubdomainRequest } from "@/lib/auth/hosts";

function withSearch(pathname: string, request: NextRequest): URL {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  return url;
}

export function proxy(request: NextRequest): NextResponse {
  if (!isAdminSubdomainRequest(request)) {
    return NextResponse.next();
  }

  const { pathname } = request.nextUrl;
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(ADMIN_SURFACE_HEADER, "admin");

  if (pathname === "/") {
    const hasSession = request.cookies.has(authConfig.cookieName);
    return NextResponse.redirect(withSearch(hasSession ? "/admin" : "/login", request));
  }

  if (pathname === "/login") {
    return NextResponse.rewrite(withSearch("/admin-login", request), {
      request: { headers: requestHeaders },
    });
  }

  if (pathname === "/forgot-password") {
    return NextResponse.rewrite(withSearch("/admin-forgot-password", request), {
      request: { headers: requestHeaders },
    });
  }

  if (pathname === "/reset-password") {
    return NextResponse.rewrite(withSearch("/admin-reset-password", request), {
      request: { headers: requestHeaders },
    });
  }

  if (pathname === "/admin-login") {
    return NextResponse.redirect(withSearch("/login", request));
  }

  if (pathname === "/admin-forgot-password") {
    return NextResponse.redirect(withSearch("/forgot-password", request));
  }

  if (pathname === "/admin-reset-password") {
    return NextResponse.redirect(withSearch("/reset-password", request));
  }

  return NextResponse.next({
    request: { headers: requestHeaders },
  });
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico|.*\\.(?:png|jpg|jpeg|webp|gif|svg|ico|ttf|woff|woff2|css|js|map)$).*)",
  ],
};
