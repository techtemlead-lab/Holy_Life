import { NextRequest, NextResponse } from "next/server";
import { authConfig } from "@/lib/auth/config";
import {
  ADMIN_SURFACE_HEADER,
  adminAppOrigin,
  doctorAppOrigin,
  requestSubdomainSurface,
  userAppOrigin,
} from "@/lib/auth/hosts";

function withSearch(pathname: string, request: NextRequest): URL {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  return url;
}

function redirectOnOrigin(pathname: string, origin: string, request: NextRequest): NextResponse {
  const search = request.nextUrl.search;
  return NextResponse.redirect(new URL(`${pathname}${search}`, origin));
}

export const REQUEST_PATHNAME_HEADER = "x-pathname";

export function proxy(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(REQUEST_PATHNAME_HEADER, pathname);

  const surface = requestSubdomainSurface(request);
  if (surface === "main") {
    return NextResponse.next({
      request: { headers: requestHeaders },
    });
  }

  requestHeaders.set(ADMIN_SURFACE_HEADER, surface);

  if (surface === "admin") {
    const origin = adminAppOrigin();

    if (pathname === "/") {
      const hasSession = request.cookies.has(authConfig.cookieName);
      return redirectOnOrigin(hasSession ? "/admin" : "/login", origin, request);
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
      return redirectOnOrigin("/login", origin, request);
    }

    if (pathname === "/admin-forgot-password") {
      return redirectOnOrigin("/forgot-password", origin, request);
    }

    if (pathname === "/admin-reset-password") {
      return redirectOnOrigin("/reset-password", origin, request);
    }

    return NextResponse.next({
      request: { headers: requestHeaders },
    });
  }

  if (surface === "doctor") {
    const origin = doctorAppOrigin();

    if (pathname === "/") {
      const hasSession = request.cookies.has(authConfig.cookieName);
      return redirectOnOrigin(hasSession ? "/admin" : "/login", origin, request);
    }

    if (pathname === "/login") {
      return NextResponse.rewrite(withSearch("/doctor-login", request), {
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

    if (pathname === "/doctor-login" || pathname === "/admin-login") {
      return redirectOnOrigin("/login", origin, request);
    }

    if (pathname === "/admin-forgot-password") {
      return redirectOnOrigin("/forgot-password", origin, request);
    }

    if (pathname === "/admin-reset-password") {
      return redirectOnOrigin("/reset-password", origin, request);
    }

    return NextResponse.next({
      request: { headers: requestHeaders },
    });
  }

  // surface === "user"
  const origin = userAppOrigin();
  if (pathname === "/") {
    const hasSession = request.cookies.has(authConfig.cookieName);
    return redirectOnOrigin(hasSession ? "/dashboard" : "/login", origin, request);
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
