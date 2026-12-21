import { NextRequest, NextResponse } from "next/server";
import { paymentGatewayConfig, requireBkashConfig } from "@/lib/payments/gateway/config";
import { resolveBkashRuntimeConfig } from "@/lib/payments/gateway/runtime";
import { verifyAndApplyBkashFromIpn } from "@/lib/payments/gateway/service";
import { parseBkashIpnPayload, verifyBkashIpnRequest } from "@/lib/payments/gateway/signature";

const MAX_IPN_BODY_BYTES = 32_768;

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const rawBody = await request.text();
    if (Buffer.byteLength(rawBody, "utf8") > MAX_IPN_BODY_BYTES) {
      return NextResponse.json({ success: false, message: "IPN payload exceeds size limit." }, { status: 413 });
    }

    const doctorProfileId = request.nextUrl.searchParams.get("doctorId")?.trim() || null;
    const runtimeConfig = await resolveBkashRuntimeConfig({ doctorProfileId }).catch(() => null);
    const expectedSecret = runtimeConfig?.ipnSecret || paymentGatewayConfig.bkashIpnSecret;

    if (
      !verifyBkashIpnRequest({
        authorization: request.headers.get("authorization"),
        secretHeader: request.headers.get("x-bkash-ipn-secret"),
        signatureHeader: request.headers.get("x-bkash-signature"),
        rawBody,
        expectedSecret,
      })
    ) {
      return NextResponse.json({ success: false, message: "Invalid bKash IPN authentication." }, { status: 401 });
    }

    if (!runtimeConfig) requireBkashConfig();

    const parsed = parseBkashIpnPayload(rawBody);
    if (parsed.kind === "invalid") {
      return NextResponse.json({ success: false, message: "bKash IPN payload is invalid." }, { status: 400 });
    }

    if (parsed.kind === "subscription_confirmation") {
      return NextResponse.json(
        {
          success: true,
          status: "SUBSCRIPTION_CONFIRMATION_ACKNOWLEDGED",
          messageId: parsed.messageId,
        },
        { status: 202 },
      );
    }

    const result = await verifyAndApplyBkashFromIpn({
      paymentId: parsed.paymentId,
      merchantInvoiceNumber: parsed.merchantInvoiceNumber,
      advisoryStatus: parsed.transactionStatus,
    });

    return NextResponse.json({
      success: true,
      matched: result.matched,
      status: result.status,
    });
  } catch (error) {
    console.error("bKash IPN processing failed", error);
    return NextResponse.json({ success: false, message: "bKash IPN could not be processed." }, { status: 503 });
  }
}
