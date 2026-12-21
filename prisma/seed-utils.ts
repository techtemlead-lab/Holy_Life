export function resolveSeedPosition(
  preferredPosition: number,
  occupiedPositions: ReadonlySet<number>,
): number {
  let candidate =
    Number.isInteger(preferredPosition) && preferredPosition > 0
      ? preferredPosition
      : 1;

  while (occupiedPositions.has(candidate)) {
    candidate += 1;
  }

  return candidate;
}

export function buildExistingOwnerSeedUpdate(input: {
  existingName?: string | null;
  existingEmailVerifiedAt?: Date | null;
  configuredName?: string | null;
  now: Date;
}) {
  return {
    name: input.configuredName?.trim() || input.existingName || "Dr. Kawsar Ahmed",
    isSuperAdmin: true,
    status: "ACTIVE" as const,
    emailVerifiedAt: input.existingEmailVerifiedAt ?? input.now,
  };
}

export function buildExistingMemberSeedUpdate(input: {
  existingName?: string | null;
  existingEmailVerifiedAt?: Date | null;
  existingPhoneVerifiedAt?: Date | null;
  configuredName?: string | null;
  phone: string | null;
  now: Date;
}) {
  return {
    name: input.configuredName?.trim() || input.existingName || "Holy Life Member",
    status: "ACTIVE" as const,
    emailVerifiedAt: input.existingEmailVerifiedAt ?? input.now,
    phone: input.phone,
    phoneVerifiedAt: input.phone ? (input.existingPhoneVerifiedAt ?? input.now) : null,
  };
}

export function buildExistingDoctorSeedUpdate(input: {
  existingName?: string | null;
  existingEmailVerifiedAt?: Date | null;
  existingPhoneVerifiedAt?: Date | null;
  configuredName?: string | null;
  phone: string | null;
  now: Date;
}) {
  return {
    name: input.configuredName?.trim() || input.existingName || "Dr. Sadia Rahman",
    status: "ACTIVE" as const,
    emailVerifiedAt: input.existingEmailVerifiedAt ?? input.now,
    phone: input.phone,
    phoneVerifiedAt: input.phone ? (input.existingPhoneVerifiedAt ?? input.now) : null,
  };
}
