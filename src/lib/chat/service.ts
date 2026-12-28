import type { NextRequest, NextResponse } from "next/server";
import { appOrigin } from "@/lib/auth/config";
import { createOpaqueToken, hashOpaqueToken } from "@/lib/auth/crypto";
import {
  getCurrentSession,
  hasPermission,
  isAdminUser,
  type AuthenticatedUser,
} from "@/lib/auth/session";
import { createDashboardNotification } from "@/lib/dashboard/notifications";
import { db } from "@/lib/db";
import {
  publishChatThreadEvent,
  publishStaffChatEvent,
} from "@/lib/chat/realtime";
import {
  CHAT_GUEST_COOKIE_NAME,
  generateChatCode,
  normalizeChatDepartment,
  previewChatMessage,
  type ChatStatusValue,
  type SerializedChatMessage,
  type SerializedChatThread,
} from "@/lib/chat/types";
import type { LiveChatMessage, LiveChatStatus, LiveChatThread } from "@/generated/prisma/client";

type ThreadWithAssignee = LiveChatThread & {
  assignedStaff?: { id: string; name: string } | null;
};

export const LIVE_CHAT_PERMISSIONS = [
  "system.messaging.campaign.view",
  "system.messaging.campaign.send",
  "system.notifications.notification.manage",
  "healthcare.appointments.appointment.view",
] as const;

export function canAccessLiveChatDesk(user: AuthenticatedUser): boolean {
  if (user.isSuperAdmin) return true;
  return LIVE_CHAT_PERMISSIONS.some((perm) => hasPermission(user, perm));
}

export function serializeChatMessage(row: LiveChatMessage): SerializedChatMessage {
  return {
    id: row.id,
    threadId: row.threadId,
    senderType: row.senderType,
    senderUserId: row.senderUserId,
    senderName: row.senderName,
    body: row.body,
    attachmentUrl: row.attachmentUrl,
    readByCustomerAt: row.readByCustomerAt ? row.readByCustomerAt.toISOString() : null,
    readByStaffAt: row.readByStaffAt ? row.readByStaffAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

export function serializeChatThread(row: ThreadWithAssignee): SerializedChatThread {
  return {
    id: row.id,
    code: row.code,
    userId: row.userId,
    isGuest: !row.userId,
    visitorName: row.visitorName,
    visitorPhone: row.visitorPhone,
    visitorEmail: row.visitorEmail,
    visitorIp: row.visitorIp,
    visitorUserAgent: row.visitorUserAgent,
    department: row.department,
    subject: row.subject,
    status: row.status,
    assignedStaffId: row.assignedStaffId,
    assignedStaffName: row.assignedStaff?.name ?? null,
    customerUnreadCount: row.customerUnreadCount,
    staffUnreadCount: row.staffUnreadCount,
    lastMessagePreview: row.lastMessagePreview,
    lastMessageAt: row.lastMessageAt.toISOString(),
    closedAt: row.closedAt ? row.closedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export type ChatVisitorContext = {
  user: AuthenticatedUser | null;
  guestTokenHash: string | null;
  rawGuestToken: string | null;
};

export async function resolveChatVisitor(request: NextRequest): Promise<ChatVisitorContext> {
  const session = await getCurrentSession().catch(() => null);
  const rawGuestToken = request.cookies.get(CHAT_GUEST_COOKIE_NAME)?.value?.trim() || null;
  const guestTokenHash = rawGuestToken ? hashOpaqueToken(rawGuestToken) : null;
  // Admin / Super Admin sessions using the public chat widget should act as guest visitors
  // so they enter a visitor name instead of appearing as the Super Admin account.
  const memberUser =
    session?.user && !session.user.isSuperAdmin && !isAdminUser(session.user)
      ? session.user
      : null;
  return {
    user: memberUser,
    guestTokenHash,
    rawGuestToken,
  };
}

export function createGuestChatToken(): { rawToken: string; tokenHash: string } {
  const rawToken = createOpaqueToken();
  return { rawToken, tokenHash: hashOpaqueToken(rawToken) };
}

export function setGuestChatCookie(response: NextResponse, rawToken: string): void {
  response.cookies.set(CHAT_GUEST_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: new URL(appOrigin()).protocol === "https:",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

function visitorOwnershipWhere(user: AuthenticatedUser | null, guestTokenHash: string | null) {
  const clauses: Array<{ userId: string } | { guestTokenHash: string }> = [];
  if (user) clauses.push({ userId: user.id });
  if (guestTokenHash) clauses.push({ guestTokenHash });
  return clauses.length > 0 ? { OR: clauses } : null;
}

export async function assertVisitorOwnsThread(
  threadId: string,
  user: AuthenticatedUser | null,
  guestTokenHash: string | null,
): Promise<ThreadWithAssignee | null> {
  const owner = visitorOwnershipWhere(user, guestTokenHash);
  if (!owner) return null;
  return db.liveChatThread.findFirst({
    where: {
      id: threadId,
      ...owner,
    },
    include: { assignedStaff: { select: { id: true, name: true } } },
  });
}

export async function getVisitorChatSession(input: {
  user: AuthenticatedUser | null;
  guestTokenHash: string | null;
  threadId?: string | null;
}): Promise<{
  threads: SerializedChatThread[];
  activeThread: SerializedChatThread | null;
  messages: SerializedChatMessage[];
  unreadTotal: number;
}> {
  const owner = visitorOwnershipWhere(input.user, input.guestTokenHash);
  if (!owner) {
    return { threads: [], activeThread: null, messages: [], unreadTotal: 0 };
  }

  // If a guest subsequently logged in, attach their guest chat to their member account
  if (input.user && input.guestTokenHash) {
    await db.liveChatThread
      .updateMany({
        where: { guestTokenHash: input.guestTokenHash, userId: null },
        data: { userId: input.user.id },
      })
      .catch(() => undefined);
  }

  const threads = await db.liveChatThread.findMany({
    where: owner,
    orderBy: { lastMessageAt: "desc" },
    take: 15,
    include: { assignedStaff: { select: { id: true, name: true } } },
  });

  const active =
    (input.threadId ? threads.find((t) => t.id === input.threadId) : null) ??
    threads.find((t) => t.status !== "CLOSED") ??
    threads[0] ??
    null;

  const messages = active
    ? await db.liveChatMessage.findMany({
        where: { threadId: active.id },
        orderBy: { createdAt: "asc" },
        take: 100,
      })
    : [];

  const unreadTotal = threads.reduce((sum, t) => sum + t.customerUnreadCount, 0);

  return {
    threads: threads.map(serializeChatThread),
    activeThread: active ? serializeChatThread(active) : null,
    messages: messages.map(serializeChatMessage),
    unreadTotal,
  };
}

async function notifySupportStaffOfLiveChat(thread: ThreadWithAssignee, messageText: string) {
  try {
    const staffRecipients = await db.user.findMany({
      where: {
        status: "ACTIVE",
        OR: [
          { isSuperAdmin: true },
          {
            roles: {
              some: {
                role: {
                  status: "ACTIVE",
                  isAdminRole: true,
                },
              },
            },
          },
        ],
      },
      select: { id: true },
      take: 12,
    });

    const ipSuffix = thread.visitorIp ? ` · IP: ${thread.visitorIp}` : "";
    await Promise.allSettled(
      staffRecipients.map((recipient) =>
        createDashboardNotification({
          userId: recipient.id,
          kind: "INFO",
          department: "SYSTEM",
          dedupeKey: `live-chat:${thread.id}:${thread.staffUnreadCount}`,
          title: `Live chat: ${thread.visitorName} (${thread.code})`,
          message: `${previewChatMessage(messageText, false) || "New live chat message received."}${ipSuffix}`,
          href: `/admin/messages/live-chat?threadId=${encodeURIComponent(thread.id)}`,
        }),
      ),
    );
  } catch (error) {
    console.error("Live chat staff notification failed", error);
  }
}

export async function startVisitorChatThread(input: {
  user: AuthenticatedUser | null;
  guestTokenHash: string | null;
  visitorName: string;
  visitorPhone?: string | null;
  visitorEmail?: string | null;
  visitorIp?: string | null;
  visitorUserAgent?: string | null;
  department?: string | null;
  subject?: string | null;
  body: string;
  attachmentUrl?: string | null;
}): Promise<{ thread: SerializedChatThread; message: SerializedChatMessage; messages: SerializedChatMessage[] }> {
  const now = new Date();
  const department = normalizeChatDepartment(input.department);
  const preview = previewChatMessage(input.body, Boolean(input.attachmentUrl));
  const senderType = input.user ? "CUSTOMER" : "GUEST";

  const created = await db.liveChatThread.create({
    data: {
      code: generateChatCode(),
      userId: input.user?.id ?? null,
      // Only attach unique guestTokenHash on the thread if not already used by another thread
      guestTokenHash: input.user ? null : input.guestTokenHash,
      visitorName: input.user?.name || input.visitorName,
      visitorPhone: input.visitorPhone ?? input.user?.phone ?? null,
      visitorEmail: input.visitorEmail ?? input.user?.email ?? null,
      visitorIp: input.visitorIp?.trim().slice(0, 64) || null,
      visitorUserAgent: input.visitorUserAgent?.trim().slice(0, 300) || null,
      department,
      subject: input.subject?.trim().slice(0, 120) || null,
      status: "OPEN",
      customerUnreadCount: 0,
      staffUnreadCount: 1,
      lastMessagePreview: preview,
      lastMessageAt: now,
    },
    include: { assignedStaff: { select: { id: true, name: true } } },
  });

  const userMessage = await db.liveChatMessage.create({
    data: {
      threadId: created.id,
      senderType,
      senderUserId: input.user?.id ?? null,
      senderName: created.visitorName,
      body: input.body,
      attachmentUrl: input.attachmentUrl ?? null,
      readByCustomerAt: now,
    },
  });

  const welcomeMessage = await db.liveChatMessage.create({
    data: {
      threadId: created.id,
      senderType: "SYSTEM",
      senderName: "Holy Life Support",
      body: "Thank you for reaching out! A support specialist will reply to you here in real time shortly.",
      readByCustomerAt: now,
      readByStaffAt: now,
    },
  });

  const serializedThread = serializeChatThread(created);
  const serializedMsg = serializeChatMessage(userMessage);
  const serializedWelcome = serializeChatMessage(welcomeMessage);

  publishChatThreadEvent(created.id, {
    type: "message",
    threadId: created.id,
    message: serializedMsg,
    thread: serializedThread,
  });
  publishStaffChatEvent({
    type: "message",
    threadId: created.id,
    message: serializedMsg,
    thread: serializedThread,
  });

  void notifySupportStaffOfLiveChat(created, input.body);

  return {
    thread: serializedThread,
    message: serializedMsg,
    messages: [serializedMsg, serializedWelcome],
  };
}

export async function sendVisitorMessage(input: {
  threadId: string;
  user: AuthenticatedUser | null;
  guestTokenHash: string | null;
  visitorIp?: string | null;
  body: string;
  attachmentUrl?: string | null;
}): Promise<{ thread: SerializedChatThread; message: SerializedChatMessage }> {
  const thread = await assertVisitorOwnsThread(input.threadId, input.user, input.guestTokenHash);
  if (!thread) {
    throw new Error("Conversation not found.");
  }
  if (thread.status === "CLOSED") {
    throw new Error("This conversation is closed. Start a new chat.");
  }

  const now = new Date();
  const preview = previewChatMessage(input.body, Boolean(input.attachmentUrl));
  const senderType = input.user ? "CUSTOMER" : "GUEST";
  const nextStatus: LiveChatStatus = thread.status === "RESOLVED" ? "OPEN" : thread.status;

  const [message, updatedThread] = await db.$transaction([
    db.liveChatMessage.create({
      data: {
        threadId: thread.id,
        senderType,
        senderUserId: input.user?.id ?? null,
        senderName: input.user?.name || thread.visitorName,
        body: input.body,
        attachmentUrl: input.attachmentUrl ?? null,
        readByCustomerAt: now,
      },
    }),
    db.liveChatThread.update({
      where: { id: thread.id },
      data: {
        status: nextStatus,
        staffUnreadCount: { increment: 1 },
        lastMessagePreview: preview,
        lastMessageAt: now,
        ...(thread.visitorIp ? {} : { visitorIp: input.visitorIp?.trim().slice(0, 64) || null }),
      },
      include: { assignedStaff: { select: { id: true, name: true } } },
    }),
  ]);

  const serializedThread = serializeChatThread(updatedThread);
  const serializedMsg = serializeChatMessage(message);

  publishChatThreadEvent(thread.id, {
    type: "message",
    threadId: thread.id,
    message: serializedMsg,
    thread: serializedThread,
  });
  publishStaffChatEvent({
    type: "message",
    threadId: thread.id,
    message: serializedMsg,
    thread: serializedThread,
  });

  if (updatedThread.staffUnreadCount === 1 || updatedThread.staffUnreadCount % 5 === 0) {
    void notifySupportStaffOfLiveChat(updatedThread, input.body);
  }

  return { thread: serializedThread, message: serializedMsg };
}

export async function markThreadReadByCustomer(input: {
  threadId: string;
  user: AuthenticatedUser | null;
  guestTokenHash: string | null;
}): Promise<boolean> {
  const thread = await assertVisitorOwnsThread(input.threadId, input.user, input.guestTokenHash);
  if (!thread) return false;
  const now = new Date();
  await db.$transaction([
    db.liveChatMessage.updateMany({
      where: {
        threadId: thread.id,
        senderType: "STAFF",
        readByCustomerAt: null,
      },
      data: { readByCustomerAt: now },
    }),
    db.liveChatThread.update({
      where: { id: thread.id },
      data: { customerUnreadCount: 0 },
    }),
  ]);
  const event = {
    type: "read" as const,
    threadId: thread.id,
    by: "customer" as const,
    readAt: now.toISOString(),
  };
  publishChatThreadEvent(thread.id, event);
  publishStaffChatEvent(event);
  return true;
}

export async function listStaffChatThreads(input: {
  status?: string | null;
  department?: string | null;
  q?: string | null;
}) {
  const statusFilter =
    input.status && ["OPEN", "ASSIGNED", "RESOLVED", "CLOSED"].includes(input.status.toUpperCase())
      ? (input.status.toUpperCase() as LiveChatStatus)
      : undefined;
  const deptFilter =
    input.department && input.department !== "ALL"
      ? normalizeChatDepartment(input.department)
      : undefined;
  const search = input.q?.trim();

  const where = {
    ...(statusFilter ? { status: statusFilter } : {}),
    ...(deptFilter ? { department: deptFilter } : {}),
    ...(search
      ? {
          OR: [
            { code: { contains: search, mode: "insensitive" as const } },
            { visitorName: { contains: search, mode: "insensitive" as const } },
            { visitorPhone: { contains: search, mode: "insensitive" as const } },
            { visitorEmail: { contains: search, mode: "insensitive" as const } },
            { lastMessagePreview: { contains: search, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };

  const [threads, groupedCounts, unreadAgg, staffAgents] = await Promise.all([
    db.liveChatThread.findMany({
      where,
      orderBy: [{ lastMessageAt: "desc" }],
      take: 80,
      include: { assignedStaff: { select: { id: true, name: true } } },
    }),
    db.liveChatThread.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
    db.liveChatThread.aggregate({
      _sum: { staffUnreadCount: true },
    }),
    db.user.findMany({
      where: {
        status: "ACTIVE",
        OR: [
          { isSuperAdmin: true },
          { roles: { some: { role: { status: "ACTIVE", isAdminRole: true } } } },
        ],
      },
      select: { id: true, name: true, isSuperAdmin: true },
      orderBy: { name: "asc" },
      take: 40,
    }),
  ]);

  const counts = {
    ALL: 0,
    OPEN: 0,
    ASSIGNED: 0,
    RESOLVED: 0,
    CLOSED: 0,
  };
  for (const row of groupedCounts) {
    counts[row.status] = row._count._all;
    counts.ALL += row._count._all;
  }

  return {
    threads: threads.map(serializeChatThread),
    counts,
    unreadTotal: unreadAgg._sum.staffUnreadCount ?? 0,
    staffAgents,
  };
}

export async function getStaffChatThreadDetail(threadId: string) {
  const thread = await db.liveChatThread.findUnique({
    where: { id: threadId },
    include: { assignedStaff: { select: { id: true, name: true } } },
  });
  if (!thread) return null;

  const [messages, customerStats] = await Promise.all([
    db.liveChatMessage.findMany({
      where: { threadId },
      orderBy: { createdAt: "asc" },
      take: 150,
    }),
    thread.userId
      ? Promise.all([
          db.appointment.count({ where: { userId: thread.userId } }),
          db.commerceOrder.count({ where: { userId: thread.userId } }),
          db.patientProfile.findUnique({
            where: { userId: thread.userId },
            select: { id: true, patientCode: true },
          }),
        ]).then(([appointmentsCount, ordersCount, patient]) => ({
          appointmentsCount,
          ordersCount,
          patientId: patient?.id ?? null,
          patientCode: patient?.patientCode ?? null,
        }))
      : Promise.resolve(null),
  ]);

  return {
    thread: serializeChatThread(thread),
    messages: messages.map(serializeChatMessage),
    customerStats,
  };
}

export async function sendStaffReply(input: {
  threadId: string;
  staffUser: AuthenticatedUser;
  body: string;
  attachmentUrl?: string | null;
}): Promise<{ thread: SerializedChatThread; message: SerializedChatMessage }> {
  const thread = await db.liveChatThread.findUnique({
    where: { id: input.threadId },
    include: { assignedStaff: { select: { id: true, name: true } } },
  });
  if (!thread) throw new Error("Conversation not found.");

  const now = new Date();
  const preview = previewChatMessage(input.body, Boolean(input.attachmentUrl));
  const nextStatus: LiveChatStatus =
    thread.status === "OPEN" || thread.status === "RESOLVED" ? "ASSIGNED" : thread.status;

  const [message, updatedThread] = await db.$transaction([
    db.liveChatMessage.create({
      data: {
        threadId: thread.id,
        senderType: "STAFF",
        senderUserId: input.staffUser.id,
        senderName: input.staffUser.name,
        body: input.body,
        attachmentUrl: input.attachmentUrl ?? null,
        readByStaffAt: now,
      },
    }),
    db.liveChatThread.update({
      where: { id: thread.id },
      data: {
        status: nextStatus,
        assignedStaffId: thread.assignedStaffId ?? input.staffUser.id,
        staffUnreadCount: 0,
        customerUnreadCount: { increment: 1 },
        lastMessagePreview: preview,
        lastMessageAt: now,
        closedAt: nextStatus === "CLOSED" ? thread.closedAt : null,
      },
      include: { assignedStaff: { select: { id: true, name: true } } },
    }),
  ]);

  const serializedThread = serializeChatThread(updatedThread);
  const serializedMsg = serializeChatMessage(message);

  publishChatThreadEvent(thread.id, {
    type: "message",
    threadId: thread.id,
    message: serializedMsg,
    thread: serializedThread,
  });
  publishStaffChatEvent({
    type: "message",
    threadId: thread.id,
    message: serializedMsg,
    thread: serializedThread,
  });

  if (thread.userId) {
    void createDashboardNotification({
      userId: thread.userId,
      kind: "INFO",
      department: "SYSTEM",
      dedupeKey: `live-chat-reply:${message.id}`,
      title: `New reply from ${input.staffUser.name}`,
      message: preview,
      href: `/dashboard/chat?threadId=${encodeURIComponent(thread.id)}`,
    }).catch(() => undefined);
  }

  return { thread: serializedThread, message: serializedMsg };
}

export async function updateStaffChatThread(input: {
  threadId: string;
  staffUser: AuthenticatedUser;
  status?: ChatStatusValue;
  assignedStaffId?: string | null;
}): Promise<{ thread: SerializedChatThread; systemMessage: SerializedChatMessage | null }> {
  const thread = await db.liveChatThread.findUnique({
    where: { id: input.threadId },
    include: { assignedStaff: { select: { id: true, name: true } } },
  });
  if (!thread) throw new Error("Conversation not found.");

  const now = new Date();
  const nextStatus = input.status ?? thread.status;
  const nextAssignedStaffId =
    input.assignedStaffId !== undefined ? input.assignedStaffId || null : thread.assignedStaffId;

  const updated = await db.liveChatThread.update({
    where: { id: thread.id },
    data: {
      status: nextStatus,
      assignedStaffId: nextAssignedStaffId,
      closedAt: nextStatus === "CLOSED" ? now : null,
      updatedAt: now,
    },
    include: { assignedStaff: { select: { id: true, name: true } } },
  });

  let systemMessage: SerializedChatMessage | null = null;
  if (input.status && input.status !== thread.status) {
    const labelMap: Record<ChatStatusValue, string> = {
      OPEN: "reopened",
      ASSIGNED: "assigned to support",
      RESOLVED: "marked as resolved",
      CLOSED: "closed",
    };
    const row = await db.liveChatMessage.create({
      data: {
        threadId: thread.id,
        senderType: "SYSTEM",
        senderName: "System",
        body: `Conversation ${labelMap[input.status]} by ${input.staffUser.name}.`,
        readByStaffAt: now,
      },
    });
    systemMessage = serializeChatMessage(row);
  }

  const serializedThread = serializeChatThread(updated);
  const event = {
    type: "status" as const,
    threadId: thread.id,
    status: serializedThread.status,
    thread: serializedThread,
  };
  publishChatThreadEvent(thread.id, event);
  publishStaffChatEvent(event);
  if (systemMessage) {
    publishChatThreadEvent(thread.id, {
      type: "message",
      threadId: thread.id,
      message: systemMessage,
      thread: serializedThread,
    });
    publishStaffChatEvent({
      type: "message",
      threadId: thread.id,
      message: systemMessage,
      thread: serializedThread,
    });
  }

  return { thread: serializedThread, systemMessage };
}

export async function markThreadReadByStaff(threadId: string): Promise<boolean> {
  const existing = await db.liveChatThread.findUnique({
    where: { id: threadId },
    select: { id: true },
  });
  if (!existing) return false;
  const now = new Date();
  await db.$transaction([
    db.liveChatMessage.updateMany({
      where: {
        threadId,
        senderType: { in: ["CUSTOMER", "GUEST"] },
        readByStaffAt: null,
      },
      data: { readByStaffAt: now },
    }),
    db.liveChatThread.update({
      where: { id: threadId },
      data: { staffUnreadCount: 0 },
    }),
  ]);
  const event = {
    type: "read" as const,
    threadId,
    by: "staff" as const,
    readAt: now.toISOString(),
  };
  publishChatThreadEvent(threadId, event);
  publishStaffChatEvent(event);
  return true;
}
