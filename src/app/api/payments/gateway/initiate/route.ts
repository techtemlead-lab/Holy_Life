import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin, readForm } from "@/lib/auth/request";
import { getCurrentSession, hasVerifiedContact } from "@/lib/auth/session";
import { financeRedirect } from "@/lib/finance/api";
import { getGatewaySpec, isSupportedGatewayProvider, type GatewayProviderId } from "@/lib/payments/gateway/catalog";
import {
  initiateExternalGatewayPayment,
  isRuntimeGatewayAvailable,
  resolveDoctorProfileIdForAccount,
} from "@/lib/payments/gateway/runtime";
import { createPaymentGatewayAttempt, PaymentGatewayError } from "@/lib/payments/gateway/service";
import { GatewayValidationError, gatewayAmount, optionalGatewayText, requiredGatewayText } from "@/lib/payments/gateway/validation";

function safeReturnTo(value: FormDataEntryValue | null): string {
  const path = String(value ?? "").trim();
  if (
    path === "/dashboard/healthcare/appointments" ||
    path === "/dashboard/healthcare/appointments/upcoming" ||
    path === "/dashboard/healthcare/appointments/history" ||
    /^\/dashboard\/healthcare\/appointments\/[a-zA-Z0-9_-]+$/.test(path) ||
    /^\/courses\/[a-zA-Z0-9_-]+\/enroll$/.test(path) ||
    path === "/dashboard/payments"
  ) {
    return path;
  }
  return "/dashboard/payments";
}

async function resolveProviderFromForm(
  value: FormDataEntryValue | null,
  doctorProfileId: string | null,
): Promise<GatewayProviderId> {
  const raw = String(value ?? "").trim().toLowerCase();
  if (!isSupportedGatewayProvider(raw)) {
    throw new GatewayValidationError("Online payment provider is invalid.");
  }
  const available = await isRuntimeGatewayAvailable(raw, { doctorProfileId });
  if (!available) {
    const name = getGatewaySpec(raw)?.name ?? raw.toUpperCase();
    throw new PaymentGatewayError(`${name} online payment is currently unavailable.`);
  }
  return raw;
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  let redirectPath = "/dashboard/payments";
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) return financeRedirect(request, "/login", "error", "Sign in before starting an online payment.");
    if (!hasVerifiedContact(session.user)) {
      return financeRedirect(request, "/verify", "error", "Verify your contact before starting an online payment.");
    }

    const form = await readForm(request);
    redirectPath = safeReturnTo(form.get("returnTo"));
    const accountId = requiredGatewayText(form.get("accountId"), "Payment account", 80);
    const doctorProfileId = await resolveDoctorProfileIdForAccount(accountId);
    const provider = await resolveProviderFromForm(form.get("provider"), doctorProfileId);
    const amount = gatewayAmount(form.get("amount"));
    const billing = {
      addressLine1: requiredGatewayText(form.get("addressLine1"), "Billing address", 120),
      city: requiredGatewayText(form.get("city"), "Billing city", 80),
      district: optionalGatewayText(form.get("district"), 80),
      postalCode: optionalGatewayText(form.get("postalCode"), 30),
    };

    if (provider === "sslcommerz" || provider === "bkash") {
      const attempt = await createPaymentGatewayAttempt({
        provider: provider === "bkash" ? "BKASH" : "SSLCOMMERZ",
        accountId,
        userId: session.user.id,
        amount,
        idempotencyKey: requiredGatewayText(form.get("requestKey"), "Payment request key", 180),
        billing,
      });

      if (!attempt.gatewayUrl) throw new PaymentGatewayError("Payment gateway did not return a redirect URL.");
      return NextResponse.redirect(attempt.gatewayUrl, 303);
    }

    const external = await initiateExternalGatewayPayment({
      provider,
      accountId,
      userId: session.user.id,
      amount,
      returnTo: redirectPath,
      billing,
    });
    return NextResponse.redirect(external.gatewayUrl, 303);
  } catch (error) {
    console.error("Online payment initiation failed", error);
    const message =
      error instanceof PaymentGatewayError || error instanceof GatewayValidationError || error instanceof Error
        ? error.message
        : "Online payment could not be started.";
    return financeRedirect(request, redirectPath, "error", message);
  }
}
