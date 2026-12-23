import { NextRequest, NextResponse } from "next/server";
import { getActiveIpBlock } from "@/lib/auth/ip-guard";
import { assertSameOrigin, clientIp, userAgent } from "@/lib/auth/request";
import { consumeChatRateLimit } from "@/lib/chat/realtime";
import {
  createGuestChatToken,
  getVisitorChatSession,
  resolveChatVisitor,
  setGuestChatCookie,
  startVisitorChatThread,
} from "@/lib/chat/service";
import {
  sanitizeChatAttachmentUrl,
  sanitizeChatBody,
  sanitizeVisitorName,
} from "@/lib/chat/types";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const visitor = await resolveChatVisitor(request);
    const threadId = request.nextUrl.searchParams.get("threadId");
    const data = await getVisitorChatSession({
      user: visitor.user,
      guestTokenHash: visitor.guestTokenHash,
      threadId,
    });
    return NextResponse.json({
      ok: true,
      ...data,
      visitor: visitor.user
        ? {
            kind: "member",
            name: visitor.user.name,
            email: visitor.user.email,
            phone: visitor.user.phone,
          }
        : { kind: "guest" },
    });
  } catch (error) {
    console.error("Live chat session GET failed", error);
    return NextResponse.json({ error: "Could not load chat session." }, { status: 500 });
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    assertSameOrigin(request);
    const ip = clientIp(request);
    const activeBlock = await getActiveIpBlock(ip);
    if (activeBlock.blocked) {
      return NextResponse.json({ error: "Your IP is temporarily blocked." }, { status: 429 });
    }

    const rate = consumeChatRateLimit(`chat-start:${ip ?? "anon"}`, 8);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Too many chat requests. Try again in ${rate.retryAfterSeconds}s.` },
        { status: 429 },
      );
    }

    const visitor = await resolveChatVisitor(request);
    const bodyJson = (await request.json().catch(() => null)) as {
      visitorName?: unknown;
      visitorPhone?: unknown;
      visitorEmail?: unknown;
      department?: unknown;
      subject?: unknown;
      body?: unknown;
      attachmentUrl?: unknown;
    } | null;

    if (!bodyJson || typeof bodyJson !== "object") {
      return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
    }

    const messageBody = sanitizeChatBody(bodyJson.body);
    const attachmentUrl = sanitizeChatAttachmentUrl(bodyJson.attachmentUrl);
    if (!messageBody && !attachmentUrl) {
      return NextResponse.json({ error: "Enter a message or attach an image." }, { status: 400 });
    }

    const visitorName = visitor.user?.name || sanitizeVisitorName(bodyJson.visitorName);
    if (!visitorName || visitorName.length < 2) {
      return NextResponse.json({ error: "Enter your name to start chatting." }, { status: 400 });
    }

    const visitorPhone =
      typeof bodyJson.visitorPhone === "string"
        ? bodyJson.visitorPhone.trim().slice(0, 24) || null
        : visitor.user?.phone ?? null;
    const visitorEmail =
      typeof bodyJson.visitorEmail === "string"
        ? bodyJson.visitorEmail.trim().slice(0, 160) || null
        : visitor.user?.email ?? null;
    const subject =
      typeof bodyJson.subject === "string" ? bodyJson.subject.trim().slice(0, 120) || null : null;

    let rawNewGuestToken: string | null = null;
    let effectiveGuestTokenHash = visitor.guestTokenHash;
    if (!visitor.user) {
      // Create a fresh unique token hash per guest thread when needed
      const fresh = createGuestChatToken();
      rawNewGuestToken = fresh.rawToken;
      effectiveGuestTokenHash = fresh.tokenHash;
    }

    const started = await startVisitorChatThread({
      user: visitor.user,
      guestTokenHash: effectiveGuestTokenHash,
      visitorName,
      visitorPhone,
      visitorEmail,
      visitorIp: ip,
      visitorUserAgent: userAgent(request),
      department: typeof bodyJson.department === "string" ? bodyJson.department : "GENERAL",
      subject,
      body: messageBody,
      attachmentUrl,
    });

    const response = NextResponse.json({
      ok: true,
      thread: started.thread,
      messages: started.messages,
    });
    if (rawNewGuestToken) {
      setGuestChatCookie(response, rawNewGuestToken);
    }
    return response;
  } catch (error) {
    console.error("Live chat session POST failed", error);
    const message = error instanceof Error ? error.message : "Could not start live chat.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
