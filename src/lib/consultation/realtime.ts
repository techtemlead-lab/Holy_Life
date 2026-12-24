export const MAX_PARTICIPANTS_PER_ROOM = 2;

export type ConsultationRole = "doctor" | "patient";

export type ConsultationMediaState = {
  audioEnabled: boolean;
  videoEnabled: boolean;
  screenSharing: boolean;
};

export type ConsultationPeerInfo = {
  participantId: string;
  userId: string;
  name: string;
  role: ConsultationRole;
  media: ConsultationMediaState;
};

export type ConsultationWaitingPeer = {
  participantId: string;
  userId: string;
  name: string;
  role: ConsultationRole;
};

export type ConsultationSignalEvent =
  | {
      type: "room-joined";
      roomId: string;
      participantId: string;
      peers: ConsultationPeerInfo[];
    }
  | {
      type: "room-full";
      roomId: string;
      message: string;
    }
  | {
      type: "user-joined";
      roomId: string;
      peer: ConsultationPeerInfo;
    }
  | {
      type: "user-left";
      roomId: string;
      participantId: string;
      userId: string;
      role: ConsultationRole;
      name: string;
    }
  | {
      type: "offer";
      roomId: string;
      from: string;
      sdp: unknown;
    }
  | {
      type: "answer";
      roomId: string;
      from: string;
      sdp: unknown;
    }
  | {
      type: "ice-candidate";
      roomId: string;
      from: string;
      candidate: unknown;
    }
  | {
      type: "toggle-media";
      roomId: string;
      from: string;
      audioEnabled: boolean;
      videoEnabled: boolean;
      screenSharing: boolean;
    }
  | {
      type: "request-offer";
      roomId: string;
      from: string;
    }
  | {
      type: "reaction";
      roomId: string;
      from: string;
      emoji: string;
      senderName: string;
    }
  | {
      type: "chat-message";
      roomId: string;
      from: string;
      id: string;
      text: string;
      senderName: string;
      senderRole: ConsultationRole;
      sentAt: string;
    }
  | {
      type: "waiting-room-status";
      roomId: string;
      enabled: boolean;
    }
  | {
      type: "waiting-room-pending";
      roomId: string;
      participantId: string;
      message: string;
    }
  | {
      type: "knock-request";
      roomId: string;
      participant: ConsultationWaitingPeer;
    }
  | {
      type: "waiting-room-rejected";
      roomId: string;
      message: string;
    }
  | {
      type: "recording-status";
      roomId: string;
      from: string;
      isRecording: boolean;
      recorderName: string;
      recorderRole: ConsultationRole;
    };

type RoomParticipantEntry = {
  participantId: string;
  userId: string;
  name: string;
  role: ConsultationRole;
  media: ConsultationMediaState;
  send: (event: ConsultationSignalEvent) => void;
  close: () => void;
  joinedAt: number;
};

type WaitingRoomState = {
  enabled: boolean;
  waiting: Map<string, RoomParticipantEntry>;
};

const globalForConsultation = globalThis as typeof globalThis & {
  __holyLifeConsultationRooms?: Map<string, Map<string, RoomParticipantEntry>>;
  __holyLifeConsultationWaitingRooms?: Map<string, WaitingRoomState>;
};

function getRooms(): Map<string, Map<string, RoomParticipantEntry>> {
  if (!globalForConsultation.__holyLifeConsultationRooms) {
    globalForConsultation.__holyLifeConsultationRooms = new Map();
  }
  return globalForConsultation.__holyLifeConsultationRooms;
}

function getWaitingRooms(): Map<string, WaitingRoomState> {
  if (!globalForConsultation.__holyLifeConsultationWaitingRooms) {
    globalForConsultation.__holyLifeConsultationWaitingRooms = new Map();
  }
  return globalForConsultation.__holyLifeConsultationWaitingRooms;
}

function getOrCreateWaitingState(roomId: string): WaitingRoomState {
  const waitingRooms = getWaitingRooms();
  let state = waitingRooms.get(roomId);
  if (!state) {
    state = { enabled: false, waiting: new Map() };
    waitingRooms.set(roomId, state);
  }
  return state;
}

function toPeerInfo(entry: RoomParticipantEntry): ConsultationPeerInfo {
  return {
    participantId: entry.participantId,
    userId: entry.userId,
    name: entry.name,
    role: entry.role,
    media: { ...entry.media },
  };
}

function toWaitingPeer(entry: RoomParticipantEntry): ConsultationWaitingPeer {
  return {
    participantId: entry.participantId,
    userId: entry.userId,
    name: entry.name,
    role: entry.role,
  };
}

function safeSend(entry: RoomParticipantEntry, event: ConsultationSignalEvent): void {
  try {
    entry.send(event);
  } catch {
    // Ignore delivery failures on closing streams; abort/cancel cleanup will evict the entry.
  }
}

function admitEntryIntoActiveRoom(
  roomId: string,
  room: Map<string, RoomParticipantEntry>,
  entry: RoomParticipantEntry,
): { status: "JOINED"; peers: ConsultationPeerInfo[] } | { status: "ROOM_FULL"; message: string } {
  if (room.size >= MAX_PARTICIPANTS_PER_ROOM) {
    return {
      status: "ROOM_FULL",
      message: "This consultation room already has 2 participants.",
    };
  }

  const existingPeers = Array.from(room.values()).map(toPeerInfo);
  room.set(entry.participantId, entry);

  // Always deliver room-joined to the joining peer FIRST so it records participantId
  // before any existing peer receives user-joined and fires an offer/ICE candidate.
  safeSend(entry, {
    type: "room-joined",
    roomId,
    participantId: entry.participantId,
    peers: existingPeers,
  });

  const newPeerInfo = toPeerInfo(entry);
  for (const existing of room.values()) {
    if (existing.participantId === entry.participantId) continue;
    safeSend(existing, {
      type: "user-joined",
      roomId,
      peer: newPeerInfo,
    });
  }

  return { status: "JOINED", peers: existingPeers };
}

export function joinConsultationRoom(input: {
  roomId: string;
  participantId: string;
  userId: string;
  name: string;
  role: ConsultationRole;
  media: ConsultationMediaState;
  send: (event: ConsultationSignalEvent) => void;
  close: () => void;
}):
  | { status: "JOINED"; peers: ConsultationPeerInfo[] }
  | { status: "WAITING"; message: string }
  | { status: "ROOM_FULL"; message: string } {
  const rooms = getRooms();
  let room = rooms.get(input.roomId);
  if (!room) {
    room = new Map();
    rooms.set(input.roomId, room);
  }

  const waitingState = getWaitingRooms().get(input.roomId);

  // Evict stale waiting entry for the same user if reconnecting
  if (waitingState) {
    for (const [entryId, waitingEntry] of waitingState.waiting) {
      if (waitingEntry.userId === input.userId) {
        waitingState.waiting.delete(entryId);
        try {
          waitingEntry.close();
        } catch {
          // Ignore close errors
        }
      }
    }
  }

  // If the same user refreshes their tab or reconnects, evict their stale session first.
  const staleEntries: RoomParticipantEntry[] = [];
  for (const [entryId, entry] of room) {
    if (entry.userId === input.userId) {
      staleEntries.push(entry);
      room.delete(entryId);
    }
  }

  for (const stale of staleEntries) {
    for (const remaining of room.values()) {
      safeSend(remaining, {
        type: "user-left",
        roomId: input.roomId,
        participantId: stale.participantId,
        userId: stale.userId,
        role: stale.role,
        name: stale.name,
      });
    }
    try {
      stale.close();
    } catch {
      // Ignore close errors on evicted streams
    }
  }

  const newEntry: RoomParticipantEntry = {
    participantId: input.participantId,
    userId: input.userId,
    name: input.name,
    role: input.role,
    media: {
      audioEnabled: Boolean(input.media.audioEnabled),
      videoEnabled: Boolean(input.media.videoEnabled),
      screenSharing: Boolean(input.media.screenSharing),
    },
    send: input.send,
    close: input.close,
    joinedAt: Date.now(),
  };

  // Waiting room gate: only holds patients when host explicitly enabled approval.
  if (waitingState?.enabled && input.role === "patient") {
    const message = "Waiting for the doctor to approve your entry...";
    waitingState.waiting.set(newEntry.participantId, newEntry);
    safeSend(newEntry, {
      type: "waiting-room-pending",
      roomId: input.roomId,
      participantId: newEntry.participantId,
      message,
    });
    const waitingPeer = toWaitingPeer(newEntry);
    for (const active of room.values()) {
      if (active.role === "doctor") {
        safeSend(active, {
          type: "knock-request",
          roomId: input.roomId,
          participant: waitingPeer,
        });
      }
    }
    return { status: "WAITING", message };
  }

  const joinResult = admitEntryIntoActiveRoom(input.roomId, room, newEntry);
  if (joinResult.status === "ROOM_FULL") {
    return joinResult;
  }

  if (waitingState?.enabled) {
    safeSend(newEntry, {
      type: "waiting-room-status",
      roomId: input.roomId,
      enabled: true,
    });
    if (input.role === "doctor") {
      for (const waitingEntry of waitingState.waiting.values()) {
        safeSend(newEntry, {
          type: "knock-request",
          roomId: input.roomId,
          participant: toWaitingPeer(waitingEntry),
        });
      }
    }
  }

  return joinResult;
}

export function leaveConsultationRoom(
  roomId: string,
  participantId: string,
  expectedUserId?: string,
): boolean {
  const waitingState = getWaitingRooms().get(roomId);
  if (waitingState) {
    const waitingEntry = waitingState.waiting.get(participantId);
    if (waitingEntry) {
      if (expectedUserId !== undefined && waitingEntry.userId !== expectedUserId) return false;
      waitingState.waiting.delete(participantId);
      try {
        waitingEntry.close();
      } catch {
        // Ignore close errors
      }
      return true;
    }
  }

  const rooms = getRooms();
  const room = rooms.get(roomId);
  if (!room) return false;

  const entry = room.get(participantId);
  if (!entry) return false;
  if (expectedUserId !== undefined && entry.userId !== expectedUserId) return false;

  // Delete before closing or notifying to guarantee idempotency and prevent recursion.
  room.delete(participantId);

  for (const remaining of room.values()) {
    safeSend(remaining, {
      type: "user-left",
      roomId,
      participantId: entry.participantId,
      userId: entry.userId,
      role: entry.role,
      name: entry.name,
    });
  }

  if (room.size === 0) {
    rooms.delete(roomId);
  }

  try {
    entry.close();
  } catch {
    // Ignore close errors
  }

  return true;
}

export function setConsultationWaitingRoom(
  roomId: string,
  enabled: boolean,
  actorRole: ConsultationRole,
): { ok: true; enabled: boolean } | { ok: false; error: string; status: number } {
  if (actorRole !== "doctor") {
    return { ok: false, error: "Only the doctor can manage the waiting room.", status: 403 };
  }

  const waitingState = getOrCreateWaitingState(roomId);
  waitingState.enabled = enabled;

  const rooms = getRooms();
  let room = rooms.get(roomId);
  if (!room) {
    room = new Map();
    rooms.set(roomId, room);
  }

  for (const active of room.values()) {
    safeSend(active, {
      type: "waiting-room-status",
      roomId,
      enabled,
    });
  }

  // If disabled while patients are waiting, admit them immediately.
  if (!enabled && waitingState.waiting.size > 0) {
    const queued = Array.from(waitingState.waiting.values());
    waitingState.waiting.clear();
    for (const entry of queued) {
      const result = admitEntryIntoActiveRoom(roomId, room, entry);
      if (result.status === "ROOM_FULL") {
        safeSend(entry, {
          type: "room-full",
          roomId,
          message: result.message,
        });
        try {
          entry.close();
        } catch {
          // Ignore close errors
        }
      }
    }
  }

  return { ok: true, enabled };
}

export function admitWaitingParticipant(
  roomId: string,
  targetParticipantId: string,
  actorRole: ConsultationRole,
): { ok: true } | { ok: false; error: string; status: number } {
  if (actorRole !== "doctor") {
    return { ok: false, error: "Only the doctor can admit waiting participants.", status: 403 };
  }

  const waitingState = getWaitingRooms().get(roomId);
  const entry = waitingState?.waiting.get(targetParticipantId);
  if (!waitingState || !entry) {
    return { ok: false, error: "Participant is no longer in the waiting room.", status: 404 };
  }

  const rooms = getRooms();
  let room = rooms.get(roomId);
  if (!room) {
    room = new Map();
    rooms.set(roomId, room);
  }

  waitingState.waiting.delete(targetParticipantId);
  const result = admitEntryIntoActiveRoom(roomId, room, entry);
  if (result.status === "ROOM_FULL") {
    safeSend(entry, {
      type: "room-full",
      roomId,
      message: result.message,
    });
    try {
      entry.close();
    } catch {
      // Ignore close errors
    }
    return { ok: false, error: result.message, status: 409 };
  }

  return { ok: true };
}

export function rejectWaitingParticipant(
  roomId: string,
  targetParticipantId: string,
  actorRole: ConsultationRole,
): { ok: true } | { ok: false; error: string; status: number } {
  if (actorRole !== "doctor") {
    return { ok: false, error: "Only the doctor can manage the waiting room.", status: 403 };
  }

  const waitingState = getWaitingRooms().get(roomId);
  const entry = waitingState?.waiting.get(targetParticipantId);
  if (!waitingState || !entry) {
    return { ok: false, error: "Participant is no longer in the waiting room.", status: 404 };
  }

  waitingState.waiting.delete(targetParticipantId);
  safeSend(entry, {
    type: "waiting-room-rejected",
    roomId,
    message: "The doctor declined this request to join right now.",
  });
  try {
    entry.close();
  } catch {
    // Ignore close errors
  }
  return { ok: true };
}

export function relayConsultationSignal(input: {
  roomId: string;
  fromParticipantId: string;
  userId: string;
  event:
    | { type: "offer"; sdp: unknown }
    | { type: "answer"; sdp: unknown }
    | { type: "ice-candidate"; candidate: unknown }
    | { type: "request-offer" }
    | { type: "reaction"; emoji: string; senderName: string }
    | {
        type: "chat-message";
        id: string;
        text: string;
        senderName: string;
        senderRole: ConsultationRole;
        sentAt: string;
      }
    | {
        type: "recording-status";
        isRecording: boolean;
        recorderName: string;
        recorderRole: ConsultationRole;
      };
}): { ok: true; delivered: number } | { ok: false; error: string; status: number } {
  const room = getRooms().get(input.roomId);
  if (!room) {
    return { ok: false, error: "Participant is not active in this room.", status: 409 };
  }

  const sender = room.get(input.fromParticipantId);
  if (!sender || sender.userId !== input.userId) {
    return { ok: false, error: "Participant is not active in this room.", status: 409 };
  }

  let delivered = 0;
  for (const target of room.values()) {
    if (target.participantId === input.fromParticipantId) continue;
    safeSend(target, {
      ...input.event,
      roomId: input.roomId,
      from: input.fromParticipantId,
    });
    delivered += 1;
  }

  return { ok: true, delivered };
}

export function updateConsultationMedia(input: {
  roomId: string;
  fromParticipantId: string;
  userId: string;
  media: Partial<ConsultationMediaState>;
}): { ok: true } | { ok: false; error: string; status: number } {
  const room = getRooms().get(input.roomId);
  if (!room) {
    return { ok: false, error: "Participant is not active in this room.", status: 409 };
  }

  const sender = room.get(input.fromParticipantId);
  if (!sender || sender.userId !== input.userId) {
    return { ok: false, error: "Participant is not active in this room.", status: 409 };
  }

  if (typeof input.media.audioEnabled === "boolean") {
    sender.media.audioEnabled = input.media.audioEnabled;
  }
  if (typeof input.media.videoEnabled === "boolean") {
    sender.media.videoEnabled = input.media.videoEnabled;
  }
  if (typeof input.media.screenSharing === "boolean") {
    sender.media.screenSharing = input.media.screenSharing;
  }

  for (const target of room.values()) {
    if (target.participantId === input.fromParticipantId) continue;
    safeSend(target, {
      type: "toggle-media",
      roomId: input.roomId,
      from: input.fromParticipantId,
      audioEnabled: sender.media.audioEnabled,
      videoEnabled: sender.media.videoEnabled,
      screenSharing: sender.media.screenSharing,
    });
  }

  return { ok: true };
}

export function getConsultationRealtimeStats(): {
  activeRooms: number;
  activeParticipants: number;
} {
  const rooms = getRooms();
  let activeParticipants = 0;
  for (const room of rooms.values()) {
    activeParticipants += room.size;
  }
  return {
    activeRooms: rooms.size,
    activeParticipants,
  };
}

export function resetConsultationRoomsForTest(): void {
  getRooms().clear();
  getWaitingRooms().clear();
}
