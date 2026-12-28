import { NextRequest, NextResponse } from "next/server";
import { ClinicalError } from "@/lib/clinical/service";
import { ClinicalValidationError } from "@/lib/clinical/validation";
import { appRedirectWithMessage } from "@/lib/http/redirect";

export function clinicalRedirect(
  request: NextRequest,
  path: string,
  key: "success" | "error",
  message: string,
): NextResponse {
  void request;
  return appRedirectWithMessage(path, key, message);
}

export function clinicalErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ClinicalError || error instanceof ClinicalValidationError) return error.message;
  return fallback;
}
