import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import {
  ManagedImageError,
  persistPublicManagedImage,
  readManagedImageSelection,
} from "@/lib/media/managed-image";

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || !hasPermission(session.user, "website.cms.content.edit")) {
      return NextResponse.json({ error: "Website edit permission is required." }, { status: 403 });
    }

    const form = await readForm(request);
    const label = String(form.get("label") ?? "Website image").trim().slice(0, 120) || "Website image";
    const selection = await readManagedImageSelection(form, {
      urlField: "__unusedCustomizerUrl",
      fileField: "file",
    });

    if (selection.action !== "replace") {
      return NextResponse.json({ error: "Select a PNG, JPG, or WEBP image file (max 5 MB)." }, { status: 400 });
    }

    const url = await persistPublicManagedImage(selection.image, "website-customizer");

    const existingMedia = await db.websiteMedia.findFirst({
      where: { url },
      select: { id: true },
    });
    if (!existingMedia) {
      await db.websiteMedia.create({
        data: {
          name: label,
          url,
          altText: label,
          mimeType: selection.image.mimeType,
          provider: "DATABASE_UPLOAD",
          createdById: session.user.id,
        },
      });
    }

    await writeAuditLog({
      actorId: session.user.id,
      action: "CREATE",
      department: "WEBSITE",
      targetType: "WebsiteMedia",
      targetId: url,
      metadata: { source: "website-customizer", label, mimeType: selection.image.mimeType },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return NextResponse.json({ ok: true, url, name: label });
  } catch (error) {
    console.error("Website customizer image upload failed", error);
    if (error instanceof ManagedImageError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ error: "Image upload failed. Please try again." }, { status: 500 });
  }
}
