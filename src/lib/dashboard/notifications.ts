import type {
  DashboardNotificationKind,
  DepartmentCode,
  MessagingAutomationKind,
} from "@/generated/prisma/client";
import { deliverNotificationEmailViaRuntimeSmtp } from "@/lib/auth/delivery";
import { db } from "@/lib/db";
import { classifyAutoSmsEvent } from "@/lib/messaging/auto-sms";
import { getRuntimeEmailProviderConfig } from "@/lib/messaging/provider-vault";
import { queueAutomaticMessaging } from "@/lib/messaging/service";
import {
  publishNotificationEvent,
  serializeNotification,
} from "@/lib/notifications/realtime";

type AutomationContext = {
  automationKind: MessagingAutomationKind | null;
  referenceType: string | null;
  referenceId: string | null;
};

function inferAutomationContext(dedupeKey: string): AutomationContext {
  const appointmentStatus = /^appointment:([^:]+):status:CONFIRMED$/.exec(dedupeKey);
  if (appointmentStatus) {
    return { automationKind: "APPOINTMENT_CONFIRMATION", referenceType: "Appointment", referenceId: appointmentStatus[1] };
  }
  const gateway = /^gateway:([^:]+):succeeded$/.exec(dedupeKey);
  if (gateway) {
    return { automationKind: "PAYMENT_CONFIRMATION", referenceType: "PaymentGatewayAttempt", referenceId: gateway[1] };
  }
  const paymentVerified = /^payment:([^:]+):(verified|review:VERIFIED)$/.exec(dedupeKey);
  if (paymentVerified) {
    return { automationKind: "PAYMENT_CONFIRMATION", referenceType: "PaymentTransaction", referenceId: paymentVerified[1] };
  }
  const order = /^order:([^:]+):status:/.exec(dedupeKey);
  if (order) {
    return { automationKind: "ORDER_STATUS", referenceType: "CommerceOrder", referenceId: order[1] };
  }
  const course = /^course:[^:]+:enrollment:([^:]+)$/.exec(dedupeKey);
  if (course) {
    return { automationKind: "COURSE_ENROLLMENT_CONFIRMATION", referenceType: "CourseEnrollment", referenceId: course[1] };
  }
  const program = /^wellness:([^:]+):enrollment$/.exec(dedupeKey);
  if (program) {
    return { automationKind: "PROGRAM_ENROLLMENT_CONFIRMATION", referenceType: "WellnessEnrollment", referenceId: program[1] };
  }
  const classified = classifyAutoSmsEvent(dedupeKey);
  return {
    automationKind: classified.automationKind,
    referenceType: classified.referenceType,
    referenceId: classified.referenceId,
  };
}

export async function createDashboardNotification(input: {
  userId?: string | null;
  fallbackEmail?: string | null;
  dedupeKey: string;
  kind?: DashboardNotificationKind;
  department?: DepartmentCode | null;
  title: string;
  message?: string | null;
  href?: string | null;
  automationKind?: MessagingAutomationKind | null;
  referenceType?: string | null;
  referenceId?: string | null;
}): Promise<void> {
  if (!input.userId) {
    const guestEmail = input.fallbackEmail?.trim().toLowerCase();
    if (!guestEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestEmail)) return;
    try {
      const emailConfig = await getRuntimeEmailProviderConfig();
      if (emailConfig.configured && emailConfig.autoEmailNotifications) {
        await deliverNotificationEmailViaRuntimeSmtp({
          to: guestEmail,
          title: input.title,
          message: input.message,
          href: input.href,
        });
      }
    } catch (error) {
      console.error("Guest automatic email notification failed", error);
    }
    return;
  }

  try {
    const saved = await db.dashboardNotification.upsert({
      where: {
        userId_dedupeKey: {
          userId: input.userId,
          dedupeKey: input.dedupeKey,
        },
      },
      update: {
        kind: input.kind ?? "INFO",
        department: input.department ?? null,
        title: input.title,
        message: input.message ?? null,
        href: input.href ?? null,
        isRead: false,
        readAt: null,
      },
      create: {
        userId: input.userId,
        dedupeKey: input.dedupeKey,
        kind: input.kind ?? "INFO",
        department: input.department ?? null,
        title: input.title,
        message: input.message ?? null,
        href: input.href ?? null,
      },
    });
    publishNotificationEvent({
      type: "notification",
      userId: input.userId,
      notification: serializeNotification(saved),
    });
    try {
      const inferred = inferAutomationContext(input.dedupeKey);
      await queueAutomaticMessaging({
        userId: input.userId,
        dedupeKey: input.dedupeKey,
        department: input.department ?? null,
        automationKind: input.automationKind ?? inferred.automationKind,
        referenceType: input.referenceType ?? inferred.referenceType,
        referenceId: input.referenceId ?? inferred.referenceId,
        title: input.title,
        message: input.message ?? null,
        href: input.href ?? null,
      });
    } catch (error) {
      console.error("External messaging queue failed", error);
    }

    try {
      const emailConfig = await getRuntimeEmailProviderConfig();
      if (emailConfig.configured && emailConfig.autoEmailNotifications) {
        const recipient = await db.user.findUnique({
          where: { id: input.userId },
          select: {
            email: true,
            status: true,
            messagingPreference: { select: { emailEnabled: true } },
          },
        });
        const targetEmail = recipient?.email || input.fallbackEmail?.trim().toLowerCase() || null;
        if (
          recipient?.status === "ACTIVE" &&
          targetEmail &&
          recipient.messagingPreference?.emailEnabled !== false
        ) {
          await deliverNotificationEmailViaRuntimeSmtp({
            to: targetEmail,
            title: input.title,
            message: input.message,
            href: input.href,
          });
        }
      }
    } catch (error) {
      console.error("Automatic email notification failed", error);
    }
  } catch (error) {
    // Notifications are supplemental. A failed inbox write must never undo a
    // successful appointment, order, enrollment, or certificate operation.
    console.error("Dashboard notification write failed", error);
  }
}

export async function notifySuperAdmins(input: {
  dedupeKey: string;
  kind?: DashboardNotificationKind;
  department?: DepartmentCode | null;
  title: string;
  message?: string | null;
  href?: string | null;
  excludeUserId?: string | null;
}): Promise<void> {
  try {
    const owners = await db.user.findMany({
      where: {
        isSuperAdmin: true,
        status: "ACTIVE",
        ...(input.excludeUserId ? { id: { not: input.excludeUserId } } : {}),
      },
      select: { id: true },
    });
    for (const owner of owners) {
      await createDashboardNotification({
        userId: owner.id,
        dedupeKey: input.dedupeKey,
        kind: input.kind,
        department: input.department,
        title: input.title,
        message: input.message,
        href: input.href,
      });
    }
  } catch (error) {
    console.error("Super admin notification broadcast failed", error);
  }
}
