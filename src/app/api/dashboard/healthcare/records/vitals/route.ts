import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth/audit";
import { assertSameOrigin, clientIp, readForm, userAgent } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import { recordOwnHealthMeasurement } from "@/lib/clinical/member-tracking";
import { readMemberHealthUpdateForm } from "@/lib/clinical/member-tracking-validation";
import { dashboardRedirect } from "@/lib/dashboard/api";
import { appUrl } from "@/lib/http/redirect";

export async function POST(request: NextRequest): Promise<NextResponse> {
  const path = "/dashboard/healthcare/records";
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) return NextResponse.redirect(appUrl(`/login?returnTo=${encodeURIComponent(path)}`), 303);

    const form = await readForm(request);
    const input = readMemberHealthUpdateForm(form);
    const vital = await recordOwnHealthMeasurement(session.user.id, input);

    const fields = [
      input.heightCm !== null ? "height" : null,
      input.weightKg !== null ? "weight" : null,
      input.systolicMmHg !== null ? "bloodPressure" : null,
      input.bloodGlucoseMgDl !== null ? "bloodGlucose" : null,
    ].filter((value): value is string => Boolean(value));

    await writeAuditLog({
      actorId: session.user.id,
      action: "CREATE",
      department: "HEALTHCARE",
      targetType: "SelfHealthMeasurement",
      targetId: vital.id,
      metadata: { source: "MEMBER_SELF", fields },
      ipAddress: clientIp(request),
      userAgent: userAgent(request),
    });

    return dashboardRedirect(request, path, "success", "Health measurement saved to your progress history.");
  } catch (error) {
    console.error("Member self health update failed", error);
    return dashboardRedirect(
      request,
      path,
      "error",
      error instanceof Error ? error.message : "Health measurement could not be saved.",
    );
  }
}
