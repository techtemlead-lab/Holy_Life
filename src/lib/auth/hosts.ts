import { appOrigin, authConfig } from "@/lib/auth/config";

export const ADMIN_SURFACE_HEADER = "x-holy-life-surface";

const IPV4_RE = /^\d{1,3}(?:\.\d{1,3}){3}$/;

function isIpHostname(hostname: string): boolean {
  const bare = hostname.replace(/^\[|\]$/g, "");
  return IPV4_RE.test(bare) || bare.includes(":");
}

export function adminAppOrigin(): string {
  const explicit = process.env.ADMIN_APP_URL?.trim();
  if (explicit) {
    try {
      return new URL(explicit).origin;
    } catch {
      throw new Error("ADMIN_APP_URL must be a valid absolute URL.");
    }
  }

  const base = new URL(appOrigin());
  const hostname = base.hostname.toLowerCase();

  if (hostname === "localhost" || hostname === "127.0.0.1") {
    base.hostname = "admin.localhost";
    return base.origin;
  }

  if (hostname.startsWith("admin.")) {
    return base.origin;
  }

  if (isIpHostname(hostname)) {
    return base.origin;
  }

  if (hostname.startsWith("www.")) {
    base.hostname = `admin.${hostname.slice(4)}`;
    return base.origin;
  }

  base.hostname = `admin.${hostname}`;
  return base.origin;
}

export function allowedAppOrigins(): string[] {
  const primary = appOrigin();
  const admin = adminAppOrigin();
  return primary === admin ? [primary] : [primary, admin];
}

export function normalizeHostHeader(raw: string | null | undefined): string {
  if (!raw) return "";
  const first = raw.split(",")[0]?.trim().toLowerCase() ?? "";
  if (!first) return "";

  if (first.startsWith("[")) {
    const closeBracket = first.indexOf("]");
    return closeBracket > 0 ? first.slice(0, closeBracket + 1) : first;
  }

  const colonIndex = first.indexOf(":");
  return colonIndex >= 0 ? first.slice(0, colonIndex) : first;
}

export function isAdminSubdomainHost(hostHeader: string | null | undefined): boolean {
  const host = normalizeHostHeader(hostHeader);
  if (!host) return false;

  const baseHost = new URL(appOrigin()).hostname.toLowerCase();
  const expectedAdminHost = new URL(adminAppOrigin()).hostname.toLowerCase();

  if (expectedAdminHost === baseHost) {
    return false;
  }

  if (host === expectedAdminHost) {
    return true;
  }

  if ((baseHost === "localhost" || baseHost === "127.0.0.1") && host === "admin.localhost") {
    return true;
  }

  return false;
}

export function requestHost(request: { headers: Headers; url?: string }): string {
  if (authConfig.trustProxy) {
    const forwarded = request.headers.get("x-forwarded-host");
    if (forwarded?.trim()) return forwarded;
  }
  const direct = request.headers.get("host");
  if (direct?.trim()) return direct;
  if (request.url) {
    try {
      return new URL(request.url).host;
    } catch {
      return "";
    }
  }
  return "";
}

export function isAdminSubdomainRequest(request: { headers: Headers; url?: string }): boolean {
  return isAdminSubdomainHost(requestHost(request));
}

export function isAdminSubdomainHeaders(headerStore: Pick<Headers, "get">): boolean {
  if (headerStore.get(ADMIN_SURFACE_HEADER) === "admin") return true;
  const host = authConfig.trustProxy
    ? headerStore.get("x-forwarded-host") || headerStore.get("host")
    : headerStore.get("host");
  return isAdminSubdomainHost(host);
}

export function resolveRequestOrigin(request: { headers: Headers; url?: string }): string {
  return isAdminSubdomainRequest(request) ? adminAppOrigin() : appOrigin();
}
