import "./helpers";
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { authConfig } from "../../src/lib/auth/config";
import { hashOpaqueToken, hashPassword, verifyPassword } from "../../src/lib/auth/crypto";
import { createSession, revokeSessionByToken } from "../../src/lib/auth/session";
import { clearLoginThrottle, getLoginThrottle, recordLoginFailure } from "../../src/lib/auth/throttle";
import { cleanupUserResidue, disconnectLiveDb, getLiveDb, uniqueTag } from "./helpers";

after(async () => {
  await disconnectLiveDb();
});

test("Auth integration: password hashing, opaque session storage, overflow eviction, and login throttle", async () => {
  const db = await getLiveDb();
  const tag = uniqueTag("auth");
  const plainPwd = "IntPass#2026!";
  const throttleKey = `login:${tag}@integration.test:127.0.0.1`;
  let userId = "";

  try {
    const user = await db.user.create({
      data: {
        name: `Integration User ${tag}`,
        email: `${tag}@integration.test`,
        phone: `017${Math.floor(10_000_000 + Math.random() * 89_999_999)}`,
        passwordHash: await hashPassword(plainPwd),
        status: "ACTIVE",
        emailVerifiedAt: new Date(),
        phoneVerifiedAt: new Date(),
      },
    });
    userId = user.id;

    assert.equal(await verifyPassword(plainPwd, user.passwordHash!), true);
    assert.equal(await verifyPassword("WrongPass#99!", user.passwordHash!), false);

    // Session creation persists SHA-256 token hash (never plaintext token)
    const first = await createSession({
      userId: user.id,
      sessionVersion: user.sessionVersion,
      ipAddress: "127.0.0.1",
      userAgent: "HolyLifeIntegrationTest/1.0",
      deviceLabel: "Integration",
    });
    const stored = await db.session.findUnique({ where: { id: first.sessionId } });
    assert.ok(stored, "Session row must be persisted in PostgreSQL.");
    assert.equal(stored.tokenHash, hashOpaqueToken(first.rawToken));
    assert.notEqual(stored.tokenHash, first.rawToken);
    assert.equal(stored.revokedAt, null);

    // Revoking by raw token marks revokedAt in PostgreSQL
    const revokedId = await revokeSessionByToken(first.rawToken);
    assert.equal(revokedId, first.sessionId);
    const afterRevoke = await db.session.findUnique({ where: { id: first.sessionId } });
    assert.ok(afterRevoke?.revokedAt, "Session revocation timestamp must be recorded.");

    // Creating more than maxActiveSessions revokes oldest sessions
    for (let i = 0; i < authConfig.maxActiveSessions + 1; i += 1) {
      await createSession({
        userId: user.id,
        sessionVersion: user.sessionVersion,
        ipAddress: "127.0.0.1",
        deviceLabel: `Device-${i}`,
      });
    }
    const activeCount = await db.session.count({
      where: { userId: user.id, revokedAt: null, expiresAt: { gt: new Date() } },
    });
    assert.equal(activeCount, authConfig.maxActiveSessions);

    // Brute-force login throttle locks after repeated failures and clears properly
    const initial = await getLoginThrottle(throttleKey);
    assert.equal(initial.locked, false);

    for (let i = 0; i < 2; i += 1) {
      const attempt = await recordLoginFailure(throttleKey, 3);
      assert.equal(attempt.locked, false);
    }
    const lockingAttempt = await recordLoginFailure(throttleKey, 3);
    assert.equal(lockingAttempt.locked, true);

    const lockedState = await getLoginThrottle(throttleKey);
    assert.equal(lockedState.locked, true);
    assert.ok(lockedState.retryAfterSeconds > 0);

    await clearLoginThrottle(throttleKey);
    const clearedState = await getLoginThrottle(throttleKey);
    assert.equal(clearedState.locked, false);
  } finally {
    await clearLoginThrottle(throttleKey);
    if (userId) {
      await cleanupUserResidue(db, [userId]);
      await db.user.deleteMany({ where: { id: userId } });
    }
  }
});
