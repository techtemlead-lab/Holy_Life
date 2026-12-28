import { NextRequest, NextResponse } from "next/server";
import { appRedirectWithMessage } from "@/lib/http/redirect";

export function messagingRedirect(
  request: NextRequest,
  path: string,
  key: "success" | "error",
  message: string,
): NextResponse {
  void request;
  return appRedirectWithMessage(path, key, message);
}
