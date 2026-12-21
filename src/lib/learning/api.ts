import { NextRequest, NextResponse } from "next/server";
import { appUrl } from "@/lib/http/redirect";

const SAFE_LEARNING_RETURN_PATH =
  /^\/admin\/learning\/(?:courses(?:\/[A-Za-z0-9_-]+|\/(?:lessons|content))?|assessments(?:\/[A-Za-z0-9_-]+)?)(?:\?[A-Za-z0-9_=&%-]*)?$/;

export function learningReturnPath(form: FormData, fallback: string): string {
  const candidate = String(form.get("returnTo") ?? "").trim();
  if (!candidate || candidate.includes("\\") || candidate.includes("://") || candidate.startsWith("//")) return fallback;
  return SAFE_LEARNING_RETURN_PATH.test(candidate) ? candidate : fallback;
}

export function learningRedirect(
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
