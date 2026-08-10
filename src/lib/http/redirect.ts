import { NextResponse } from "next/server";
import { appOrigin } from "@/lib/auth/config";

export function appUrl(path: string): URL {
  if (!path.startsWith("/") || path.startsWith("//")) {
    throw new Error("Application redirect path must be an absolute local path.");
  }
  return new URL(path, appOrigin());
}

export function appRedirect(path: string, status = 303): NextResponse {
  return NextResponse.redirect(appUrl(path), status);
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
  return NextResponse.redirect(url, 303);
}
