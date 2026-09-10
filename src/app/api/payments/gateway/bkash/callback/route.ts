import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { appUrl } from "@/lib/http/redirect";
import { executeAndApplyBkash, markBkashGatewayAttemptTerminal } from "@/lib/payments/gateway/service";

function callbackValue(request: NextRequest, name: string, maxLength: number): string {
  const value = request.nextUrl.searchParams.get(name)?.trim() ?? "";
  return value.length <= maxLength ? value : "";
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const paymentId = callbackValue(request, "paymentID", 200);
  const status = callbackValue(request, "status", 30).toLowerCase();
  let code = "";
  let returnState = status || "unknown";

  try {
    if (!paymentId) throw new Error("bKash callback is missing paymentID.");
    const attempt = await db.paymentGatewayAttempt.findFirst({
      where: { provider: "BKASH", providerPaymentId: paymentId },
      select: { code: true, status: true },
    });
    if (!attempt) throw new Error("bKash callback references an unknown payment.");
    code = attempt.code;

    if (status === "success") {
      if (attempt.status !== "SUCCEEDED") await executeAndApplyBkash(paymentId);
      returnState = "success";
    } else if (status === "failure" || status === "failed") {
      await markBkashGatewayAttemptTerminal({
        providerPaymentId: paymentId,
        status: "FAILED",
        reason: "bKash checkout returned failure before payment execution.",
      });
      returnState = "failed";
    } else if (status === "cancel" || status === "cancelled" || status === "canceled") {
      await markBkashGatewayAttemptTerminal({
        providerPaymentId: paymentId,
        status: "CANCELLED",
        reason: "Customer cancelled the bKash payment.",
      });
      returnState = "cancelled";
    } else {
      returnState = "unknown";
    }
  } catch (error) {
    console.error("bKash callback processing failed", error);
    returnState = "pending";
  }

  const url = appUrl("/payment/gateway/result");
  if (code) url.searchParams.set("attempt", code);
  url.searchParams.set("return", returnState);
  return NextResponse.redirect(url, 303);
}
