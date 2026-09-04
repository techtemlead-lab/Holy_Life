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
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || !hasPermission(session.user, "commerce.catalog.category.manage")) return commerceRedirect(request, addPath, "error", "Category permission is required.");
    const form = await readForm(request);
    const name = requiredText(form, "name", 100);
    const slug = slugify(optionalText(form, "slug", 100) || name);
    if (!slug) return commerceRedirect(request, addPath, "error", "A valid slug is required.");
    const imageSelection = await readManagedImageSelection(form, { urlField: "imageUrl", fileField: "imageFile" });
    const imageUrl = imageSelection.action === "replace" ? await persistPublicManagedImage(imageSelection.image, "product-category") : null;
    const category = await db.productCategory.create({ data: { name, nameBn: optionalText(form, "nameBn", 100), slug, description: optionalText(form, "description", 500), descriptionBn: optionalText(form, "descriptionBn", 500), imageUrl, displayOrder: nonNegativeInteger(form, "displayOrder", 100) } });
    await writeAuditLog({ actorId: session.user.id, action: "CREATE", department: "COMMERCE", targetType: "ProductCategory", targetId: category.id, metadata: { name, slug }, ipAddress: clientIp(request), userAgent: userAgent(request) });
    return commerceRedirect(request, dataPath, "success", "Category created.");
  } catch (error) {
    console.error("Category creation failed", error);
    if (error instanceof ManagedImageError) return commerceRedirect(request, addPath, "error", error.message);
    return commerceRedirect(request, addPath, "error", "Category could not be created. Check duplicate slug.");
  }
}
