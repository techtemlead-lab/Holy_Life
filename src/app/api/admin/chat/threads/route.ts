import { NextRequest, NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth/session";
import { canAccessLiveChatDesk, listStaffChatThreads } from "@/lib/chat/service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const session = await getCurrentSession();
  if (!session || !canAccessLiveChatDesk(session.user)) {
    return NextResponse.json({ error: "Permission denied." }, { status: 403 });
  }
  const sp = request.nextUrl.searchParams;
  const data = await listStaffChatThreads({
    status: sp.get("status"),
    department: sp.get("department"),
    q: sp.get("q"),
  });
  return NextResponse.json({ ok: true, ...data });
}
