import { appOrigin, authConfig } from "@/lib/auth/config";

export const ADMIN_SURFACE_HEADER = "x-holy-life-surface";

export type AuthPortalSurface = "main" | "admin" | "doctor" | "user";

type SubdomainName = Exclude<AuthPortalSurface, "main">;

const IPV4_RE = /^\d{1,3}(?:\.\d{1,3}){3}$/;

function isIpHostname(hostname: string): boolean {
  const bare = hostname.replace(/^\[|\]$/g, "");
  return IPV4_RE.test(bare) || bare.includes(":");
}

function stripKnownSubdomain(hostname: string): string {
  for (const prefix of ["www.", "admin.", "doctor.", "user."]) {
    if (hostname.startsWith(prefix)) {
      return hostname.slice(prefix.length);
    }
  }
  return hostname;
}

function deriveSubdomainOrigin(
  subdomain: SubdomainName,
  explicitEnvName: string,
  explicitValue: string | undefined,
): string {
  const explicit = explicitValue?.trim();
  if (explicit) {
    try {
      return new URL(explicit).origin;
    } catch {
      throw new Error(`${explicitEnvName} must be a valid absolute URL.`);
    }
  }

  const base = new URL(appOrigin());
  const hostname = base.hostname.toLowerCase();

  if (hostname === "localhost" || hostname === "127.0.0.1") {
    base.hostname = `${subdomain}.localhost`;
    return base.origin;
  }

  if (hostname.startsWith(`${subdomain}.`)) {
    return base.origin;
  }

  if (isIpHostname(hostname)) {
    return base.origin;
  }

  base.hostname = `${subdomain}.${stripKnownSubdomain(hostname)}`;
  return base.origin;
}

export function adminAppOrigin(): string {
  return deriveSubdomainOrigin("admin", "ADMIN_APP_URL", process.env.ADMIN_APP_URL);
}

export function doctorAppOrigin(): string {
  return deriveSubdomainOrigin("doctor", "DOCTOR_APP_URL", process.env.DOCTOR_APP_URL);
}

export function userAppOrigin(): string {
  return deriveSubdomainOrigin("user", "USER_APP_URL", process.env.USER_APP_URL);
}

export function allowedAppOrigins(): string[] {
  return Array.from(
    new Set([appOrigin(), adminAppOrigin(), doctorAppOrigin(), userAppOrigin()]),
  );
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

function isSubdomainHost(
  hostHeader: string | null | undefined,
  subdomain: SubdomainName,
  expectedOrigin: string,
): boolean {
  const host = normalizeHostHeader(hostHeader);
  if (!host) return false;

  const baseHost = new URL(appOrigin()).hostname.toLowerCase();
  const expectedHost = new URL(expectedOrigin).hostname.toLowerCase();

  if (expectedHost === baseHost) {
    return false;
  }

  if (host === expectedHost) {
    return true;
  }

  if ((baseHost === "localhost" || baseHost === "127.0.0.1") && host === `${subdomain}.localhost`) {
    return true;
  }

  return false;
}

export function isAdminSubdomainHost(hostHeader: string | null | undefined): boolean {
  return isSubdomainHost(hostHeader, "admin", adminAppOrigin());
}

export function isDoctorSubdomainHost(hostHeader: string | null | undefined): boolean {
  return isSubdomainHost(hostHeader, "doctor", doctorAppOrigin());
}

export function isUserSubdomainHost(hostHeader: string | null | undefined): boolean {
  return isSubdomainHost(hostHeader, "user", userAppOrigin());
}

export function detectSubdomainSurface(hostHeader: string | null | undefined): AuthPortalSurface {
  if (isAdminSubdomainHost(hostHeader)) return "admin";
  if (isDoctorSubdomainHost(hostHeader)) return "doctor";
  if (isUserSubdomainHost(hostHeader)) return "user";
  return "main";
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

export function requestSubdomainSurface(request: { headers: Headers; url?: string }): AuthPortalSurface {
  return detectSubdomainSurface(requestHost(request));
}

export function isAdminSubdomainRequest(request: { headers: Headers; url?: string }): boolean {
  return isAdminSubdomainHost(requestHost(request));
}

export function isDoctorSubdomainRequest(request: { headers: Headers; url?: string }): boolean {
  return isDoctorSubdomainHost(requestHost(request));
}

export function isUserSubdomainRequest(request: { headers: Headers; url?: string }): boolean {
  return isUserSubdomainHost(requestHost(request));
}

function headerHostValue(headerStore: Pick<Headers, "get">): string | null {
  return authConfig.trustProxy
    ? headerStore.get("x-forwarded-host") || headerStore.get("host")
    : headerStore.get("host");
}

export function isAdminSubdomainHeaders(headerStore: Pick<Headers, "get">): boolean {
  if (headerStore.get(ADMIN_SURFACE_HEADER) === "admin") return true;
  return isAdminSubdomainHost(headerHostValue(headerStore));
}

export function isDoctorSubdomainHeaders(headerStore: Pick<Headers, "get">): boolean {
  if (headerStore.get(ADMIN_SURFACE_HEADER) === "doctor") return true;
  return isDoctorSubdomainHost(headerHostValue(headerStore));
}

export function isUserSubdomainHeaders(headerStore: Pick<Headers, "get">): boolean {
  if (headerStore.get(ADMIN_SURFACE_HEADER) === "user") return true;
  return isUserSubdomainHost(headerHostValue(headerStore));
}

export function resolveRequestOrigin(request: { headers: Headers; url?: string }): string {
  const surface = requestSubdomainSurface(request);
  if (surface === "admin") return adminAppOrigin();
  if (surface === "doctor") return doctorAppOrigin();
  if (surface === "user") return userAppOrigin();
  return appOrigin();
}
