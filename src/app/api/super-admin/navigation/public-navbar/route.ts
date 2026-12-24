import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, userAgent } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import { getDefaultPublicHeaderItems } from "@/lib/cms/queries";
import {
  PUBLIC_NAVBAR_SETTING_KEY,
  SUGGESTED_PUBLIC_NAV_LINKS,
} from "@/lib/navigation/public-navbar";
import {
  getCustomPublicNavbar,
  resetCustomPublicNavbar,
  saveCustomPublicNavbar,
} from "@/lib/navigation/public-navbar-service";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
};

function isOriginError(error: unknown): boolean {
  return (
    error instanceof Error &&
    /origin|csrf|cross-site/i.test(error.message)
  );
}

export async function GET(): Promise<NextResponse> {
  try {
    const session = await getCurrentSession();
    if (!session?.user.isSuperAdmin) {
      return NextResponse.json(
        { error: "Owner access is required." },
        { status: 403, headers: NO_STORE_HEADERS },
      );
    }

    const custom = await getCustomPublicNavbar();
    const items = custom?.items ?? (await getDefaultPublicHeaderItems());

    return NextResponse.json(
      {
        items,
        isCustom: Boolean(custom),
        updatedAt: custom?.updatedAt ?? null,
        suggestedLinks: SUGGESTED_PUBLIC_NAV_LINKS,
      },
      { headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    console.error("Public navbar fetch failed", error);
    return NextResponse.json(
      { error: "Could not load public navbar configuration." },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session?.user.isSuperAdmin) {
      return NextResponse.json(
        { error: "Owner access is required." },
        { status: 403, headers: NO_STORE_HEADERS },
      );
    }

    const body = (await request.json().catch(() => null)) as
      | { action?: unknown; items?: unknown }
      | null;
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Invalid request payload." },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    if (body.action === "reset") {
      await resetCustomPublicNavbar();
      await writeAuditLog({
        actorId: session.user.id,
        action: "UPDATE",
        department: "SYSTEM",
        targetType: "PublicNavbar",
        targetId: PUBLIC_NAVBAR_SETTING_KEY,
        metadata: { action: "reset" },
        ipAddress: clientIp(request),
        userAgent: userAgent(request),
      });
      revalidatePath("/", "layout");
      const items = await getDefaultPublicHeaderItems();
      return NextResponse.json(
        {
          ok: true,
          isCustom: false,
          items,
          updatedAt: null,
          message: "Public navbar reset to CMS defaults.",
        },
        { headers: NO_STORE_HEADERS },
      );
    }

    if (body.action === "save") {
      const saved = await saveCustomPublicNavbar(body.items);
      await writeAuditLog({
        actorId: session.user.id,
        action: "UPDATE",
        department: "SYSTEM",
        targetType: "PublicNavbar",
        targetId: PUBLIC_NAVBAR_SETTING_KEY,
        metadata: {
          action: "save",
          itemCount: saved.items.length,
          visibleCount: saved.items.filter((item) => item.isVisible).length,
        },
        ipAddress: clientIp(request),
        userAgent: userAgent(request),
      });
      revalidatePath("/", "layout");
      return NextResponse.json(
        {
          ok: true,
          isCustom: true,
          items: saved.items,
          updatedAt: saved.updatedAt ?? null,
          message: "Public navbar menu saved.",
        },
        { headers: NO_STORE_HEADERS },
      );
    }

    return NextResponse.json(
      { error: "Invalid navbar action." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    console.error("Public navbar update failed", error);
    const status = isOriginError(error) ? 403 : error instanceof Error ? 400 : 500;
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Public navbar could not be updated.",
      },
      { status, headers: NO_STORE_HEADERS },
    );
  }
}
