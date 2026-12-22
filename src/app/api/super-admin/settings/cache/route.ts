import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, userAgent } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import { clearRuntimeCache, getRuntimeCacheStats } from "@/lib/cache/runtime-cache";

export async function GET(): Promise<NextResponse> {
  const session = await getCurrentSession();
  if (!session || !session.user.isSuperAdmin) {
    return NextResponse.json({ ok: false, error: "Super Admin access required." }, { status: 403 });
  }
  return NextResponse.json(
    { ok: true, stats: getRuntimeCacheStats() },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session || !session.user.isSuperAdmin) {
      return NextResponse.json({ ok: false, error: "Super Admin access required." }, { status: 403 });
    }

    const cleared = clearRuntimeCache();
    const stats = getRuntimeCacheStats();

    await writeAuditLog({
      actorId: session.user.id,
      action: "UPDATE",
      department: "SYSTEM",
      targetType: "RuntimeCache",
      targetId: "global",
      metadata: { action: "PURGE_CACHE", cleared },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return NextResponse.json({
      ok: true,
      cleared,
      stats,
      message: `Cleared ${cleared} cached entr${cleared === 1 ? "y" : "ies"}.`,
    });
  } catch (error) {
    console.error("Runtime cache purge failed", error);
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Could not purge cache." },
      { status: 400 },
    );
  }
}
