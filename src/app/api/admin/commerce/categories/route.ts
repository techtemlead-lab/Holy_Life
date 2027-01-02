import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { commerceRedirect } from "@/lib/commerce/api";
import { nonNegativeInteger, optionalText, requiredText, slugify } from "@/lib/commerce/validation";
import { db } from "@/lib/db";
import { ManagedImageError, persistPublicManagedImage, readManagedImageSelection } from "@/lib/media/managed-image";

export async function POST(request: NextRequest): Promise<NextResponse> {
  const dataPath = "/admin/commerce/products/categories";
  const addPath = "/admin/commerce/products/categories/create";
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
    const imageSelection = await readManagedImageSelection(form, { urlField: "imageUrl", fileField: "imageFile" });
    const imageUrl = imageSelection.action === "replace" ? await persistPublicManagedImage(imageSelection.image, "product-category") : null;
    const category = await db.productCategory.create({ data: { name, nameBn: optionalText(form, "nameBn", 100), slug, description: optionalText(form, "description", 500), descriptionBn: optionalText(form, "descriptionBn", 500), imageUrl, displayOrder: nonNegativeInteger(form, "displayOrder", 100) } });
    await writeAuditLog({ actorId: session.user.id, action: "CREATE", department: "COMMERCE", targetType: "ProductCategory", targetId: category.id, metadata: { name, slug }, ipAddress: clientIp(request), userAgent: userAgent(request) });
    if (wantsJson) {
      return NextResponse.json(
        { ok: true, category: { id: category.id, name: category.name, nameBn: category.nameBn } },
        { status: 201 },
      );
    }
    return commerceRedirect(request, dataPath, "success", "Category created.");
  } catch (error) {
    console.error("Category creation failed", error);
    if (error instanceof ManagedImageError) return respondError(error.message, 400);
    if ((error as { code?: string } | null)?.code === "P2002") {
      return respondError("A category with this slug already exists.", 409);
    }
    if (wantsJson && error instanceof Error) {
      return respondError(error.message || "Category could not be created. Check duplicate slug.", 400);
    }
    return respondError("Category could not be created. Check duplicate slug.", 400);
  }
}
