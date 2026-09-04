import { CouponType } from "@/generated/prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { commerceRedirect } from "@/lib/commerce/api";
import { nonNegativeMoney, optionalText, positiveInteger, requiredText } from "@/lib/commerce/validation";
import { db } from "@/lib/db";

function normalizedCouponCode(form: FormData): string {
  const code = requiredText(form, "code", 50).toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  if (!code) throw new Error("Coupon code is invalid.");
  return code;
}

function couponType(form: FormData): CouponType {
  const type = requiredText(form, "type", 20);
  if (!Object.values(CouponType).includes(type as CouponType)) throw new Error("Coupon type is invalid.");
  return type as CouponType;
}

function couponValue(form: FormData, type: CouponType): number {
  const value = nonNegativeMoney(form, "value");
  if (type === "PERCENTAGE" && value > 100) throw new Error("Percentage cannot exceed 100.");
  return value;
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const path = "/admin/commerce/coupons";
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || !hasPermission(session.user, "commerce.catalog.coupon.manage")) {
      return commerceRedirect(request, path, "error", "Coupon permission is required.");
    }

    const form = await readForm(request);
    const type = couponType(form);
    const coupon = await db.coupon.create({
      data: {
        code: normalizedCouponCode(form),
        name: requiredText(form, "name", 120),
        type,
        value: couponValue(form, type),
        minimumSubtotal: optionalText(form, "minimumSubtotal", 50) ? nonNegativeMoney(form, "minimumSubtotal") : null,
        maximumDiscount: optionalText(form, "maximumDiscount", 50) ? nonNegativeMoney(form, "maximumDiscount") : null,
        usageLimit: optionalText(form, "usageLimit", 20) ? positiveInteger(form, "usageLimit", 1, 1_000_000) : null,
        perUserLimit: positiveInteger(form, "perUserLimit", 1, 100),
        isActive: String(form.get("isActive")) === "true",
      },
    });

    await writeAuditLog({
      actorId: session.user.id,
      action: "CREATE",
      department: "COMMERCE",
      targetType: "Coupon",
      targetId: coupon.id,
      metadata: { code: coupon.code, type: coupon.type, active: coupon.isActive },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });
    return commerceRedirect(request, path, "success", "Coupon created.");
  } catch (error) {
    console.error("Coupon creation failed", error);
    return commerceRedirect(request, `${path}?view=add`, "error", "Coupon could not be created. Check the code and discount rules.");
  }
}
