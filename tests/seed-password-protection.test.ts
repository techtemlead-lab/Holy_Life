import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import {
  buildExistingDoctorSeedUpdate,
  buildExistingMemberSeedUpdate,
  buildExistingOwnerSeedUpdate,
} from "../prisma/seed-utils";

test("buildExistingOwnerSeedUpdate preserves verified timestamp and omits password fields", () => {
  const verifiedAt = new Date("2026-01-10T08:00:00.000Z");
  const now = new Date("2026-12-14T10:00:00.000Z");

  const payload = buildExistingOwnerSeedUpdate({
    existingName: "Existing Owner",
    existingEmailVerifiedAt: verifiedAt,
    configuredName: "Dr. Kawsar Ahmed",
    now,
  });

  assert.deepEqual(payload, {
    name: "Dr. Kawsar Ahmed",
    isSuperAdmin: true,
    status: "ACTIVE",
    emailVerifiedAt: verifiedAt,
  });
  assert.equal("passwordHash" in payload, false);
  assert.equal("passwordChangedAt" in payload, false);
  assert.equal("sessionVersion" in payload, false);

  const fallbackPayload = buildExistingOwnerSeedUpdate({
    existingName: "Existing Owner",
    existingEmailVerifiedAt: null,
    configuredName: "   ",
    now,
  });
  assert.equal(fallbackPayload.name, "Existing Owner");
  assert.equal(fallbackPayload.emailVerifiedAt, now);
});

test("buildExistingMemberSeedUpdate preserves verification timestamps and omits password fields", () => {
  const emailVerifiedAt = new Date("2026-01-10T08:00:00.000Z");
  const phoneVerifiedAt = new Date("2026-01-11T09:00:00.000Z");
  const now = new Date("2026-12-14T10:00:00.000Z");

  const payloadWithPhone = buildExistingMemberSeedUpdate({
    existingName: "Existing Member",
    existingEmailVerifiedAt: emailVerifiedAt,
    existingPhoneVerifiedAt: phoneVerifiedAt,
    configuredName: "Holy Life Member",
    phone: "+8801700000000",
    now,
  });

  assert.deepEqual(payloadWithPhone, {
    name: "Holy Life Member",
    status: "ACTIVE",
    emailVerifiedAt,
    phone: "+8801700000000",
    phoneVerifiedAt,
  });
  assert.equal("passwordHash" in payloadWithPhone, false);
  assert.equal("passwordChangedAt" in payloadWithPhone, false);
  assert.equal("sessionVersion" in payloadWithPhone, false);

  const payloadWithoutPhone = buildExistingMemberSeedUpdate({
    existingName: "Existing Member",
    existingEmailVerifiedAt: emailVerifiedAt,
    existingPhoneVerifiedAt: phoneVerifiedAt,
    configuredName: "",
    phone: null,
    now,
  });
  assert.equal(payloadWithoutPhone.name, "Existing Member");
  assert.equal(payloadWithoutPhone.phone, null);
  assert.equal(payloadWithoutPhone.phoneVerifiedAt, null);
});

test("buildExistingDoctorSeedUpdate preserves verification timestamps and omits password fields", () => {
  const emailVerifiedAt = new Date("2026-01-10T08:00:00.000Z");
  const phoneVerifiedAt = new Date("2026-01-11T09:00:00.000Z");
  const now = new Date("2026-12-14T10:00:00.000Z");

  const payload = buildExistingDoctorSeedUpdate({
    existingName: "Existing Doctor",
    existingEmailVerifiedAt: emailVerifiedAt,
    existingPhoneVerifiedAt: phoneVerifiedAt,
    configuredName: "Dr. Sadia Rahman",
    phone: "+8801700000001",
    now,
  });

  assert.deepEqual(payload, {
    name: "Dr. Sadia Rahman",
    status: "ACTIVE",
    emailVerifiedAt,
    phone: "+8801700000001",
    phoneVerifiedAt,
  });
  assert.equal("passwordHash" in payload, false);
  assert.equal("passwordChangedAt" in payload, false);
  assert.equal("sessionVersion" in payload, false);
});

test("prisma/seed.ts never overwrites existing user passwords on seed reruns", () => {
  const seed = fs.readFileSync("prisma/seed.ts", "utf8");
  const fnMatch = seed.match(/async function seedAuthUsers\(\): Promise<void> \{[\s\S]*?\n\}\r?\n/);
  assert.ok(fnMatch, "Expected seedAuthUsers() function in prisma/seed.ts");
  const fnBody = fnMatch[0];

  assert.match(fnBody, /buildExistingOwnerSeedUpdate\(/);
  assert.match(fnBody, /buildExistingMemberSeedUpdate\(/);
  assert.match(fnBody, /buildExistingDoctorSeedUpdate\(/);

  const updateMatches = [...fnBody.matchAll(/await prisma\.user\.update\(\{[\s\S]*?\}\)(?=\r?\n\s*: await prisma\.user\.create)/g)];
  assert.equal(updateMatches.length, 3);
  for (const [updateCall] of updateMatches) {
    assert.doesNotMatch(updateCall, /passwordHash/);
    assert.doesNotMatch(updateCall, /passwordChangedAt/);
    assert.doesNotMatch(updateCall, /sessionVersion/);
  }

  const createMatches = [...fnBody.matchAll(/await prisma\.user\.create\(\{[\s\S]*?\}\);/g)];
  assert.equal(createMatches.length, 3);
  assert.match(createMatches[0][0], /hashPassword\(ownerPassword\)/);
  assert.match(createMatches[1][0], /hashPassword\(memberPassword\)/);
  assert.match(createMatches[2][0], /hashPassword\(doctorPassword\)/);
});
