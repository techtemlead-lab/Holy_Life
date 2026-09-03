import type { Prisma } from "@/generated/prisma/client";
import type { AuthenticatedUser } from "@/lib/auth/session";

const BROAD_SCOPES = new Set(["DEPARTMENT", "BRANCH", "ALL"]);

function rolesWithPermission(user: AuthenticatedUser, permissionKey: string) {
  return user.roles.filter((role) => role.permissions.includes(permissionKey));
}

export function hasBroadWellnessScope(
  user: AuthenticatedUser,
  permissionKey: string,
): boolean {
  if (user.isSuperAdmin) return true;
  return rolesWithPermission(user, permissionKey).some((role) => BROAD_SCOPES.has(role.dataScope));
}

export function wellnessProgramAccessWhere(
  user: AuthenticatedUser,
  permissionKey = "healthcare.wellness.program.view",
): Prisma.WellnessProgramWhereInput {
  if (user.isSuperAdmin) return {};

  const roles = rolesWithPermission(user, permissionKey);
  if (roles.some((role) => BROAD_SCOPES.has(role.dataScope))) return {};

  const scopedClauses: Prisma.WellnessProgramWhereInput[] = [];
  if (roles.some((role) => role.dataScope === "ASSIGNED")) {
    scopedClauses.push({ coachUserId: user.id });
  }
  if (roles.some((role) => role.dataScope === "OWN")) {
    scopedClauses.push({ createdById: user.id });
  }

  if (scopedClauses.length === 1) return scopedClauses[0];
  if (scopedClauses.length > 1) return { OR: scopedClauses };

  return { id: "__no_wellness_program_access__" };
}

export function scopedWellnessCoachId(
  user: AuthenticatedUser,
  requestedCoachUserId: string | null,
): string | null {
  if (hasBroadWellnessScope(user, "healthcare.wellness.program.manage")) {
    return requestedCoachUserId;
  }
  return user.id;
}

export function optionalWellnessDate(form: FormData, key: string): Date | null {
  const raw = String(form.get(key) ?? "").trim();
  if (!raw) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) throw new Error(`${key} must be a valid date.`);

  const value = new Date(`${raw}T00:00:00.000Z`);
  if (Number.isNaN(value.getTime()) || value.toISOString().slice(0, 10) !== raw) {
    throw new Error(`${key} must be a valid date.`);
  }
  return value;
}

export function wellnessDateInput(value: Date | null | undefined): string {
  return value ? value.toISOString().slice(0, 10) : "";
}

export function optionalWellnessInteger(
  form: FormData,
  key: string,
  min: number,
  max: number,
): number | null {
  const raw = String(form.get(key) ?? "").trim();
  if (!raw) return null;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${key} must be between ${min} and ${max}.`);
  }
  return value;
}

export function requireWellnessInteger(
  form: FormData,
  key: string,
  min: number,
  max: number,
  fallback: number,
): number {
  const value = optionalWellnessInteger(form, key, min, max);
  return value ?? fallback;
}

export function validateWellnessDateRange(startDate: Date | null, endDate: Date | null): void {
  if (startDate && endDate && endDate.getTime() < startDate.getTime()) {
    throw new Error("End date cannot be before start date.");
  }
}

export function addUtcDays(value: Date, days: number): Date {
  const next = new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}
