export type GatewayProviderId =
  | "sslcommerz"
  | "bkash"
  | "nagad"
  | "aamarpay"
  | "shurjopay"
  | "eps"
  | "uddoktapay"
  | "stripe";

export type GatewayGroup = "bd_aggregator" | "mfs" | "international";

export interface GatewayFieldSpec {
  key: string;
  label: string;
  placeholder: string;
  required: boolean;
  isSecret?: boolean;
  inputType?: "text" | "textarea";
  helpText?: string;
}

export interface PaymentGatewaySpec {
  provider: GatewayProviderId;
  shortCode: string;
  name: string;
  tagline: string;
  description: string;
  group: GatewayGroup;
  currencies: string[];
  badgeStyle: string;
  docsUrl: string;
  sandboxEndpoint: string;
  liveEndpoint: string;
  fields: GatewayFieldSpec[];
}

export interface UnifiedGatewayRecord {
  id: string;
  provider: GatewayProviderId;
  display_name?: string;
  mode: "sandbox" | "live";
  is_active: boolean;
  is_default?: boolean;
  supported_currencies?: string[];
  notes?: string;
  last_tested_at?: string | null;
  last_test_status?: "passed" | "failed" | string;
  last_test_message?: string;
  public_credentials?: Record<string, string>;
  configured_fields?: string[];
  is_configured?: boolean;
  webhook_url?: string;
  ipn_url?: string;
}

export interface SaveGatewayPayload {
  existingId?: string;
  provider: GatewayProviderId;
  display_name: string;
  mode: "sandbox" | "live";
  is_active: boolean;
  is_default?: boolean;
  supported_currencies: string[];
  notes?: string;
  credentials: Record<string, string>;
}

export interface ActiveCheckoutGateway {
  provider: GatewayProviderId;
  code: string;
  name: string;
  shortCode: string;
  tagline: string;
  mode: "sandbox" | "live";
  currencies: string[];
  isDefault: boolean;
  source: "doctor" | "platform" | "env";
}

export const PAYMENT_GATEWAYS_CATALOG: PaymentGatewaySpec[] = [
  {
    provider: "sslcommerz",
    shortCode: "SSL",
    name: "SSLCommerz",
    tagline: "Cards, Mobile Banking & Net Banking",
    description:
      "Bangladesh's leading aggregator supporting Visa, Mastercard, bKash, Nagad, Rocket, and local bank portals with automated IPN verification.",
    group: "bd_aggregator",
    currencies: ["BDT", "USD"],
    badgeStyle:
      "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/60",
    docsUrl: "https://developer.sslcommerz.com/doc/v4/",
    sandboxEndpoint: "https://sandbox.sslcommerz.com/gwprocess/v4/api.php",
    liveEndpoint: "https://securepay.sslcommerz.com/gwprocess/v4/api.php",
    fields: [
      {
        key: "store_id",
        label: "Store ID",
        placeholder: "e.g. holyl67a...",
        required: true,
        helpText: "Provided in your SSLCommerz Sandbox or Live Merchant Panel.",
      },
      {
        key: "store_password",
        label: "Store Password",
        placeholder: "Enter Store Password",
        required: true,
        isSecret: true,
        helpText: "Stored AES-256-GCM encrypted on the server and never exposed to browsers.",
      },
      {
        key: "ipn_secret",
        label: "IPN Verification Secret (Optional)",
        placeholder: "Optional shared secret header for custom webhooks",
        required: false,
        isSecret: true,
      },
    ],
  },
  {
    provider: "bkash",
    shortCode: "bK",
    name: "bKash PGW",
    tagline: "Tokenized Checkout & Instant Settlement",
    description:
      "Direct bKash Tokenized Checkout integration for doctor consultations, health packages, and pharmacy orders with callback + IPN reconciliation.",
    group: "mfs",
    currencies: ["BDT"],
    badgeStyle:
      "bg-pink-50 text-pink-700 border-pink-200 dark:bg-pink-950/50 dark:text-pink-300 dark:border-pink-800/60",
    docsUrl: "https://developer.bka.sh/docs/tokenized-checkout-overview",
    sandboxEndpoint: "https://tokenized.sandbox.bka.sh/v1.2.0-beta",
    liveEndpoint: "https://tokenized.pay.bka.sh/v1.2.0-beta",
    fields: [
      {
        key: "app_key",
        label: "App Key",
        placeholder: "bKash Merchant App Key",
        required: true,
        isSecret: true,
      },
      {
        key: "app_secret",
        label: "App Secret",
        placeholder: "bKash Merchant App Secret",
        required: true,
        isSecret: true,
      },
      {
        key: "username",
        label: "Merchant Username",
        placeholder: "e.g. sandboxTokenizedUser02",
        required: true,
      },
      {
        key: "password",
        label: "Merchant Password",
        placeholder: "bKash API Username Password",
        required: true,
        isSecret: true,
      },
      {
        key: "ipn_secret",
        label: "IPN Webhook Secret (Optional)",
        placeholder: "Used to verify x-bkash-ipn-secret / HMAC signatures",
        required: false,
        isSecret: true,
      },
      {
        key: "base_url",
        label: "Custom Base URL (Optional)",
        placeholder: "https://tokenized.pay.bka.sh/v1.2.0-beta",
        required: false,
        helpText: "Leave empty to use the official bKash Sandbox or Live endpoint automatically.",
      },
    ],
  },
  {
    provider: "nagad",
    shortCode: "NGD",
    name: "Nagad PGW",
    tagline: "Signed Checkout & Merchant Wallet",
    description:
      "Official Nagad Merchant Payment Gateway with RSA key signing for consultation fees and online pharmacy orders.",
    group: "mfs",
    currencies: ["BDT"],
    badgeStyle:
      "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60",
    docsUrl: "https://nagad.com.bd/services/merchant-payment",
    sandboxEndpoint: "https://sandbox.mynagad.com:10080/remote-payment-gateway-1.0/api/dfs",
    liveEndpoint: "https://api.mynagad.com/api/dfs",
    fields: [
      {
        key: "merchant_id",
        label: "Merchant ID",
        placeholder: "e.g. 683002007104225",
        required: true,
      },
      {
        key: "merchant_number",
        label: "Merchant Account Number",
        placeholder: "e.g. 017XXXXXXXX",
        required: true,
      },
      {
        key: "public_key",
        label: "PGW Public Key (PEM)",
        placeholder: "Paste Nagad PGW RSA public key (PEM format)",
        required: true,
        inputType: "textarea",
      },
      {
        key: "private_key",
        label: "Merchant Private Key (PEM)",
        placeholder: "Paste Merchant RSA private key (PEM format)",
        required: true,
        isSecret: true,
        inputType: "textarea",
      },
      {
        key: "webhook_secret",
        label: "Webhook Secret (Optional)",
        placeholder: "Shared secret for callback verification",
        required: false,
        isSecret: true,
      },
    ],
  },
  {
    provider: "aamarpay",
    shortCode: "aPay",
    name: "aamarPay",
    tagline: "Fast BD Cards, bKash, Nagad & Upay",
    description:
      "Local payment gateway with instant hosted checkout page and automated JSON/IPN callback verification.",
    group: "bd_aggregator",
    currencies: ["BDT", "USD"],
    badgeStyle:
      "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800/60",
    docsUrl: "https://aamarpay.readme.io/reference/initiate-payment",
    sandboxEndpoint: "https://sandbox.aamarpay.com/jsonpost.php",
    liveEndpoint: "https://secure.aamarpay.com/jsonpost.php",
    fields: [
      {
        key: "store_id",
        label: "Store ID",
        placeholder: "e.g. aamarpaytest",
        required: true,
      },
      {
        key: "signature_key",
        label: "Signature Key",
        placeholder: "Enter aamarPay Signature Key",
        required: true,
        isSecret: true,
      },
      {
        key: "webhook_secret",
        label: "Webhook Secret (Optional)",
        placeholder: "Optional webhook secret header",
        required: false,
        isSecret: true,
      },
    ],
  },
  {
    provider: "shurjopay",
    shortCode: "SP",
    name: "ShurjoPay",
    tagline: "Bangladesh Bank Approved Aggregator",
    description:
      "Token-authenticated Bangladeshi gateway supporting Visa, Mastercard, bKash, Nagad, Rocket, and bank transfers.",
    group: "bd_aggregator",
    currencies: ["BDT", "USD"],
    badgeStyle:
      "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800/60",
    docsUrl: "https://shurjopay.com.bd/",
    sandboxEndpoint: "https://sandbox.shurjopayment.com/api/secret-pay",
    liveEndpoint: "https://engine.shurjopayment.com/api/secret-pay",
    fields: [
      {
        key: "username",
        label: "Merchant Username",
        placeholder: "e.g. sp_sandbox",
        required: true,
      },
      {
        key: "password",
        label: "Merchant Password",
        placeholder: "ShurjoPay API Password",
        required: true,
        isSecret: true,
      },
      {
        key: "prefix",
        label: "Order Prefix",
        placeholder: "e.g. HL",
        required: true,
      },
      {
        key: "webhook_secret",
        label: "Webhook Secret (Optional)",
        placeholder: "Optional webhook verification key",
        required: false,
        isSecret: true,
      },
    ],
  },
  {
    provider: "eps",
    shortCode: "EPS",
    name: "EPS Payment",
    tagline: "Easy Payment System Bangladesh",
    description:
      "Interoperable instant payment switch with HMAC hash-key request signing and callback settlement.",
    group: "bd_aggregator",
    currencies: ["BDT"],
    badgeStyle:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60",
    docsUrl: "https://eps.com.bd/",
    sandboxEndpoint: "https://sandboxpgapi.eps.com.bd/v1/EPSEngine/InitializeEPS",
    liveEndpoint: "https://pgapi.eps.com.bd/v1/EPSEngine/InitializeEPS",
    fields: [
      {
        key: "merchant_id",
        label: "Merchant ID",
        placeholder: "EPS Merchant ID",
        required: true,
      },
      {
        key: "store_id",
        label: "Store ID",
        placeholder: "EPS Store ID",
        required: true,
      },
      {
        key: "username",
        label: "API Username",
        placeholder: "EPS API Username",
        required: true,
      },
      {
        key: "password",
        label: "API Password",
        placeholder: "EPS API Password",
        required: true,
        isSecret: true,
      },
      {
        key: "hash_key",
        label: "Hash Key (x-hash)",
        placeholder: "EPS HMAC-SHA512 Hash Key",
        required: true,
        isSecret: true,
      },
    ],
  },
  {
    provider: "uddoktapay",
    shortCode: "UDP",
    name: "UddoktaPay",
    tagline: "Automated Personal/Merchant MFS Checkout",
    description:
      "Self-hosted gateway panel enabling automated bKash, Nagad, Rocket & Cellfin verification with RT-UDDOKTAPAY-API-KEY.",
    group: "mfs",
    currencies: ["BDT", "USD"],
    badgeStyle:
      "bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/50 dark:text-cyan-300 dark:border-cyan-800/60",
    docsUrl: "https://uddoktapay.readme.io/",
    sandboxEndpoint: "https://sandbox.uddoktapay.com/api/checkout-v2",
    liveEndpoint: "https://pay.yourdomain.com/api/checkout-v2",
    fields: [
      {
        key: "api_key",
        label: "RT-UDDOKTAPAY-API-KEY",
        placeholder: "Enter UddoktaPay API Key",
        required: true,
        isSecret: true,
      },
      {
        key: "base_url",
        label: "Checkout v2 API URL",
        placeholder: "https://sandbox.uddoktapay.com/api/checkout-v2",
        required: true,
        helpText: "Full HTTPS endpoint to your UddoktaPay /api/checkout-v2 API.",
      },
      {
        key: "webhook_secret",
        label: "Webhook Secret (Optional)",
        placeholder: "Optional webhook secret for IPN verification",
        required: false,
        isSecret: true,
      },
    ],
  },
  {
    provider: "stripe",
    shortCode: "STR",
    name: "Stripe",
    tagline: "Global Cards, Apple Pay & Google Pay",
    description:
      "Accept international Visa, Mastercard, Amex, and wallet payments via Stripe Hosted Checkout and HMAC-verified webhooks.",
    group: "international",
    currencies: ["USD", "BDT", "EUR", "GBP"],
    badgeStyle:
      "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-800/60",
    docsUrl: "https://stripe.com/docs/api/checkout/sessions",
    sandboxEndpoint: "https://api.stripe.com/v1/checkout/sessions",
    liveEndpoint: "https://api.stripe.com/v1/checkout/sessions",
    fields: [
      {
        key: "publishable_key",
        label: "Publishable Key",
        placeholder: "pk_test_... or pk_live_...",
        required: true,
      },
      {
        key: "secret_key",
        label: "Secret Key",
        placeholder: "sk_test_... or sk_live_...",
        required: true,
        isSecret: true,
      },
      {
        key: "webhook_secret",
        label: "Webhook Signing Secret (whsec_...)",
        placeholder: "whsec_...",
        required: false,
        isSecret: true,
        helpText: "Used to verify Stripe-Signature HMAC headers on webhook delivery.",
      },
    ],
  },
];

export const GATEWAY_SPEC_MAP = new Map<GatewayProviderId, PaymentGatewaySpec>(
  PAYMENT_GATEWAYS_CATALOG.map((spec) => [spec.provider, spec]),
);

export function isSupportedGatewayProvider(value: string): value is GatewayProviderId {
  return GATEWAY_SPEC_MAP.has(value.trim().toLowerCase() as GatewayProviderId);
}

export function getGatewaySpec(provider: string): PaymentGatewaySpec | undefined {
  return GATEWAY_SPEC_MAP.get(provider.trim().toLowerCase() as GatewayProviderId);
}

export function extractApiErrorMessage(err: unknown, fallback = "Something went wrong."): string {
  if (!err) return fallback;
  if (typeof err === "string") return err.trim() || fallback;
  if (err instanceof Error) return err.message || fallback;
  if (typeof err === "object") {
    const obj = err as Record<string, unknown>;
    if (typeof obj.message === "string" && obj.message.trim()) return obj.message;
    if (typeof obj.error === "string" && obj.error.trim()) return obj.error;
  }
  return fallback;
}
