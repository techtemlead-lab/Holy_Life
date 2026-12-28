import { revalidatePath } from "next/cache";
import { AppointmentStatus, Prisma } from "@/generated/prisma/client";
import { CACHE_TAGS, cachedQuery, invalidateCacheTags } from "@/lib/cache/runtime-cache";
import { db } from "@/lib/db";
import { buildAppointmentSlots, buildOfflineChamberSessions } from "@/lib/appointments/availability";
import { dateInputToUtc, nowMinutesInDhaka, todayInDhaka, utcDateToInput } from "@/lib/appointments/time";

export async function listActiveDoctors(department?: string | null, accessWhere: Prisma.DoctorProfileWhereInput = {}) {
  const loader = () =>
    db.doctorProfile.findMany({
      where: {
        AND: [
          accessWhere,
          {
            status: "ACTIVE",
            department: {
              isActive: true,
              ...(department ? { slug: department } : {}),
            },
          },
        ],
      },
      include: { department: true },
      orderBy: [{ isFeatured: "desc" }, { displayOrder: "asc" }, { name: "asc" }],
    });

  if (Object.keys(accessWhere).length === 0) {
    return cachedQuery(
      `healthcare:doctors:${department ?? "all"}`,
      { ttlMs: 60_000, tags: [CACHE_TAGS.healthcareDoctors] },
      loader,
    );
  }
  return loader();
}

export async function getDoctorAvailability(doctorId: string, date: string) {
  const appointmentDate = dateInputToUtc(date);
  const doctor = await db.doctorProfile.findFirst({
    where: { id: doctorId, status: "ACTIVE", department: { isActive: true } },
    include: {
      department: true,
      schedules: { where: { isActive: true }, orderBy: [{ weekday: "asc" }, { startTime: "asc" }] },
      availability: { where: { date: appointmentDate }, orderBy: { createdAt: "asc" } },
      appointments: {
        where: { appointmentDate },
        select: { startTime: true, status: true, consultationMode: true, serialNumber: true },
      },
    },
  });
  if (!doctor) return null;
  const nowDate = todayInDhaka();
  const nowMinutes = nowMinutesInDhaka();
  const slots = buildAppointmentSlots({
    date,
    schedules: doctor.schedules,
    overrides: doctor.availability,
    bookings: doctor.appointments,
  });
  const onlineSlots = buildAppointmentSlots({
    date,
    schedules: doctor.schedules,
    overrides: doctor.availability,
    bookings: doctor.appointments,
    mode: "ONLINE",
    nowDate,
    nowMinutes,
  });
  const offlineSessions = buildOfflineChamberSessions({
    date,
    schedules: doctor.schedules,
    overrides: doctor.availability,
    bookings: doctor.appointments,
    nowDate,
    nowMinutes,
  });
  let maxSerial = 0;
  for (const booking of doctor.appointments) {
    if (typeof booking.serialNumber === "number" && booking.serialNumber > maxSerial) {
      maxSerial = booking.serialNumber;
    }
  }
  const nextSerial = maxSerial + 1;
  return { doctor, slots, onlineSlots, offlineSessions, nextSerial };
}

export async function dashboardAppointments(userId: string, mode: "all" | "upcoming" | "history" = "all") {
  const today = dateInputToUtc(todayInDhaka());
  const where: Prisma.AppointmentWhereInput = { userId };
  if (mode === "upcoming") {
    where.appointmentDate = { gte: today };
    where.status = { notIn: [AppointmentStatus.COMPLETED, AppointmentStatus.CANCELLED, AppointmentStatus.NO_SHOW] };
  } else if (mode === "history") {
    where.OR = [
      { appointmentDate: { lt: today } },
      { status: { in: [AppointmentStatus.COMPLETED, AppointmentStatus.CANCELLED, AppointmentStatus.NO_SHOW] } },
    ];
  }
  return db.appointment.findMany({
    where,
    include: { doctor: { include: { department: true } } },
    orderBy: [{ appointmentDate: mode === "history" ? "desc" : "asc" }, { startTime: "asc" }],
    take: 100,
  });
}

export function resolveDoctorSlug(rawSlug: string, name: string, code: string): string {
  const normalize = (value: string) =>
    value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80);

  if (rawSlug.trim()) return normalize(rawSlug);
  const fromName = normalize(name);
  if (fromName.length >= 3) return fromName;
  return normalize(code);
}

export function invalidateHealthcareDoctorsCache(options?: {
  slug?: string | null;
  previousSlug?: string | null;
  doctorId?: string | null;
}): number {
  const removed = invalidateCacheTags(CACHE_TAGS.healthcareDoctors);
  try {
    revalidatePath("/");
    revalidatePath("/our-expertise");
    revalidatePath("/doctors");
    revalidatePath("/appointment");
    revalidatePath("/admin/healthcare/doctors");
    revalidatePath("/admin/healthcare/schedules");

    const slugs = new Set(
      [options?.slug, options?.previousSlug]
        .map((value) => value?.trim())
        .filter((value): value is string => Boolean(value)),
    );
    for (const slug of slugs) {
      revalidatePath(`/our-expertise/${slug}`);
      revalidatePath(`/doctors/${slug}`);
    }
    if (options?.doctorId?.trim()) {
      revalidatePath(`/admin/healthcare/doctors/${options.doctorId.trim()}`);
    }
  } catch {
    // Outside a Next.js request context (for example, unit tests), in-memory cache invalidation is sufficient.
  }
  return removed;
}

export function dateValue(value: Date): string {
  return utcDateToInput(value);
}
