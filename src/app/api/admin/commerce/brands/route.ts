import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { commerceRedirect } from "@/lib/commerce/api";
import { optionalText, requiredText, slugify } from "@/lib/commerce/validation";
import { db } from "@/lib/db";
import { ManagedImageError, persistPublicManagedImage, readManagedImageSelection } from "@/lib/media/managed-image";

export async function POST(request: NextRequest): Promise<NextResponse> {
  const dataPath = "/admin/commerce/products/brands";
  const addPath = "/admin/commerce/products/brands/create";
  const wantsJson = request.headers.get("accept")?.includes("application/json") ?? false;
  const respondError = (message: string, status: number) =>
    wantsJson
      ? NextResponse.json({ ok: false, error: message }, { status })
      : commerceRedirect(request, addPath, "error", message);

  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || !hasPermission(session.user, "commerce.catalog.category.manage")) {
      return respondError("Category permission is required.", session ? 403 : 401);
    }
    const form = await readForm(request);
    const name = requiredText(form, "name", 100);
    const slug = slugify(optionalText(form, "slug", 100) || name);
    if (!slug) return respondError("A valid slug is required.", 400);
    const imageSelection = await readManagedImageSelection(form, { urlField: "logoUrl", fileField: "logoFile" });
    const logoUrl = imageSelection.action === "replace" ? await persistPublicManagedImage(imageSelection.image, "product-brand") : null;
    const brand = await db.productBrand.create({ data: { name, nameBn: optionalText(form, "nameBn", 100), slug, description: optionalText(form, "description", 500), descriptionBn: optionalText(form, "descriptionBn", 500), logoUrl } });
    await writeAuditLog({ actorId: session.user.id, action: "CREATE", department: "COMMERCE", targetType: "ProductBrand", targetId: brand.id, metadata: { name, slug }, ipAddress: clientIp(request), userAgent: userAgent(request) });
    if (wantsJson) {
      return NextResponse.json(
        { ok: true, brand: { id: brand.id, name: brand.name, nameBn: brand.nameBn } },
        { status: 201 },
      );
    }
    return commerceRedirect(request, dataPath, "success", "Brand created.");
  } catch (error) {
    console.error("Brand creation failed", error);
    if (error instanceof ManagedImageError) return respondError(error.message, 400);
    if ((error as { code?: string } | null)?.code === "P2002") {
      return respondError("A brand with this slug already exists.", 409);
    }
    if (wantsJson && error instanceof Error) {
      return respondError(error.message || "Brand could not be created. Check duplicate slug.", 400);
    }
    return respondError("Brand could not be created. Check duplicate slug.", 400);
  }
}
