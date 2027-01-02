import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin, readForm } from "@/lib/auth/request";
import { getCurrentSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { createDashboardNotification } from "@/lib/dashboard/notifications";
import { reconcilePaymentAccountForReference } from "@/lib/finance/service";
import { appRedirectWithMessage } from "@/lib/http/redirect";
import { applicationRuntimeSettings } from "@/lib/settings/runtime";

export async function POST(request: NextRequest, { params }: { params: Promise<{ programId: string }> }): Promise<NextResponse> {
  const { programId } = await params;
  const path = "/dashboard/healthcare/programs";
  try {
    assertSameOrigin(request);
    const form = await readForm(request);
    const goalRaw = String(form.get("goal") ?? "").trim().slice(0, 280);
    const session = await getCurrentSession();
    if (!session) return appRedirectWithMessage("/login", "error", "Sign in to join a wellness program.", { returnTo: path });
    const runtimeSettings = await applicationRuntimeSettings();
    if (!runtimeSettings.wellnessSelfEnrollmentEnabled) throw new Error("Wellness self-enrollment is currently disabled.");
    const program = await db.wellnessProgram.findFirst({ where: { id: programId, status: "ACTIVE", allowSelfEnrollment: true }, select: { id: true, name: true, price: true } });
    if (!program) throw new Error("This program is not open for self-enrollment.");
    const enrollment = await db.wellnessEnrollment.upsert({
      where: { programId_userId: { programId, userId: session.user.id } },
      update: { status: "ACTIVE", completedAt: null, ...(goalRaw ? { goal: goalRaw } : {}) },
      create: { programId, userId: session.user.id, startedAt: new Date(), ...(goalRaw ? { goal: goalRaw } : {}) },
    });
    const paymentRequired = Number(program.price) > 0;
    if (paymentRequired) {
      await reconcilePaymentAccountForReference({
        domain: "HEALTHCARE",
        referenceType: "WellnessEnrollment",
        referenceId: enrollment.id,
      });
    }
    await createDashboardNotification({
      userId: session.user.id,
      dedupeKey: `wellness:${enrollment.id}:enrollment`,
      kind: "SUCCESS",
      department: "HEALTHCARE",
      title: "Program enrollment confirmed",
      message: paymentRequired ? `${program.name} · complete payment to continue.` : `${program.name} · enrollment active.`,
      href: `/dashboard/healthcare/programs/${enrollment.id}`,
    });
    return appRedirectWithMessage(
      paymentRequired ? path : `/dashboard/healthcare/programs/${enrollment.id}`,
      "success",
      paymentRequired
        ? "You joined the wellness program. Complete payment from Payments."
        : "You joined the wellness program! Track your health and join live classes here.",
    );
  } catch (error) {
    console.error("Member wellness enrollment failed", error);
    return appRedirectWithMessage(path, "error", error instanceof Error ? error.message : "You could not join the program.");
  }
}
