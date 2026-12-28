import { NextRequest, NextResponse } from "next/server";
import { appRedirectWithMessage } from "@/lib/http/redirect";

export function appointmentRedirect(
  request: NextRequest,
  path: string,
  key: "success" | "error",
  message: string,
  values?: Record<string, string | null | undefined>,
): NextResponse {
  void request;
  return appRedirectWithMessage(path, key, message, values);
}
