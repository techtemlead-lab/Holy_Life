import { NextRequest, NextResponse } from "next/server";
import { appUrl } from "@/lib/http/redirect";

export function appointmentRedirect(
  request: NextRequest,
  path: string,
  key: "success" | "error",
  message: string,
  values?: Record<string, string | null | undefined>,
): NextResponse {
  void request;
  const url = appUrl(path);
  url.searchParams.set(key, message);
  for (const [name, value] of Object.entries(values ?? {})) {
    if (value) url.searchParams.set(name, value);
  }
  return NextResponse.redirect(url, 303);
}
