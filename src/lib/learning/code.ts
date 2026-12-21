import { randomBytes } from "node:crypto";

export function createCertificateCode(now = new Date()): string {
  const date = now.toISOString().slice(0, 10).replaceAll("-", "");
  return `HLC-${date}-${randomBytes(4).toString("hex").toUpperCase()}`;
}

export function normalizeCertificateCode(raw: string | null | undefined): string {
  return String(raw ?? "")
    .trim()
    .replace(/^["'`]+|["'`]+$/g, "")
    .replace(/\s+/g, "")
    .toUpperCase();
}

const STRICT_CERTIFICATE_CODE_RE = /^HLC-\d{8}-[A-F0-9]{8}$/;
const SAFE_CERTIFICATE_CODE_RE = /^[A-Z0-9][A-Z0-9-]{5,39}$/;

export function isValidCertificateCodeFormat(code: string): boolean {
  const normalized = normalizeCertificateCode(code);
  return STRICT_CERTIFICATE_CODE_RE.test(normalized) || SAFE_CERTIFICATE_CODE_RE.test(normalized);
}
