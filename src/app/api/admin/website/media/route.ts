import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin, readForm } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { cmsRedirect, formInt, formString } from "@/lib/cms/api";
import { db } from "@/lib/db";
import { ManagedImageError, persistPublicManagedImage, readManagedImageSelection } from "@/lib/media/managed-image";

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || !hasPermission(session.user, "website.cms.content.create")) return cmsRedirect(request, "/admin/website/media", "error", "Website create permission is required.");
    const form = await readForm(request);
    const name = formString(form, "name", 120);
    const rawUrl = formString(form, "url", 2000);
    const altText = formString(form, "altText", 180);
    const fileEntry = form.get("mediaFile");
    const hasFile = Boolean(fileEntry && typeof fileEntry !== "string" && fileEntry.size > 0);
    if (!name || !altText) return cmsRedirect(request, "/admin/website/media", "error", "Name and alt text are required.");
    if (rawUrl && hasFile) return cmsRedirect(request, "/admin/website/media", "error", "Use either Media URL or Upload photo, not both.");
    if (!rawUrl && !hasFile) return cmsRedirect(request, "/admin/website/media", "error", "Enter an HTTPS media URL or upload an image.");

    let url = rawUrl;
    let mimeType = formString(form, "mimeType", 80) || null;
    let provider = "REMOTE_URL";
    if (hasFile) {
      const selection = await readManagedImageSelection(form, { urlField: "__unusedMediaUrl", fileField: "mediaFile" });
      if (selection.action !== "replace") return cmsRedirect(request, "/admin/website/media", "error", "Choose a valid image file.");
      url = await persistPublicManagedImage(selection.image, "website-media");
      mimeType = selection.image.mimeType;
      provider = "DATABASE_UPLOAD";
    } else if (!rawUrl.startsWith("https://")) {
      return cmsRedirect(request, "/admin/website/media", "error", "Media URL must use HTTPS.");
    }

    await db.websiteMedia.create({ data: { name, url, altText, mimeType, width: formInt(form, "width", 0) || null, height: formInt(form, "height", 0) || null, provider, createdById: session.user.id } });
    return cmsRedirect(request, "/admin/website/media", "success", hasFile ? "Image uploaded to the media library." : "Media URL added.");
  } catch (error) {
    console.error("Website media creation failed", error);
    if (error instanceof ManagedImageError) return cmsRedirect(request, "/admin/website/media", "error", error.message);
    return cmsRedirect(request, "/admin/website/media", "error", "Media could not be added.");
  }
}
