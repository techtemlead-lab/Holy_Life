import { NextRequest, NextResponse } from "next/server";
import { appUrl } from "@/lib/http/redirect";

export function dashboardRedirect(
  request: NextRequest,
  path: string,
  kind: "success" | "error",
  message: string,
): NextResponse {
  void request;
  const url = appUrl(path);
  url.searchParams.set(kind, message);
  return NextResponse.redirect(url, 303);
}
