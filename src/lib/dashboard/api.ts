import { NextRequest, NextResponse } from "next/server";
import { appRedirectWithMessage } from "@/lib/http/redirect";

export function dashboardRedirect(
  request: NextRequest,
  path: string,
  kind: "success" | "error",
  message: string,
): NextResponse {
  void request;
  return appRedirectWithMessage(path, kind, message);
}
