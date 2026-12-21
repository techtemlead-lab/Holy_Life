import { NextRequest, NextResponse } from "next/server";
import type { GatewayProviderId } from "@/lib/payments/gateway/catalog";
import { verifyAndSettleExternalWebhook } from "@/lib/payments/gateway/runtime";

const MAX_BODY_BYTES = 65_536;
const EXTERNAL_PROVIDERS = new Set<Exclude<GatewayProviderId, "sslcommerz" | "bkash">>([
  "nagad",
  "aamarpay",
  "shurjopay",
  "eps",
  "uddoktapay",
  "stripe",
]);

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ provider: string }> },
): Promise<NextResponse> {
  const { provider: rawProvider } = await context.params;
  const provider = rawProvider.trim().toLowerCase() as Exclude<
    GatewayProviderId,
    "sslcommerz" | "bkash"
  >;
  if (!EXTERNAL_PROVIDERS.has(provider)) {
    return NextResponse.json({ success: false, message: "Unsupported webhook provider." }, { status: 404 });
  }

  const rawBody = await request.text();
  if (Buffer.byteLength(rawBody, "utf8") > MAX_BODY_BYTES) {
    return NextResponse.json({ success: false, message: "Webhook payload too large." }, { status: 413 });
  }

  const doctorProfileId = request.nextUrl.searchParams.get("doctorId")?.trim() || null;
  const result = await verifyAndSettleExternalWebhook({
    provider,
    rawBody,
    headers: request.headers,
    doctorProfileId,
  });

  return NextResponse.json(
    { success: result.ok, settled: result.settled, message: result.message },
    { status: result.status },
  );
}
