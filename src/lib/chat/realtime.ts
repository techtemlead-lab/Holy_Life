import { EventEmitter } from "node:events";
import type { ChatSseEvent } from "@/lib/chat/types";

const globalForChat = globalThis as typeof globalThis & {
  __holyLifeLiveChatBus?: EventEmitter;
  __holyLifeChatRateBuckets?: Map<string, number[]>;
};

function getBus(): EventEmitter {
  if (!globalForChat.__holyLifeLiveChatBus) {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(500);
    globalForChat.__holyLifeLiveChatBus = emitter;
  }
  return globalForChat.__holyLifeLiveChatBus;
}

function getRateBuckets(): Map<string, number[]> {
  if (!globalForChat.__holyLifeChatRateBuckets) {
    globalForChat.__holyLifeChatRateBuckets = new Map();
  }
  return globalForChat.__holyLifeChatRateBuckets;
}

const STAFF_CHANNEL = "staff:inbox";
const threadChannel = (threadId: string) => `thread:${threadId}`;

export function publishChatThreadEvent(threadId: string, event: ChatSseEvent): void {
  getBus().emit(threadChannel(threadId), event);
}

export function subscribeChatThread(
  threadId: string,
  listener: (event: ChatSseEvent) => void,
): () => void {
  const bus = getBus();
  const channel = threadChannel(threadId);
  bus.on(channel, listener);
  return () => {
    bus.off(channel, listener);
  };
}

export function publishStaffChatEvent(event: ChatSseEvent): void {
  getBus().emit(STAFF_CHANNEL, event);
}

export function subscribeStaffChat(listener: (event: ChatSseEvent) => void): () => void {
  const bus = getBus();
  bus.on(STAFF_CHANNEL, listener);
  return () => {
    bus.off(STAFF_CHANNEL, listener);
  };
}

export function consumeChatRateLimit(
  key: string,
  maxPerMinute = 20,
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const windowMs = 60_000;
  const buckets = getRateBuckets();

  // Keep memory bounded under heavy traffic
  if (buckets.size > 5000) {
    for (const [entryKey, timestamps] of buckets) {
      const fresh = timestamps.filter((ts) => now - ts < windowMs);
      if (fresh.length === 0) {
        buckets.delete(entryKey);
      } else {
        buckets.set(entryKey, fresh);
      }
    }
  }

  const existing = (buckets.get(key) ?? []).filter((ts) => now - ts < windowMs);
  if (existing.length >= maxPerMinute) {
    const oldest = existing[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    buckets.set(key, existing);
    return { allowed: false, retryAfterSeconds };
  }

  existing.push(now);
  buckets.set(key, existing);
  return { allowed: true, retryAfterSeconds: 0 };
}
