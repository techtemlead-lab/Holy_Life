export const MAX_GROUP_CALL_PARTICIPANTS = 50;
export const DEFAULT_GROUP_CALL_PARTICIPANTS = 50;

export type GroupCallRole = "host" | "member";

export type GroupCallMediaState = {
  audioEnabled: boolean;
  videoEnabled: boolean;
  screenSharing: boolean;
  handRaised: boolean;
};

export type GroupCallPeerInfo = {
  participantId: string;
  userId: string;
  name: string;
  role: GroupCallRole;
  media: GroupCallMediaState;
  joinedAt: number;
};

export type GroupCallSignalEvent =
  | {
      type: "room-joined";
      roomCode: string;
      participantId: string;
      role: GroupCallRole;
      peers: GroupCallPeerInfo[];
    }
  | {
      type: "room-full";
      roomCode: string;
      message: string;
    }
  | {
      type: "peer-joined";
      roomCode: string;
      peer: GroupCallPeerInfo;
    }
  | {
      type: "peer-left";
      roomCode: string;
      participantId: string;
      userId: string;
      name: string;
      role: GroupCallRole;
    }
  | {
      type: "offer";
      roomCode: string;
      from: string;
      sdp: unknown;
    }
  | {
      type: "answer";
      roomCode: string;
      from: string;
      sdp: unknown;
    }
  | {
      type: "ice-candidate";
      roomCode: string;
      from: string;
      candidate: unknown;
    }
  | {
      type: "media-updated";
      roomCode: string;
      from: string;
      media: GroupCallMediaState;
    }
  | {
      type: "hand-updated";
      roomCode: string;
      from: string;
      handRaised: boolean;
      name: string;
    }
  | {
      type: "chat-message";
      roomCode: string;
      id: string;
      from: string;
      senderName: string;
      senderRole: GroupCallRole;
      text: string;
      sentAt: string;
    }
  | {
      type: "health-tip";
      roomCode: string;
      id: string;
      from: string;
      authorName: string;
      category: string;
      text: string;
      sentAt: string;
    }
  | {
      type: "reaction";
      roomCode: string;
      from: string;
      senderName: string;
      emoji: string;
    }
  | {
      type: "host-mute-all";
      roomCode: string;
      byName: string;
    }
  | {
      type: "host-kicked";
      roomCode: string;
      message: string;
    }
  | {
      type: "session-ended";
      roomCode: string;
      byName: string;
    };

type GroupParticipantEntry = {
  participantId: string;
  userId: string;
  name: string;
  role: GroupCallRole;
  media: GroupCallMediaState;
  joinedAt: number;
  send: (event: GroupCallSignalEvent) => void;
  close: () => void;
};

const globalForGroupCalls = globalThis as typeof globalThis & {
  __holyLifeProgramGroupRooms?: Map<string, Map<string, GroupParticipantEntry>>;
};

function getRooms(): Map<string, Map<string, GroupParticipantEntry>> {
  if (!globalForGroupCalls.__holyLifeProgramGroupRooms) {
    globalForGroupCalls.__holyLifeProgramGroupRooms = new Map();
  }
  return globalForGroupCalls.__holyLifeProgramGroupRooms;
}

function toPeerInfo(entry: GroupParticipantEntry): GroupCallPeerInfo {
  return {
    participantId: entry.participantId,
    userId: entry.userId,
    name: entry.name,
    role: entry.role,
    media: { ...entry.media },
    joinedAt: entry.joinedAt,
  };
}

function safeSend(entry: GroupParticipantEntry, event: GroupCallSignalEvent): void {
  try {
    entry.send(event);
  } catch {
    // Closing stream will clean up the entry cleanly via abort/cancel.
  }
}

export function getGroupRoomParticipantCount(roomCode: string): number {
  return getRooms().get(roomCode)?.size ?? 0;
}

export function getAllGroupRoomCounts(): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const [roomCode, room] of getRooms()) {
    counts[roomCode] = room.size;
  }
  return counts;
}

export function joinGroupCallRoom(input: {
  roomCode: string;
  participantId: string;
  userId: string;
  name: string;
  role: GroupCallRole;
  maxParticipants?: number;
  media: GroupCallMediaState;
  send: (event: GroupCallSignalEvent) => void;
  close: () => void;
}):
  | { status: "JOINED"; peers: GroupCallPeerInfo[] }
  | { status: "ROOM_FULL"; message: string } {
  const rooms = getRooms();
  let room = rooms.get(input.roomCode);
  if (!room) {
    room = new Map();
    rooms.set(input.roomCode, room);
  }

  // Evict stale tabs from the same user first so refreshing works smoothly.
  const staleEntries: GroupParticipantEntry[] = [];
  for (const [id, entry] of room) {
    if (entry.userId === input.userId) {
      staleEntries.push(entry);
      room.delete(id);
    }
  }
  for (const stale of staleEntries) {
    for (const other of room.values()) {
      safeSend(other, {
        type: "peer-left",
        roomCode: input.roomCode,
        participantId: stale.participantId,
        userId: stale.userId,
        name: stale.name,
        role: stale.role,
      });
    }
    try {
      stale.close();
    } catch {
      // ignore close error
    }
  }

  const cap = Math.max(
    2,
    Math.min(MAX_GROUP_CALL_PARTICIPANTS, input.maxParticipants ?? DEFAULT_GROUP_CALL_PARTICIPANTS),
  );
  if (room.size >= cap && input.role !== "host") {
    return {
      status: "ROOM_FULL",
      message: `This live session has reached its capacity of ${cap} participants.`,
    };
  }

  const newEntry: GroupParticipantEntry = {
    participantId: input.participantId,
    userId: input.userId,
    name: input.name,
    role: input.role,
    media: {
      audioEnabled: Boolean(input.media.audioEnabled),
      videoEnabled: Boolean(input.media.videoEnabled),
      screenSharing: Boolean(input.media.screenSharing),
      handRaised: Boolean(input.media.handRaised),
    },
    joinedAt: Date.now(),
    send: input.send,
    close: input.close,
  };

  const existingPeers = Array.from(room.values()).map(toPeerInfo);
  room.set(newEntry.participantId, newEntry);

  // Send room-joined to the joining peer FIRST so it tracks its participantId before offers arrive.
  safeSend(newEntry, {
    type: "room-joined",
    roomCode: input.roomCode,
    participantId: newEntry.participantId,
    role: newEntry.role,
    peers: existingPeers,
  });

  const peerInfo = toPeerInfo(newEntry);
  for (const other of room.values()) {
    if (other.participantId === newEntry.participantId) continue;
    safeSend(other, {
      type: "peer-joined",
      roomCode: input.roomCode,
      peer: peerInfo,
    });
  }

  return { status: "JOINED", peers: existingPeers };
}

export function leaveGroupCallRoom(
  roomCode: string,
  participantId: string,
  expectedUserId?: string,
): boolean {
  const rooms = getRooms();
  const room = rooms.get(roomCode);
  if (!room) return false;

  const entry = room.get(participantId);
  if (!entry) return false;
  if (expectedUserId && entry.userId !== expectedUserId) return false;

  room.delete(participantId);
  for (const remaining of room.values()) {
    safeSend(remaining, {
      type: "peer-left",
      roomCode,
      participantId: entry.participantId,
      userId: entry.userId,
      name: entry.name,
      role: entry.role,
    });
  }

  if (room.size === 0) {
    rooms.delete(roomCode);
  }

  try {
    entry.close();
  } catch {
    // ignore
  }
  return true;
}

export function sendTargetedGroupSignal(input: {
  roomCode: string;
  fromParticipantId: string;
  toParticipantId: string;
  userId: string;
  event:
    | { type: "offer"; sdp: unknown }
    | { type: "answer"; sdp: unknown }
    | { type: "ice-candidate"; candidate: unknown };
}): { ok: true } | { ok: false; error: string; status: number } {
  const room = getRooms().get(input.roomCode);
  if (!room) return { ok: false, error: "Room is not active.", status: 409 };

  const sender = room.get(input.fromParticipantId);
  if (!sender || sender.userId !== input.userId) {
    return { ok: false, error: "Participant is not active in this room.", status: 409 };
  }

  const target = room.get(input.toParticipantId);
  if (!target) {
    return { ok: false, error: "Target participant has left the room.", status: 404 };
  }

  safeSend(target, {
    ...input.event,
    roomCode: input.roomCode,
    from: input.fromParticipantId,
  });
  return { ok: true };
}

export function broadcastGroupSignal(input: {
  roomCode: string;
  fromParticipantId: string;
  userId: string;
  includeSelf?: boolean;
  event:
    | { type: "reaction"; emoji: string; senderName: string }
    | {
        type: "chat-message";
        id: string;
        text: string;
        senderName: string;
        senderRole: GroupCallRole;
        sentAt: string;
      }
    | {
        type: "health-tip";
        id: string;
        category: string;
        text: string;
        authorName: string;
        sentAt: string;
      };
}): { ok: true; delivered: number } | { ok: false; error: string; status: number } {
  const room = getRooms().get(input.roomCode);
  if (!room) return { ok: false, error: "Room is not active.", status: 409 };

  const sender = room.get(input.fromParticipantId);
  if (!sender || sender.userId !== input.userId) {
    return { ok: false, error: "Participant is not active in this room.", status: 409 };
  }

  let delivered = 0;
  for (const target of room.values()) {
    if (!input.includeSelf && target.participantId === input.fromParticipantId) continue;
    safeSend(target, {
      ...input.event,
      roomCode: input.roomCode,
      from: input.fromParticipantId,
    });
    delivered += 1;
  }
  return { ok: true, delivered };
}

export function updateGroupParticipantMedia(input: {
  roomCode: string;
  fromParticipantId: string;
  userId: string;
  media: Partial<GroupCallMediaState>;
}): { ok: true } | { ok: false; error: string; status: number } {
  const room = getRooms().get(input.roomCode);
  if (!room) return { ok: false, error: "Room is not active.", status: 409 };

  const sender = room.get(input.fromParticipantId);
  if (!sender || sender.userId !== input.userId) {
    return { ok: false, error: "Participant is not active in this room.", status: 409 };
  }

  if (typeof input.media.audioEnabled === "boolean") sender.media.audioEnabled = input.media.audioEnabled;
  if (typeof input.media.videoEnabled === "boolean") sender.media.videoEnabled = input.media.videoEnabled;
  if (typeof input.media.screenSharing === "boolean") sender.media.screenSharing = input.media.screenSharing;
  if (typeof input.media.handRaised === "boolean") sender.media.handRaised = input.media.handRaised;

  for (const target of room.values()) {
    if (target.participantId === input.fromParticipantId) continue;
    safeSend(target, {
      type: "media-updated",
      roomCode: input.roomCode,
      from: input.fromParticipantId,
      media: { ...sender.media },
    });
    if (typeof input.media.handRaised === "boolean") {
      safeSend(target, {
        type: "hand-updated",
        roomCode: input.roomCode,
        from: input.fromParticipantId,
        handRaised: sender.media.handRaised,
        name: sender.name,
      });
    }
  }
  return { ok: true };
}

export function hostMuteAllMembers(input: {
  roomCode: string;
  hostParticipantId: string;
  hostUserId: string;
}): { ok: true; mutedCount: number } | { ok: false; error: string; status: number } {
  const room = getRooms().get(input.roomCode);
  if (!room) return { ok: false, error: "Room is not active.", status: 409 };

  const host = room.get(input.hostParticipantId);
  if (!host || host.userId !== input.hostUserId || host.role !== "host") {
    return { ok: false, error: "Only the host can mute all participants.", status: 403 };
  }

  let mutedCount = 0;
  for (const target of room.values()) {
    if (target.participantId === host.participantId || target.role === "host") continue;
    target.media.audioEnabled = false;
    safeSend(target, {
      type: "host-mute-all",
      roomCode: input.roomCode,
      byName: host.name,
    });
    mutedCount += 1;
  }

  // Sync updated media state so every tile shows muted icon immediately.
  for (const target of room.values()) {
    if (target.role === "host") continue;
    for (const observer of room.values()) {
      if (observer.participantId === target.participantId) continue;
      safeSend(observer, {
        type: "media-updated",
        roomCode: input.roomCode,
        from: target.participantId,
        media: { ...target.media },
      });
    }
  }

  return { ok: true, mutedCount };
}

export function hostKickMember(input: {
  roomCode: string;
  hostParticipantId: string;
  hostUserId: string;
  targetParticipantId: string;
}): { ok: true } | { ok: false; error: string; status: number } {
  const room = getRooms().get(input.roomCode);
  if (!room) return { ok: false, error: "Room is not active.", status: 409 };

  const host = room.get(input.hostParticipantId);
  if (!host || host.userId !== input.hostUserId || host.role !== "host") {
    return { ok: false, error: "Only the host can remove participants.", status: 403 };
  }

  const target = room.get(input.targetParticipantId);
  if (!target) return { ok: false, error: "Participant is no longer in this room.", status: 404 };
  if (target.role === "host") return { ok: false, error: "You cannot remove another host.", status: 400 };

  safeSend(target, {
    type: "host-kicked",
    roomCode: input.roomCode,
    message: `${host.name} removed you from this live session.`,
  });
  leaveGroupCallRoom(input.roomCode, target.participantId);
  return { ok: true };
}

export function broadcastGroupSessionEnded(roomCode: string, byName: string): void {
  const rooms = getRooms();
  const room = rooms.get(roomCode);
  if (!room) return;
  const entries = Array.from(room.values());
  rooms.delete(roomCode);
  for (const entry of entries) {
    safeSend(entry, { type: "session-ended", roomCode, byName });
    try {
      entry.close();
    } catch {
      // ignore
    }
  }
}

export function resetGroupCallRoomsForTest(): void {
  getRooms().clear();
}
