import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { DEFAULT_SITE_CONTENT, SITE_CONTENT_SECTION_KEYS } from "@/lib/cms/site-content";
import {
  getWebsiteContent,
  resetWebsiteContent,
  saveWebsiteContent,
} from "@/lib/cms/site-content-service";

export async function GET(): Promise<NextResponse> {
  const session = await getCurrentSession();
  if (!session || !hasPermission(session.user, "website.cms.content.view")) {
    return NextResponse.json({ error: "Permission denied." }, { status: 403 });
  }
  const content = await getWebsiteContent();
  return NextResponse.json({ ok: true, content, defaults: DEFAULT_SITE_CONTENT });
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || !hasPermission(session.user, "website.cms.content.edit")) {
      return NextResponse.json({ error: "Website edit permission is required." }, { status: 403 });
    }

    const body = (await request.json().catch(() => null)) as {
      action?: string;
      section?: string;
      data?: unknown;
    } | null;

    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
    }

    const action = body.action ?? "save";
    const section = typeof body.section === "string" ? body.section.trim() : undefined;
    if (section && section !== "all" && !(SITE_CONTENT_SECTION_KEYS as readonly string[]).includes(section)) {
      return NextResponse.json({ error: "Unknown website content section." }, { status: 400 });
    }

    let content;
    let message: string;
    if (action === "reset-all") {
      content = await resetWebsiteContent("all");
      message = "All website texts and images were reset to defaults.";
    } else if (action === "reset-section") {
      if (!section || section === "all") {
        return NextResponse.json({ error: "Select a section to reset." }, { status: 400 });
      }
      content = await resetWebsiteContent(section);
      message = "Section restored to default values.";
    } else if (action === "save") {
      content = await saveWebsiteContent({ section, data: body.data });
      message = "Changes saved and published live.";
    } else {
      return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
    }

    await writeAuditLog({
      actorId: session.user.id,
      action: "UPDATE",
      department: "WEBSITE",
      targetType: "WebsiteContent",
      targetId: section ?? "all",
      metadata: { action, section: section ?? "all" },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return NextResponse.json({ ok: true, content, message });
  } catch (error) {
    console.error("Website customizer update failed", error);
    const message = error instanceof Error ? error.message : "Could not save website content.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
