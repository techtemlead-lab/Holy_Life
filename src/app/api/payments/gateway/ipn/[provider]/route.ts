import { NextRequest, NextResponse } from "next/server";
import { appUrl } from "@/lib/http/redirect";
import type { GatewayProviderId } from "@/lib/payments/gateway/catalog";
import {
  parseCallbackParams,
  rejectExternalPendingTransaction,
  resolveExternalCallbackReturnPath,
  verifyAndSettleExternalWebhook,
  verifyExternalGatewayCallback,
} from "@/lib/payments/gateway/runtime";

const EXTERNAL_PROVIDERS = new Set<Exclude<GatewayProviderId, "sslcommerz" | "bkash">>([
  "nagad",
  "aamarpay",
  "shurjopay",
  "eps",
  "uddoktapay",
  "stripe",
]);

async function handleBrowserCallback(
  request: NextRequest,
  provider: Exclude<GatewayProviderId, "sslcommerz" | "bkash">,
): Promise<NextResponse> {
  const params = parseCallbackParams(request.url);
  const outcome = (params.get("outcome") ?? "").toLowerCase();
  const ref = params.get("ref")?.trim() ?? "";
  const doctorProfileId = params.get("doctorId")?.trim() || null;

  const returnPath = ref ? await resolveExternalCallbackReturnPath(ref) : "/dashboard/payments";
  const url = appUrl(returnPath);

  if (outcome === "success") {
    let settled = false;
    if (EXTERNAL_PROVIDERS.has(provider) && ref) {
      try {
        const result = await verifyExternalGatewayCallback({
          provider,
          reference: ref,
          doctorProfileId,
          queryParams: params,
        });
        settled = result.settled;
        if (!settled) {
          console.warn(
            `${provider.toUpperCase()} callback did not settle (${ref}): ${result.message}`,
          );
        }
      } catch (err) {
        console.error(`${provider.toUpperCase()} callback verification failed`, err);
      }
    }
    url.searchParams.set(
      "success",
      settled
        ? `${provider.toUpperCase()} payment verified and settled (${ref}).`
        : `${provider.toUpperCase()} checkout returned (${ref || "reference"}). Webhook/Finance verification updates your balance automatically.`,
    );
  } else if (outcome === "cancel") {
    if (ref) {
      await rejectExternalPendingTransaction({ provider, reference: ref, outcome: "cancel" }).catch(() => undefined);
    }
    url.searchParams.set("error", `${provider.toUpperCase()} payment was cancelled.`);
  } else {
    if (ref) {
      await rejectExternalPendingTransaction({ provider, reference: ref, outcome: "fail" }).catch(() => undefined);
    }
    url.searchParams.set("error", `${provider.toUpperCase()} payment was not completed.`);
  }
  return NextResponse.redirect(url, 303);
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ provider: string }> },
): Promise<NextResponse> {
  const { provider: rawProvider } = await context.params;
  const provider = rawProvider.trim().toLowerCase() as Exclude<
    GatewayProviderId,
    "sslcommerz" | "bkash"
  >;
  return handleBrowserCallback(request, provider);
}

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
    return NextResponse.json({ success: false, message: "Unsupported IPN provider." }, { status: 404 });
  }

  const contentType = (request.headers.get("content-type") ?? "").toLowerCase();
  const params = parseCallbackParams(request.url);
  if (
    (contentType.includes("application/x-www-form-urlencoded") ||
      contentType.includes("multipart/form-data")) &&
    params.get("outcome")
  ) {
    return handleBrowserCallback(request, provider);
  }

  const rawBody = await request.text();
  const doctorProfileId = params.get("doctorId")?.trim() || null;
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
