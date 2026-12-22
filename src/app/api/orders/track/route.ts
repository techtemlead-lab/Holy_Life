import { NextRequest, NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth/session";
import { lookupOrderTracking } from "@/lib/commerce/queries";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const code = request.nextUrl.searchParams.get("code") ?? "";
  const phone = request.nextUrl.searchParams.get("phone") ?? "";
  const session = await getCurrentSession();

  const result = await lookupOrderTracking({
    code,
    phone: phone || null,
    authenticatedUserId: session?.user.id ?? null,
  });

  if (!result.ok) {
    const status = result.reason === "not_found" ? 404 : 400;
    const error =
      result.reason === "invalid_code"
        ? "Please enter a valid order code (e.g. HL-20261217-XXXXXX)."
        : result.reason === "phone_required"
          ? "Please enter the phone number or email used when placing this order."
          : "No order matched that order code and phone/email credential.";
    return NextResponse.json(
      { ok: false, reason: result.reason, error },
      { status, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(result, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}
