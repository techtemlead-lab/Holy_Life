import { NextRequest, NextResponse } from "next/server";
import { verifyPublicCertificateByCode } from "@/lib/learning/certificate";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
} as const;

export async function GET(request: NextRequest): Promise<NextResponse> {
  const code = request.nextUrl.searchParams.get("code") ?? "";
  const result = await verifyPublicCertificateByCode(code);

  if (result.state === "invalid") {
    return NextResponse.json(
      { valid: false, state: "invalid", error: result.error },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  if (result.state === "not_found") {
    return NextResponse.json(
      {
        valid: false,
        state: "not_found",
        code: result.queriedCode,
        error: result.error,
      },
      { status: 404, headers: NO_STORE_HEADERS },
    );
  }

  return NextResponse.json(
    {
      valid: result.certificate.status === "ISSUED",
      state: "found",
      certificate: result.certificate,
    },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}
