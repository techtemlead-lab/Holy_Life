import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  broadcastGroupSessionEnded,
  broadcastGroupSignal,
  getGroupRoomParticipantCount,
  hostKickMember,
  hostMuteAllMembers,
  joinGroupCallRoom,
  leaveGroupCallRoom,
  resetGroupCallRoomsForTest,
  sendTargetedGroupSignal,
  updateGroupParticipantMedia,
  type GroupCallSignalEvent,
} from "../src/lib/programs/group-call-realtime";
import { generateLiveRoomCode, validateOptionalHttpsUrl } from "../src/lib/programs/live-sessions";
import { encodeProgramDescription, parseProgramDescription } from "../src/lib/programs/program-content";

test("multi-participant group call hub supports 5+ concurrent peers with targeted signaling and host controls", () => {
  resetGroupCallRoomsForTest();
  const roomCode = "prog-test-room-1";
  const inbox = new Map<string, GroupCallSignalEvent[]>();
  const makeEntry = (id: string, userId: string, name: string, role: "host" | "member") => {
    const events: GroupCallSignalEvent[] = [];
    inbox.set(id, events);
    return joinGroupCallRoom({
      roomCode,
      participantId: id,
      userId,
      name,
      role,
      maxParticipants: 10,
      media: { audioEnabled: true, videoEnabled: true, screenSharing: false, handRaised: false },
      send: (evt) => events.push(evt),
      close: () => {},
    });
  };

  assert.equal(makeEntry("p-host", "u-host", "Dr. Host", "host").status, "JOINED");
  assert.equal(makeEntry("p-1", "u-1", "Member One", "member").status, "JOINED");
  assert.equal(makeEntry("p-2", "u-2", "Member Two", "member").status, "JOINED");
  assert.equal(makeEntry("p-3", "u-3", "Member Three", "member").status, "JOINED");
  assert.equal(makeEntry("p-4", "u-4", "Member Four", "member").status, "JOINED");
  assert.equal(getGroupRoomParticipantCount(roomCode), 5);

  // Targeted WebRTC offer reaches ONLY p-2, not p-3 or p-4
  const offerRes = sendTargetedGroupSignal({
    roomCode,
    fromParticipantId: "p-1",
    toParticipantId: "p-2",
    userId: "u-1",
    event: { type: "offer", sdp: { type: "offer", sdp: "v=0" } },
  });
  assert.equal(offerRes.ok, true);
  assert.equal(inbox.get("p-2")?.some((e) => e.type === "offer" && e.from === "p-1"), true);
  assert.equal(inbox.get("p-3")?.some((e) => e.type === "offer"), false);

  // Media / raise-hand broadcast
  const handRes = updateGroupParticipantMedia({
    roomCode,
    fromParticipantId: "p-3",
    userId: "u-3",
    media: { handRaised: true },
  });
  assert.equal(handRes.ok, true);
  assert.equal(
    inbox.get("p-host")?.some((e) => e.type === "hand-updated" && e.from === "p-3" && e.handRaised),
    true,
  );

  // Chat broadcast reaches everyone including sender
  const chatRes = broadcastGroupSignal({
    roomCode,
    fromParticipantId: "p-1",
    userId: "u-1",
    includeSelf: true,
    event: {
      type: "chat-message",
      id: "m1",
      text: "Hello class!",
      senderName: "Member One",
      senderRole: "member",
      sentAt: new Date().toISOString(),
    },
  });
  assert.equal(chatRes.ok, true);
  if (chatRes.ok) assert.equal(chatRes.delivered, 5);

  // Non-host cannot mute all
  const deniedMute = hostMuteAllMembers({ roomCode, hostParticipantId: "p-1", hostUserId: "u-1" });
  assert.equal(deniedMute.ok, false);

  // Host mute-all mutes all 4 members
  const muteRes = hostMuteAllMembers({ roomCode, hostParticipantId: "p-host", hostUserId: "u-host" });
  assert.equal(muteRes.ok, true);
  if (muteRes.ok) assert.equal(muteRes.mutedCount, 4);
  assert.equal(inbox.get("p-2")?.some((e) => e.type === "host-mute-all"), true);
  assert.equal(inbox.get("p-host")?.some((e) => e.type === "host-mute-all"), false);

  // Host can kick a member
  const kickRes = hostKickMember({
    roomCode,
    hostParticipantId: "p-host",
    hostUserId: "u-host",
    targetParticipantId: "p-4",
  });
  assert.equal(kickRes.ok, true);
  assert.equal(getGroupRoomParticipantCount(roomCode), 4);
  assert.equal(inbox.get("p-4")?.some((e) => e.type === "host-kicked"), true);

  // Leave and session-ended cleanup
  assert.equal(leaveGroupCallRoom(roomCode, "p-3", "u-3"), true);
  assert.equal(getGroupRoomParticipantCount(roomCode), 3);

  broadcastGroupSessionEnded(roomCode, "Dr. Host");
  assert.equal(getGroupRoomParticipantCount(roomCode), 0);
  assert.equal(inbox.get("p-1")?.some((e) => e.type === "session-ended"), true);
});

test("group call enforces capacity cap for members while always admitting the host", () => {
  resetGroupCallRoomsForTest();
  const roomCode = "prog-cap-room";
  const join = (id: string, userId: string, role: "host" | "member") =>
    joinGroupCallRoom({
      roomCode,
      participantId: id,
      userId,
      name: id,
      role,
      maxParticipants: 2,
      media: { audioEnabled: true, videoEnabled: true, screenSharing: false, handRaised: false },
      send: () => {},
      close: () => {},
    });

  assert.equal(join("m1", "u1", "member").status, "JOINED");
  assert.equal(join("m2", "u2", "member").status, "JOINED");
  assert.equal(join("m3", "u3", "member").status, "ROOM_FULL");
  assert.equal(join("host1", "u-host", "host").status, "JOINED");
  resetGroupCallRoomsForTest();
});

test("live session helpers validate room codes and meeting/recording URLs safely", () => {
  const code = generateLiveRoomCode();
  assert.match(code, /^prog-[0-9a-f]{12}$/);

  assert.deepEqual(validateOptionalHttpsUrl(""), { ok: true, value: null });
  assert.equal(validateOptionalHttpsUrl("https://zoom.us/j/123456").ok, true);
  assert.equal(validateOptionalHttpsUrl("javascript:alert(1)").ok, false);
  assert.equal(validateOptionalHttpsUrl("https://user:pass@zoom.us/j/1").ok, false);
});

test("program live class schema, migration, routes, and navigation are wired completely", () => {
  const schema = readFileSync("prisma/schema.prisma", "utf8");
  assert.match(schema, /model WellnessLiveSession \{/);
  assert.match(schema, /enum WellnessLiveSessionStatus \{/);
  assert.match(schema, /enum WellnessLiveSessionProvider \{/);

  const migration = readFileSync(
    "prisma/migrations/20270102120000_add_program_live_sessions/migration.sql",
    "utf8",
  );
  assert.match(migration, /CREATE TABLE "WellnessLiveSession"/);

  const nav = readFileSync("src/config/navigation.ts", "utf8");
  assert.match(nav, /id: "super-admin-programs"/);
  assert.match(nav, /href: "\/admin\/healthcare\/programs\/live"/);

  const policy = readFileSync("src/lib/super-admin/route-policy.ts", "utf8");
  assert.match(policy, /"\/admin\/healthcare\/programs"/);

  const roomPage = readFileSync("src/app/programs/live/[roomCode]/page.tsx", "utf8");
  assert.match(roomPage, /resolveProgramLiveSessionAccess/);
  assert.match(roomPage, /GroupLiveRoom/);

  const memberPage = readFileSync(
    "src/app/dashboard/healthcare/programs/[enrollmentId]/page.tsx",
    "utf8",
  );
  assert.match(memberPage, /Live Classes & Group Calls/);
  assert.match(memberPage, /\/programs\/live\//);

  const adminDetail = readFileSync(
    "src/app/admin/healthcare/programs/[programId]/page.tsx",
    "utf8",
  );
  assert.match(adminDetail, /ProgramLiveSessionsManager/);
});

test("program content metadata encodes/decodes cleanly and new shadcn studios exist", () => {
  const encoded = encodeProgramDescription("Full guided plan.", {
    whyJoin: "Daily support in live group calls.",
    whoBenefits: ["Diabetes / Blood Sugar Care", "Weight Loss & Metabolism"],
    outcomes: ["Weekly doctor Q&A", "Replay recordings"],
    language: "both",
  });
  const parsed = parseProgramDescription(encoded);
  assert.equal(parsed.body, "Full guided plan.");
  assert.equal(parsed.meta.whyJoin, "Daily support in live group calls.");
  assert.deepEqual(parsed.meta.whoBenefits, ["Diabetes / Blood Sugar Care", "Weight Loss & Metabolism"]);
  assert.deepEqual(parsed.meta.outcomes, ["Weekly doctor Q&A", "Replay recordings"]);

  const plain = parseProgramDescription("Plain legacy description");
  assert.equal(plain.body, "Plain legacy description");
  assert.deepEqual(plain.meta.whoBenefits, []);

  assert.match(readFileSync("src/app/admin/healthcare/programs/create/page.tsx", "utf8"), /ProgramCreateStudio/);
  assert.match(readFileSync("src/app/admin/healthcare/programs/page.tsx", "utf8"), /ProgramsAdminStudio/);
  assert.match(readFileSync("src/app/programs/page.tsx", "utf8"), /PublicProgramsShowcase/);
  assert.match(readFileSync("src/components/programs/group-live-room.tsx", "utf8"), /Doctor Health Tips/);
});
