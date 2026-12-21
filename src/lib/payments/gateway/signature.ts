import { createHash, createHmac, timingSafeEqual } from "node:crypto";

function md5(value: string): string {
  return createHash("md5").update(value, "utf8").digest("hex");
}

function safeEqualText(left: string, right: string): boolean {
  const actual = Buffer.from(left, "utf8");
  const expected = Buffer.from(right, "utf8");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function optionalText(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLength) return null;
  return trimmed;
}

export function verifySslCommerzIpnSignature(form: FormData, storePassword: string): boolean {
  const verifySign = String(form.get("verify_sign") ?? "").trim().toLowerCase();
  const verifyKey = String(form.get("verify_key") ?? "").trim();
  if (!/^[a-f0-9]{32}$/.test(verifySign) || !verifyKey) return false;

  const pairs: Array<[string, string]> = [];
  for (const rawKey of verifyKey.split(",")) {
    const key = rawKey.trim();
    if (!key || key === "store_passwd") continue;
    const value = form.get(key);
    if (typeof value === "string") pairs.push([key, value]);
  }
  pairs.push(["store_passwd", md5(storePassword)]);
  pairs.sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0));

  const calculated = md5(pairs.map(([key, value]) => `${key}=${value}`).join("&"));
  const actual = Buffer.from(calculated, "hex");
  const expected = Buffer.from(verifySign, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/**
 * Constant-time authentication for bKash server-to-server IPN webhooks.
 * Fails closed when no strong shared secret (>= 16 chars) is configured.
 */
export function verifyBkashIpnRequest(input: {
  authorization?: string | null;
  secretHeader?: string | null;
  signatureHeader?: string | null;
  rawBody: string;
  expectedSecret: string | undefined;
}): boolean {
  const key = input.expectedSecret?.trim();
  if (!key || key.length < 16) return false;

  const auth = input.authorization?.trim();
  if (auth && auth.startsWith("Bearer ")) {
    const token = auth.slice(7).trim();
    if (token && safeEqualText(token, key)) return true;
  }

  const directHeader = input.secretHeader?.trim();
  if (directHeader && safeEqualText(directHeader, key)) return true;

  const signature = input.signatureHeader?.trim();
  if (signature) {
    const normalized = signature.toLowerCase().startsWith("sha256=")
      ? signature.slice(7).trim().toLowerCase()
      : signature.toLowerCase();
    if (/^[a-f0-9]{64}$/.test(normalized)) {
      const digest = createHmac("sha256", key).update(input.rawBody, "utf8").digest("hex");
      const actual = Buffer.from(digest, "hex");
      const expected = Buffer.from(normalized, "hex");
      if (actual.length === expected.length && timingSafeEqual(actual, expected)) return true;
    }
  }

  return false;
}

export type BkashIpnParsedPayload =
  | { kind: "subscription_confirmation"; messageId: string | null; topicArn: string | null }
  | {
      kind: "notification";
      paymentId: string | null;
      merchantInvoiceNumber: string | null;
      trxId: string | null;
      transactionStatus: string | null;
    }
  | { kind: "invalid"; reason: string };

/**
 * Parses either a direct JSON bKash IPN payload or an AWS SNS notification envelope
 * without returning or following SubscribeURL (prevents SSRF).
 */
export function parseBkashIpnPayload(rawBody: string): BkashIpnParsedPayload {
  let root: unknown;
  try {
    root = JSON.parse(rawBody);
  } catch {
    return { kind: "invalid", reason: "INVALID_JSON" };
  }

  if (!root || typeof root !== "object" || Array.isArray(root)) {
    return { kind: "invalid", reason: "INVALID_PAYLOAD_OBJECT" };
  }

  const record = root as Record<string, unknown>;
  const snsType = optionalText(record.Type, 60);

  if (snsType === "SubscriptionConfirmation") {
    return {
      kind: "subscription_confirmation",
      messageId: optionalText(record.MessageId, 160),
      topicArn: optionalText(record.TopicArn, 300),
    };
  }

  let notification: Record<string, unknown> = record;
  if (snsType === "Notification") {
    const messageRaw = optionalText(record.Message, 16_384);
    if (!messageRaw) return { kind: "invalid", reason: "MISSING_SNS_MESSAGE" };
    try {
      const inner = JSON.parse(messageRaw) as unknown;
      if (!inner || typeof inner !== "object" || Array.isArray(inner)) {
        return { kind: "invalid", reason: "INVALID_SNS_MESSAGE_OBJECT" };
      }
      notification = inner as Record<string, unknown>;
    } catch {
      return { kind: "invalid", reason: "INVALID_SNS_MESSAGE_JSON" };
    }
  }

  const paymentId = optionalText(notification.paymentID, 200) ?? optionalText(notification.paymentId, 200);
  const merchantInvoiceNumber = optionalText(notification.merchantInvoiceNumber, 120);
  const trxId = optionalText(notification.trxID, 120) ?? optionalText(notification.trxId, 120);
  const transactionStatus =
    optionalText(notification.transactionStatus, 60) ?? optionalText(notification.status, 60);

  if (!paymentId && !merchantInvoiceNumber) {
    return { kind: "invalid", reason: "MISSING_PAYMENT_IDENTIFIER" };
  }

  return {
    kind: "notification",
    paymentId,
    merchantInvoiceNumber,
    trxId,
    transactionStatus,
  };
}
