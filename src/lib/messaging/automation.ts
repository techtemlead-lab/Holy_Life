import type { MessagingAutomationKind } from "@/generated/prisma/client";
import { addDaysToDateInput, dateInputToUtc, formatDisplayDate, formatDisplayTime, todayInDhaka, utcDateToInput } from "@/lib/appointments/time";
import { db } from "@/lib/db";
import { messagingConfig } from "@/lib/messaging/config";
import { cancelQueuedAutomaticMessaging, queueAutomaticMessaging } from "@/lib/messaging/service";

const DHAKA_UTC_OFFSET_MINUTES = 6 * 60;
const FOLLOW_UP_REMINDER_LOCAL_HOUR = 9;

function dateTimeInDhakaAsUtc(date: Date, time: string): Date {
  const [hoursRaw, minutesRaw] = time.split(":", 2);
  const hours = Number(hoursRaw);
  const minutes = Number(minutesRaw);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes) || hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    throw new Error(`Invalid appointment time '${time}'.`);
  }
  return new Date(Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
    hours,
    minutes - DHAKA_UTC_OFFSET_MINUTES,
    0,
    0,
  ));
}

function dateAtDhakaHourAsUtc(date: Date, hour: number): Date {
  return new Date(Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
    hour,
    -DHAKA_UTC_OFFSET_MINUTES,
    0,
    0,
  ));
}

function dueOrNow(scheduledAt: Date, now: Date): Date {
  return scheduledAt.getTime() > now.getTime() ? scheduledAt : now;
}

async function scheduleAppointmentReminder(input: {
  id: string;
  userId: string;
  code: string;
  appointmentDate: Date;
  startTime: string;
  doctorName: string;
}, now: Date): Promise<number> {
  const appointmentAt = dateTimeInDhakaAsUtc(input.appointmentDate, input.startTime);
  const reference = {
    automationKind: "APPOINTMENT_REMINDER" as MessagingAutomationKind,
    referenceType: "Appointment",
    referenceId: input.id,
  };

  if (appointmentAt.getTime() <= now.getTime()) {
    await cancelQueuedAutomaticMessaging(reference);
    return 0;
  }

  const scheduledAt = new Date(appointmentAt.getTime() - messagingConfig.appointmentReminderHours * 60 * 60 * 1000);
  const scheduleVersion = `${utcDateToInput(input.appointmentDate)}:${input.startTime}`;
  const dedupeKey = `appointment:${input.id}:reminder:${scheduleVersion}`;

  await cancelQueuedAutomaticMessaging({ ...reference, exceptDedupeSuffix: dedupeKey });
  return queueAutomaticMessaging({
    userId: input.userId,
    dedupeKey,
    department: "HEALTHCARE",
    ...reference,
    scheduledAt: dueOrNow(scheduledAt, now),
    title: "Appointment reminder",
    message: `${input.doctorName} · ${formatDisplayDate(input.appointmentDate)} at ${formatDisplayTime(input.startTime)} · ${input.code}`,
    href: `/dashboard/healthcare/appointments/${input.id}`,
  });
}

async function scheduleFollowUpReminder(input: {
  id: string;
  followUpDate: Date;
  appointment: { userId: string | null; id: string; code: string };
  doctor: { name: string };
}, now: Date): Promise<number> {
  if (!input.appointment.userId) return 0;

  const reference = {
    automationKind: "FOLLOW_UP_REMINDER" as MessagingAutomationKind,
    referenceType: "ClinicalEncounter",
    referenceId: input.id,
  };
  const followUpDay = new Date(input.followUpDate);
  const reminderDay = new Date(followUpDay);
  reminderDay.setUTCDate(reminderDay.getUTCDate() - messagingConfig.followUpReminderDays);
  const scheduledAt = dateAtDhakaHourAsUtc(reminderDay, FOLLOW_UP_REMINDER_LOCAL_HOUR);
  const followUpDate = utcDateToInput(followUpDay);
  const dedupeKey = `follow-up:${input.id}:reminder:${followUpDate}`;

  await cancelQueuedAutomaticMessaging({ ...reference, exceptDedupeSuffix: dedupeKey });
  return queueAutomaticMessaging({
    userId: input.appointment.userId,
    dedupeKey,
    department: "HEALTHCARE",
    ...reference,
    scheduledAt: dueOrNow(scheduledAt, now),
    title: "Follow-up reminder",
    message: `${input.doctor.name} recommended a follow-up on ${formatDisplayDate(followUpDay)} · ${input.appointment.code}`,
    href: `/dashboard/healthcare/appointments/${input.appointment.id}`,
  });
}

export async function sweepMessagingAutomations(now = new Date()) {
  if (!messagingConfig.autoChannels.length) {
    return { appointmentReminders: 0, followUpReminders: 0, eligibleDeliveries: 0 };
  }

  const today = todayInDhaka(now);
  const through = addDaysToDateInput(today, messagingConfig.automationLookaheadDays);
  const dateFrom = dateInputToUtc(today);
  const dateThrough = dateInputToUtc(through);

  const [appointments, followUps] = await Promise.all([
    db.appointment.findMany({
      where: {
        status: "CONFIRMED",
        userId: { not: null },
        appointmentDate: { gte: dateFrom, lte: dateThrough },
      },
      select: {
        id: true,
        userId: true,
        code: true,
        appointmentDate: true,
        startTime: true,
        doctor: { select: { name: true } },
      },
      orderBy: [{ appointmentDate: "asc" }, { startTime: "asc" }],
      take: 1000,
    }),
    db.clinicalEncounter.findMany({
      where: {
        followUpDate: { gte: dateFrom, lte: dateThrough },
        appointment: { userId: { not: null } },
      },
      select: {
        id: true,
        followUpDate: true,
        appointment: { select: { id: true, userId: true, code: true } },
        doctor: { select: { name: true } },
      },
      orderBy: { followUpDate: "asc" },
      take: 1000,
    }),
  ]);

  let appointmentReminders = 0;
  let followUpReminders = 0;
  let eligibleDeliveries = 0;

  for (const appointment of appointments) {
    if (!appointment.userId) continue;
    const queued = await scheduleAppointmentReminder({
      id: appointment.id,
      userId: appointment.userId,
      code: appointment.code,
      appointmentDate: appointment.appointmentDate,
      startTime: appointment.startTime,
      doctorName: appointment.doctor.name,
    }, now);
    if (queued > 0) appointmentReminders += 1;
    eligibleDeliveries += queued;
  }

  for (const followUp of followUps) {
    if (!followUp.followUpDate) continue;
    const queued = await scheduleFollowUpReminder({
      id: followUp.id,
      followUpDate: followUp.followUpDate,
      appointment: followUp.appointment,
      doctor: followUp.doctor,
    }, now);
    if (queued > 0) followUpReminders += 1;
    eligibleDeliveries += queued;
  }

  return { appointmentReminders, followUpReminders, eligibleDeliveries };
}
