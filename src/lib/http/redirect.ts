import { NextResponse } from "next/server";
import { appOrigin } from "@/lib/auth/config";

export function appUrl(path: string, baseOrigin?: string): URL {
  if (!path.startsWith("/") || path.startsWith("//")) {
    throw new Error("Application redirect path must be an absolute local path.");
  }
  return new URL(path, baseOrigin ?? appOrigin());
}

function relativeLocation(url: URL): string {
  return `${url.pathname}${url.search}${url.hash}`;
}

export function appRedirect(path: string, status = 303): NextResponse {
  const url = appUrl(path);
  return new NextResponse(null, {
    status,
    headers: { Location: relativeLocation(url) },
  });
}

export function appRedirectWithMessage(
  path: string,
  key: "success" | "error",
  message: string,
  values?: Record<string, string | null | undefined>,
): NextResponse {
  const url = appUrl(path);
  url.searchParams.set(key, message);
  for (const [name, value] of Object.entries(values ?? {})) {
    if (value != null && value !== "") url.searchParams.set(name, value);
  }
  return new NextResponse(null, {
    status: 303,
    headers: { Location: relativeLocation(url) },
  });
}
