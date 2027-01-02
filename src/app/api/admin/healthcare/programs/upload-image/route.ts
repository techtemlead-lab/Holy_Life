import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import {
  ManagedImageError,
  persistPublicManagedImage,
  readManagedImageSelection,
} from "@/lib/media/managed-image";

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (
      !session ||
      (!session.user.isSuperAdmin && !hasPermission(session.user, "healthcare.wellness.program.manage"))
    ) {
      return NextResponse.json({ ok: false, error: "Program management permission is required." }, { status: 403 });
    }

    const form = await readForm(request);
    const selection = await readManagedImageSelection(form, {
      urlField: "__unusedProgramImageUrl",
      fileField: "file",
    });

    if (selection.action !== "replace") {
      return NextResponse.json(
        { ok: false, error: "Please choose a PNG, JPG, or WEBP image (max 5 MB)." },
        { status: 400 },
      );
    }

    const url = await persistPublicManagedImage(selection.image, "wellness-program");

    await writeAuditLog({
      actorId: session.user.id,
      action: "CREATE",
      department: "HEALTHCARE",
      targetType: "WellnessProgramCoverImage",
      targetId: url,
      metadata: { mimeType: selection.image.mimeType, size: selection.image.data.byteLength },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return NextResponse.json({ ok: true, url });
  } catch (error) {
    console.error("Program cover image upload failed", error);
    if (error instanceof ManagedImageError) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    }
    return NextResponse.json({ ok: false, error: "Image upload failed. Please try again." }, { status: 500 });
  }
}
