import type {
  DashboardNotificationKind,
  DepartmentCode,
  MessagingAutomationKind,
} from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { queueAutomaticMessaging } from "@/lib/messaging/service";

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

  return { automationKind: null, referenceType: null, referenceId: null };
}

export async function createDashboardNotification(input: {
  userId?: string | null;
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
  if (!input.userId) return;

  try {
    await db.dashboardNotification.upsert({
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
  } catch (error) {
    // Notifications are supplemental. A failed inbox write must never undo a
    // successful appointment, order, enrollment, or certificate operation.
    console.error("Dashboard notification write failed", error);
  }
}
