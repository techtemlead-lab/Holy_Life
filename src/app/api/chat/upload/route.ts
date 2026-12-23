import { NextRequest, NextResponse } from "next/server";
import { getActiveIpBlock } from "@/lib/auth/ip-guard";
import { assertSameOrigin, clientIp, readForm } from "@/lib/auth/request";
import { consumeChatRateLimit } from "@/lib/chat/realtime";
import {
  ManagedImageError,
  persistPublicManagedImage,
  readManagedImageSelection,
} from "@/lib/media/managed-image";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    assertSameOrigin(request);
    const ip = clientIp(request);
    const activeBlock = await getActiveIpBlock(ip);
    if (activeBlock.blocked) {
      return NextResponse.json({ error: "Your IP is temporarily blocked." }, { status: 429 });
    }

    const rate = consumeChatRateLimit(`chat-upload:${ip ?? "anon"}`, 10);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Upload limit reached. Try again in ${rate.retryAfterSeconds}s.` },
        { status: 429 },
      );
    }

    const form = await readForm(request);
    const selection = await readManagedImageSelection(form, {
      urlField: "__unusedChatUploadUrl",
      fileField: "file",
      maxBytes: 3 * 1024 * 1024,
    });
    if (selection.action !== "replace") {
      return NextResponse.json({ error: "Choose a PNG, JPG, or WEBP image (max 3 MB)." }, { status: 400 });
    }

    const url = await persistPublicManagedImage(selection.image, "live-chat");
    return NextResponse.json({ ok: true, url });
  } catch (error) {
    if (error instanceof ManagedImageError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("Live chat upload failed", error);
    return NextResponse.json({ error: "Image upload failed." }, { status: 500 });
  }
}
