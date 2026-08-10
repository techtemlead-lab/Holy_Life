import { NextRequest, NextResponse } from "next/server";
import { appUrl } from "@/lib/http/redirect";

export function messagingRedirect(
  request: NextRequest,
  path: string,
  key: "success" | "error",
  message: string,
): NextResponse {
  void request;
  const url = appUrl(path);
  url.searchParams.set(key, message);
  return NextResponse.redirect(url, 303);
}
