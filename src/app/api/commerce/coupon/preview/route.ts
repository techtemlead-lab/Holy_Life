import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import { couponDiscount, lineTotal, money } from "@/lib/commerce/money";
import { getCart } from "@/lib/commerce/queries";
import { db } from "@/lib/db";

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json({ ok: false, message: "Sign in to apply a coupon." }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as { couponCode?: unknown };
    const code = typeof body.couponCode === "string" ? body.couponCode.trim().toUpperCase() : "";
    if (!code || code.length > 50) {
      return NextResponse.json({ ok: false, message: "Enter a valid coupon code." }, { status: 400 });
    }

    const cart = await getCart(session.user.id);
    const items = cart?.items ?? [];
    if (!items.length) {
      return NextResponse.json({ ok: false, message: "Your cart is empty." }, { status: 400 });
    }

    const subtotal = money(
      items.reduce((sum, item) => sum + lineTotal(item.variant.price.toString(), item.quantity), 0),
    );

    const now = new Date();
    const coupon = await db.coupon.findFirst({
      where: {
        code,
        isActive: true,
        AND: [
          { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
          { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
        ],
      },
    });

    if (!coupon) {
      return NextResponse.json({ ok: false, message: "Coupon is invalid or expired." }, { status: 404 });
    }

    if (coupon.minimumSubtotal && subtotal < Number(coupon.minimumSubtotal)) {
      return NextResponse.json(
        {
          ok: false,
          message: `Minimum subtotal of BDT ${Number(coupon.minimumSubtotal).toFixed(0)} is required for ${coupon.code}.`,
        },
        { status: 400 },
      );
    }

    const [totalUses, userUses] = await Promise.all([
      db.couponRedemption.count({ where: { couponId: coupon.id } }),
      db.couponRedemption.count({ where: { couponId: coupon.id, userId: session.user.id } }),
    ]);

    if (coupon.usageLimit != null && totalUses >= coupon.usageLimit) {
      return NextResponse.json(
        { ok: false, message: "Coupon usage limit has been reached." },
        { status: 400 },
      );
    }

    if (userUses >= coupon.perUserLimit) {
      return NextResponse.json(
        { ok: false, message: "You have already used this coupon." },
        { status: 400 },
      );
    }

    const discountTotal = couponDiscount({
      subtotal,
      type: coupon.type,
      value: coupon.value.toString(),
      maximumDiscount: coupon.maximumDiscount?.toString(),
    });

    return NextResponse.json({
      ok: true,
      code: coupon.code,
      type: coupon.type,
      value: Number(coupon.value),
      discountTotal,
      message: `${coupon.code} applied (-BDT ${discountTotal.toFixed(2)})`,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Coupon could not be verified.";
    return NextResponse.json({ ok: false, message }, { status: 400 });
  }
}
