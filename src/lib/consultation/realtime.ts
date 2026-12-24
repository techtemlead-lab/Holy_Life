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

const globalForConsultation = globalThis as typeof globalThis & {
  __holyLifeConsultationRooms?: Map<string, Map<string, RoomParticipantEntry>>;
};

function getRooms(): Map<string, Map<string, RoomParticipantEntry>> {
  if (!globalForConsultation.__holyLifeConsultationRooms) {
    globalForConsultation.__holyLifeConsultationRooms = new Map();
  }
  return globalForConsultation.__holyLifeConsultationRooms;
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

function safeSend(entry: RoomParticipantEntry, event: ConsultationSignalEvent): void {
  try {
    entry.send(event);
  } catch {
    // Ignore delivery failures on closing streams; abort/cancel cleanup will evict the entry.
  }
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
  | { status: "ROOM_FULL"; message: string } {
  const rooms = getRooms();
  let room = rooms.get(input.roomId);
  if (!room) {
    room = new Map();
    rooms.set(input.roomId, room);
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

  if (room.size >= MAX_PARTICIPANTS_PER_ROOM) {
    return {
      status: "ROOM_FULL",
      message: "This consultation room already has 2 participants.",
    };
  }

  const existingPeers = Array.from(room.values()).map(toPeerInfo);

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

  room.set(input.participantId, newEntry);

  // Always deliver room-joined to the joining peer FIRST so it records participantId
  // before any existing peer receives user-joined and fires an offer/ICE candidate.
  safeSend(newEntry, {
    type: "room-joined",
    roomId: input.roomId,
    participantId: input.participantId,
    peers: existingPeers,
  });

  const newPeerInfo = toPeerInfo(newEntry);
  for (const existing of room.values()) {
    if (existing.participantId === input.participantId) continue;
    safeSend(existing, {
      type: "user-joined",
      roomId: input.roomId,
      peer: newPeerInfo,
    });
  }

  return { status: "JOINED", peers: existingPeers };
}

export function leaveConsultationRoom(
  roomId: string,
  participantId: string,
  expectedUserId?: string,
): boolean {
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

export function relayConsultationSignal(input: {
  roomId: string;
  fromParticipantId: string;
  userId: string;
  event:
    | { type: "offer"; sdp: unknown }
    | { type: "answer"; sdp: unknown }
    | { type: "ice-candidate"; candidate: unknown }
    | { type: "request-offer" };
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
  const rooms = getRooms();
  rooms.clear();
}
