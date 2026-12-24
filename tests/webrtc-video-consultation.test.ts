import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
  admitWaitingParticipant,
  getConsultationRealtimeStats,
  joinConsultationRoom,
  leaveConsultationRoom,
  MAX_PARTICIPANTS_PER_ROOM,
  rejectWaitingParticipant,
  relayConsultationSignal,
  resetConsultationRoomsForTest,
  setConsultationWaitingRoom,
  updateConsultationMedia,
  type ConsultationSignalEvent,
} from "../src/lib/consultation/realtime";
import {
  optimizeOpusSdp,
  VIDEO_EFFECT_PRESETS,
} from "../src/lib/consultation/video-effects";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

test("in-memory consultation signaling hub enforces 1-on-1 rooms, reconnect eviction, relay ownership, and cleanup", () => {
  resetConsultationRoomsForTest();
  assert.equal(MAX_PARTICIPANTS_PER_ROOM, 2);

  const docEvents: ConsultationSignalEvent[] = [];
  const patEvents: ConsultationSignalEvent[] = [];
  const docReconnectEvents: ConsultationSignalEvent[] = [];
  let docClosed = false;
  let patClosed = false;

  const docJoin = joinConsultationRoom({
    roomId: "room-1",
    participantId: "p-doc-1",
    userId: "user-doc",
    name: "Dr. Sadia Rahman",
    role: "doctor",
    media: { audioEnabled: true, videoEnabled: true, screenSharing: false },
    send: (e) => docEvents.push(e),
    close: () => {
      docClosed = true;
    },
  });
  assert.equal(docJoin.status, "JOINED");
  assert.deepEqual(docJoin.peers, []);
  assert.equal(docEvents[0]?.type, "room-joined");
  assert.deepEqual(getConsultationRealtimeStats(), { activeRooms: 1, activeParticipants: 1 });

  const patJoin = joinConsultationRoom({
    roomId: "room-1",
    participantId: "p-pat-1",
    userId: "user-pat",
    name: "Demo Member",
    role: "patient",
    media: { audioEnabled: true, videoEnabled: false, screenSharing: false },
    send: (e) => patEvents.push(e),
    close: () => {
      patClosed = true;
    },
  });
  assert.equal(patJoin.status, "JOINED");
  assert.equal(patJoin.peers.length, 1);
  assert.equal(patJoin.peers[0]?.participantId, "p-doc-1");
  assert.equal(patEvents[0]?.type, "room-joined");
  assert.equal(docEvents[1]?.type, "user-joined");
  assert.equal(docEvents.length, 2);
  assert.deepEqual(getConsultationRealtimeStats(), { activeRooms: 1, activeParticipants: 2 });

  // 3rd distinct user must be rejected with ROOM_FULL
  const thirdJoin = joinConsultationRoom({
    roomId: "room-1",
    participantId: "p-intruder",
    userId: "user-other",
    name: "Other User",
    role: "patient",
    media: { audioEnabled: true, videoEnabled: true, screenSharing: false },
    send: () => undefined,
    close: () => undefined,
  });
  assert.equal(thirdJoin.status, "ROOM_FULL");
  assert.deepEqual(getConsultationRealtimeStats(), { activeRooms: 1, activeParticipants: 2 });

  // Spoofed userId cannot relay signals or toggle media
  const spoofRelay = relayConsultationSignal({
    roomId: "room-1",
    fromParticipantId: "p-doc-1",
    userId: "user-pat",
    event: { type: "offer", sdp: { type: "offer", sdp: "fake" } },
  });
  assert.equal(spoofRelay.ok, false);
  assert.equal(spoofRelay.status, 409);

  const spoofMedia = updateConsultationMedia({
    roomId: "room-1",
    fromParticipantId: "p-doc-1",
    userId: "user-pat",
    media: { audioEnabled: false },
  });
  assert.equal(spoofMedia.ok, false);
  assert.equal(spoofMedia.status, 409);

  // Valid offer / answer / ice / toggle-media relay strictly to the other peer
  const offerRes = relayConsultationSignal({
    roomId: "room-1",
    fromParticipantId: "p-doc-1",
    userId: "user-doc",
    event: { type: "offer", sdp: { type: "offer", sdp: "v=0" } },
  });
  assert.deepEqual(offerRes, { ok: true, delivered: 1 });
  assert.equal(patEvents.at(-1)?.type, "offer");

  const answerRes = relayConsultationSignal({
    roomId: "room-1",
    fromParticipantId: "p-pat-1",
    userId: "user-pat",
    event: { type: "answer", sdp: { type: "answer", sdp: "v=0" } },
  });
  assert.deepEqual(answerRes, { ok: true, delivered: 1 });
  assert.equal(docEvents.at(-1)?.type, "answer");

  const iceRes = relayConsultationSignal({
    roomId: "room-1",
    fromParticipantId: "p-doc-1",
    userId: "user-doc",
    event: { type: "ice-candidate", candidate: { candidate: "cand:1" } },
  });
  assert.deepEqual(iceRes, { ok: true, delivered: 1 });
  assert.equal(patEvents.at(-1)?.type, "ice-candidate");

  const reqOfferRes = relayConsultationSignal({
    roomId: "room-1",
    fromParticipantId: "p-pat-1",
    userId: "user-pat",
    event: { type: "request-offer" },
  });
  assert.deepEqual(reqOfferRes, { ok: true, delivered: 1 });
  assert.equal(docEvents.at(-1)?.type, "request-offer");

  const reactionRes = relayConsultationSignal({
    roomId: "room-1",
    fromParticipantId: "p-pat-1",
    userId: "user-pat",
    event: { type: "reaction", emoji: "👍", senderName: "Demo Member" },
  });
  assert.deepEqual(reactionRes, { ok: true, delivered: 1 });
  assert.equal(docEvents.at(-1)?.type, "reaction");

  const chatRes = relayConsultationSignal({
    roomId: "room-1",
    fromParticipantId: "p-doc-1",
    userId: "user-doc",
    event: {
      type: "chat-message",
      id: "m-1",
      text: "Please upload your latest BP report.",
      senderName: "Dr. Sadia Rahman",
      senderRole: "doctor",
      sentAt: "2026-12-24T11:00:00.000Z",
    },
  });
  assert.deepEqual(chatRes, { ok: true, delivered: 1 });
  assert.equal(patEvents.at(-1)?.type, "chat-message");

  const mediaRes = updateConsultationMedia({
    roomId: "room-1",
    fromParticipantId: "p-pat-1",
    userId: "user-pat",
    media: { videoEnabled: true, screenSharing: true },
  });
  assert.deepEqual(mediaRes, { ok: true });
  const docLast = docEvents.at(-1);
  assert.equal(docLast?.type, "toggle-media");
  if (docLast?.type === "toggle-media") {
    assert.equal(docLast.audioEnabled, true);
    assert.equal(docLast.videoEnabled, true);
    assert.equal(docLast.screenSharing, true);
  }

  // Same user refreshing tab evicts stale connection without triggering ROOM_FULL
  const docRejoin = joinConsultationRoom({
    roomId: "room-1",
    participantId: "p-doc-2",
    userId: "user-doc",
    name: "Dr. Sadia Rahman",
    role: "doctor",
    media: { audioEnabled: true, videoEnabled: true, screenSharing: false },
    send: (e) => docReconnectEvents.push(e),
    close: () => undefined,
  });
  assert.equal(docRejoin.status, "JOINED");
  assert.equal(docClosed, true);
  assert.equal(patClosed, false);
  assert.equal(docRejoin.peers[0]?.participantId, "p-pat-1");
  assert.ok(patEvents.some((e) => e.type === "user-left" && e.participantId === "p-doc-1"));
  assert.ok(patEvents.some((e) => e.type === "user-joined" && e.peer.participantId === "p-doc-2"));

  // Leaving with wrong userId is rejected; valid leave notifies remaining peer and cleans empty room
  assert.equal(leaveConsultationRoom("room-1", "p-pat-1", "user-doc"), false);
  assert.equal(leaveConsultationRoom("room-1", "p-pat-1", "user-pat"), true);
  assert.equal(patClosed, true);
  assert.equal(docReconnectEvents.at(-1)?.type, "user-left");
  assert.deepEqual(getConsultationRealtimeStats(), { activeRooms: 1, activeParticipants: 1 });

  assert.equal(leaveConsultationRoom("room-1", "p-doc-2", "user-doc"), true);
  assert.deepEqual(getConsultationRealtimeStats(), { activeRooms: 0, activeParticipants: 0 });
});

test("waiting room gates patient entry when enabled by doctor and supports admit/reject", () => {
  resetConsultationRoomsForTest();
  const docEvents: ConsultationSignalEvent[] = [];
  const patEvents: ConsultationSignalEvent[] = [];
  let patClosed = false;

  // Only doctor can enable waiting room
  assert.equal(setConsultationWaitingRoom("room-wr", true, "patient").ok, false);
  assert.deepEqual(setConsultationWaitingRoom("room-wr", true, "doctor"), { ok: true, enabled: true });

  const docJoin = joinConsultationRoom({
    roomId: "room-wr",
    participantId: "p-doc",
    userId: "u-doc",
    name: "Dr. Kawsar",
    role: "doctor",
    media: { audioEnabled: true, videoEnabled: true, screenSharing: false },
    send: (e) => docEvents.push(e),
    close: () => undefined,
  });
  assert.equal(docJoin.status, "JOINED");

  const patWait = joinConsultationRoom({
    roomId: "room-wr",
    participantId: "p-pat",
    userId: "u-pat",
    name: "Patient A",
    role: "patient",
    media: { audioEnabled: true, videoEnabled: true, screenSharing: false },
    send: (e) => patEvents.push(e),
    close: () => {
      patClosed = true;
    },
  });
  assert.equal(patWait.status, "WAITING");
  assert.equal(patEvents[0]?.type, "waiting-room-pending");
  assert.ok(docEvents.some((e) => e.type === "knock-request" && e.participant.participantId === "p-pat"));

  // Patient cannot self-admit
  assert.equal(admitWaitingParticipant("room-wr", "p-pat", "patient").ok, false);
  assert.deepEqual(admitWaitingParticipant("room-wr", "p-pat", "doctor"), { ok: true });
  assert.ok(patEvents.some((e) => e.type === "room-joined"));
  assert.ok(docEvents.some((e) => e.type === "user-joined" && e.peer.participantId === "p-pat"));

  // Reject flow closes waiting entry cleanly
  assert.equal(leaveConsultationRoom("room-wr", "p-pat", "u-pat"), true);
  patClosed = false;
  const patWait2 = joinConsultationRoom({
    roomId: "room-wr",
    participantId: "p-pat-2",
    userId: "u-pat",
    name: "Patient A",
    role: "patient",
    media: { audioEnabled: true, videoEnabled: true, screenSharing: false },
    send: (e) => patEvents.push(e),
    close: () => {
      patClosed = true;
    },
  });
  assert.equal(patWait2.status, "WAITING");
  assert.deepEqual(rejectWaitingParticipant("room-wr", "p-pat-2", "doctor"), { ok: true });
  assert.equal(patClosed, true);
  assert.ok(patEvents.some((e) => e.type === "waiting-room-rejected"));
});

test("video effects catalog and Opus SDP voice tuning work safely", () => {
  assert.ok(VIDEO_EFFECT_PRESETS.some((p) => p.id === "puppy-ears"));
  assert.ok(VIDEO_EFFECT_PRESETS.some((p) => p.id === "underwater"));
  assert.ok(VIDEO_EFFECT_PRESETS.some((p) => p.id === "karaoke-mic"));
  assert.ok(VIDEO_EFFECT_PRESETS.some((p) => p.id === "soft-blur"));

  const sampleSdp = [
    "v=0",
    "m=audio 9 UDP/TLS/RTP/SAVPF 111",
    "a=rtpmap:111 opus/48000/2",
    "a=fmtp:111 minptime=10;stereo=0",
  ].join("\r\n");
  const optimized = optimizeOpusSdp(sampleSdp);
  assert.match(optimized, /useinbandfec=1/);
  assert.match(optimized, /usedtx=1/);
  assert.match(optimized, /minptime=10/);

  const noFmtpSdp = ["v=0", "a=rtpmap:111 opus/48000/2"].join("\n");
  assert.match(optimizeOpusSdp(noFmtpSdp), /a=fmtp:111 minptime=10;useinbandfec=1;usedtx=1/);
});

test("built-in Next.js consultation SSE stream and signal routes enforce auth and CSRF guards", () => {
  assert.equal(existsSync(join(process.cwd(), "signaling-server")), false);

  const streamRoute = read("src/app/api/consultation/[roomId]/stream/route.ts");
  assert.match(streamRoute, /getCurrentSession\(\)/);
  assert.match(streamRoute, /authorizeConsultationRoom\(roomId,\s*session\.user\)/);
  assert.match(streamRoute, /text\/event-stream/);
  assert.match(streamRoute, /X-Accel-Buffering/);
  assert.match(streamRoute, /room-full/);
  assert.match(streamRoute, /leaveConsultationRoom/);

  const signalRoute = read("src/app/api/consultation/[roomId]/signal/route.ts");
  assert.match(signalRoute, /assertSameOrigin\(request\)/);
  assert.match(signalRoute, /getCurrentSession\(\)/);
  assert.match(signalRoute, /authorizeConsultationRoom\(roomId,\s*session\.user\)/);
  assert.match(signalRoute, /no-store/);
  for (const type of [
    "offer",
    "answer",
    "ice-candidate",
    "toggle-media",
    "request-offer",
    "reaction",
    "chat-message",
    "set-waiting-room",
    "admit-participant",
    "reject-participant",
    "leave-room",
  ]) {
    assert.match(signalRoute, new RegExp(`case "${type}"`), `Missing signal case: ${type}`);
  }
});

test("next.config.ts enables camera/mic/display-capture and wss connections cleanly", () => {
  const nextConfig = read("next.config.ts");
  assert.match(nextConfig, /camera=\(self\)/);
  assert.match(nextConfig, /microphone=\(self\)/);
  assert.match(nextConfig, /display-capture=\(self\)/);
  assert.match(nextConfig, /connect-src 'self' https: wss:/);
});

test("ICE config defaults to Google STUN and reads optional TURN env vars", () => {
  const ice = read("src/lib/consultation/ice-config.ts");
  assert.match(ice, /stun:stun\.l\.google\.com:19302/);
  assert.match(ice, /NEXT_PUBLIC_TURN_URL/);
  assert.match(ice, /NEXT_PUBLIC_TURN_USERNAME/);
  assert.match(ice, /NEXT_PUBLIC_TURN_CREDENTIAL/);
  assert.doesNotMatch(ice, /NEXT_PUBLIC_SIGNALING_URL/);
});

test("consultation route strictly authorizes assigned doctor or patient", () => {
  const access = read("src/lib/consultation/access.ts");
  assert.match(access, /appointment\.doctor\.userId === user\.id/);
  assert.match(access, /appointment\.userId === user\.id/);
  assert.match(access, /appointment\.patient\.userId === user\.id/);
  assert.doesNotMatch(access, /SIGNALING_SHARED_SECRET/);
  assert.match(access, /FORBIDDEN/);

  const page = read("src/app/consultation/[roomId]/page.tsx");
  assert.match(page, /getCurrentSession\(\)/);
  assert.match(page, /authorizeConsultationRoom\(roomId,\s*session\.user\)/);
  assert.match(page, /WebRtcVideoRoom/);
});

test("WebRtcVideoRoom uses built-in EventSource + POST signaling, raw WebRTC, mobile safety, and cleanup", () => {
  const ui = read("src/components/consultation/webrtc-video-room.tsx");
  assert.doesNotMatch(ui, /socket\.io-client/);
  for (const required of [
    "EventSource",
    "/api/consultation/",
    "RTCPeerConnection",
    "addTransceiver",
    "getTransceivers",
    "sendrecv",
    "preservePendingIce",
    "enqueueSignal",
    "createDataChannel",
    "ondatachannel",
    "request-offer",
    "rollback",
    "Retry connection",
    "swappedView",
    "setPointerCapture",
    "requestPictureInPicture",
    "noiseSuppression",
    "QuickHD",
    "End-to-end encrypted",
    "AudioWaveformAvatar",
    "CallSideDrawer",
    "FloatingReactionsOverlay",
    "remoteMedia.screenSharing",
    "onunmute",
    "Connected with",
    "remoteAudioRef",
    "remoteAudioStreamRef",
    "playRemoteAudio",
    "audioPlaybackBlocked",
    "AnalyserNode",
    "getUserMedia",
    "audio: true,",
    "Allow Camera & Mic",
    "enumerateDevices",
    "getDisplayMedia",
    "replaceTrack",
    "playsInline",
    "muted",
    "NotAllowedError",
    "NotFoundError",
    "facingMode",
    "leave-room",
    "room-full",
    "pagehide",
    "Waiting",
    "Connecting",
    "Connected",
    "Reconnecting",
    "Ended",
    "End Call",
  ]) {
    assert.match(ui, new RegExp(required), `Missing WebRTC UI requirement: ${required}`);
  }
});

test("doctor and patient appointment views link directly to built-in consultation rooms", () => {
  const surfaces = [
    "src/app/admin/healthcare/appointments/[appointmentId]/page.tsx",
    "src/components/clinical/appointments-workspace.tsx",
    "src/components/appointments/dashboard-appointment-list.tsx",
    "src/app/dashboard/healthcare/appointments/[view]/page.tsx",
  ];
  for (const path of surfaces) {
    assert.match(read(path), /\/consultation\/\$\{/, `Missing /consultation/ link in ${path}`);
  }
});
