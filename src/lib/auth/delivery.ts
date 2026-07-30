import { authConfig, appOrigin } from "@/lib/auth/config";

export type AuthDelivery = {
  channel: "EMAIL" | "PHONE";
  target: string;
  purpose: "EMAIL_VERIFY" | "PHONE_VERIFY" | "PASSWORD_RESET" | "ADMIN_INVITE";
  code: string;
  token: string;
};

export async function deliverAuthChallenge(input: AuthDelivery): Promise<void> {
  const verificationUrl = input.purpose === "PASSWORD_RESET"
    ? `${appOrigin()}/reset-password?token=${encodeURIComponent(input.token)}`
    : input.purpose === "ADMIN_INVITE"
      ? `${appOrigin()}/admin-invitation?token=${encodeURIComponent(input.token)}`
      : `${appOrigin()}/verify?token=${encodeURIComponent(input.token)}`;

  if (authConfig.deliveryMode === "log") {
    const hostname = new URL(appOrigin()).hostname;
    if (hostname !== "localhost" && hostname !== "127.0.0.1" && hostname !== "::1") {
      throw new Error("AUTH_DELIVERY_MODE=log is allowed only for localhost. Configure webhook delivery before deployment.");
    }
    console.info("[Holy Life auth delivery]", {
      channel: input.channel,
      target: input.target,
      purpose: input.purpose,
      code: input.code,
      url: verificationUrl,
    });
    return;
  }

  if (authConfig.deliveryMode === "webhook") {
    if (!authConfig.deliveryWebhookUrl) throw new Error("AUTH_DELIVERY_WEBHOOK_URL is required for webhook delivery.");
    const response = await fetch(authConfig.deliveryWebhookUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(authConfig.deliveryWebhookSecret
          ? { authorization: `Bearer ${authConfig.deliveryWebhookSecret}` }
          : {}),
      },
      body: JSON.stringify({ ...input, url: verificationUrl }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`Auth delivery webhook failed with status ${response.status}.`);
    return;
  }

  throw new Error("Authentication delivery is disabled. Configure AUTH_DELIVERY_MODE.");
}
