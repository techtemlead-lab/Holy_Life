import type { PaymentDomain } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import type { AnalyticsRange } from "@/lib/analytics/validation";
import { analyticsDateWhere } from "@/lib/analytics/validation";

const DHAKA_TIME_ZONE = "Asia/Dhaka";
const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const PERFORMANCE_WINDOW_MS = 366 * ONE_DAY_MS;

function roundPercent(value: number): number {
  return Math.round(value * 10) / 10;
}

function percent(part: number, total: number): number {
  return total > 0 ? roundPercent((part / total) * 100) : 0;
}

function previousRange(range: AnalyticsRange): AnalyticsRange | null {
  if (!range.from || !range.to) return null;
  const duration = range.to.getTime() - range.from.getTime() + 1;
  const to = new Date(range.from.getTime() - 1);
  const from = new Date(to.getTime() - duration + 1);
  return { from, to };
}

function performanceRange(range: AnalyticsRange): { from: Date; to: Date } {
  const now = new Date();
  const to = range.to ?? now;
  const minimum = new Date(to.getTime() - PERFORMANCE_WINDOW_MS);
  const requestedFrom = range.from ?? minimum;
  return {
    from: requestedFrom > minimum ? requestedFrom : minimum,
    to,
  };
}

function dhakaMonthParts(date: Date): { year: number; month: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: DHAKA_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(date);
  const year = Number(parts.find((part) => part.type === "year")?.value ?? "0");
  const month = Number(parts.find((part) => part.type === "month")?.value ?? "0");
  return { year, month };
}

function monthKey(date: Date): string {
  const { year, month } = dhakaMonthParts(date);
  return `${year}-${String(month).padStart(2, "0")}`;
}

function monthLabel(key: string): string {
  const [year, month] = key.split("-").map(Number);
  const date = new Date(`${year}-${String(month).padStart(2, "0")}-01T12:00:00+06:00`);
  return new Intl.DateTimeFormat("en-BD", {
    timeZone: DHAKA_TIME_ZONE,
    month: "short",
    year: "numeric",
  }).format(date);
}

function monthKeys(from: Date, to: Date): string[] {
  const start = dhakaMonthParts(from);
  const end = dhakaMonthParts(to);
  const keys: string[] = [];
  let year = start.year;
  let month = start.month;

  while (year < end.year || (year === end.year && month <= end.month)) {
    keys.push(`${year}-${String(month).padStart(2, "0")}`);
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
    if (keys.length >= 13) break;
  }

  return keys;
}

async function verifiedDomainNet(domain: PaymentDomain, range: AnalyticsRange): Promise<number> {
  const createdAt = analyticsDateWhere(range);
  const [payments, refunds] = await Promise.all([
    db.paymentTransaction.aggregate({
      where: {
        status: "VERIFIED",
        type: "PAYMENT",
        ...(createdAt ? { createdAt } : {}),
        account: { is: { domain } },
      },
      _sum: { amount: true },
    }),
    db.paymentTransaction.aggregate({
      where: {
        status: "VERIFIED",
        type: "REFUND",
        ...(createdAt ? { createdAt } : {}),
        account: { is: { domain } },
      },
      _sum: { amount: true },
    }),
  ]);

  return Math.max(0, Number(payments._sum.amount ?? 0) - Number(refunds._sum.amount ?? 0));
}

export async function platformAnalytics(range: AnalyticsRange) {
  const createdAt = analyticsDateWhere(range);
  const appointmentDate = createdAt;
  const enrolledAt = createdAt;
  const prior = previousRange(range);
  const performance = performanceRange(range);
  const performanceDate = { gte: performance.from, lte: performance.to };

  const [
    users,
    patients,
    totalPatients,
    previousPatients,
    appointments,
    completedAppointments,
    noShows,
    signedPrescriptions,
    orders,
    deliveredOrders,
    enrollments,
    completions,
    certificates,
    auditEvents,
    sensitiveViews,
    healthcareRevenue,
    commerceRevenue,
    learningRevenue,
    productSalesRaw,
    courseStatusRaw,
    courseSuperAdminApprovedRaw,
    doctorStatusRaw,
    appointmentStatusRaw,
    programStatusRaw,
    programProgressRaw,
    referenceTransactions,
    monthlyTransactions,
    monthlyAppointments,
    monthlyPatients,
    monthlyOrders,
    monthlyCourseEnrollments,
    monthlyProgramEnrollments,
  ] = await Promise.all([
    db.user.count({ where: createdAt ? { createdAt } : undefined }),
    db.patientProfile.count({ where: createdAt ? { createdAt } : undefined }),
    db.patientProfile.count(),
    prior ? db.patientProfile.count({ where: { createdAt: analyticsDateWhere(prior) } }) : Promise.resolve(0),
    db.appointment.count({ where: appointmentDate ? { appointmentDate } : undefined }),
    db.appointment.count({
      where: {
        status: "COMPLETED",
        ...(appointmentDate ? { appointmentDate } : {}),
      },
    }),
    db.appointment.count({
      where: {
        status: "NO_SHOW",
        ...(appointmentDate ? { appointmentDate } : {}),
      },
    }),
    db.prescription.count({
      where: {
        status: "SIGNED",
        ...(createdAt ? { signedAt: createdAt } : {}),
      },
    }),
    db.commerceOrder.count({ where: createdAt ? { createdAt } : undefined }),
    db.commerceOrder.count({
      where: {
        status: "DELIVERED",
        ...(createdAt ? { createdAt } : {}),
      },
    }),
    db.courseEnrollment.count({ where: enrolledAt ? { enrolledAt } : undefined }),
    db.courseEnrollment.count({
      where: {
        status: "COMPLETED",
        ...(createdAt ? { completedAt: createdAt } : {}),
      },
    }),
    db.courseCertificate.count({ where: createdAt ? { issuedAt: createdAt } : undefined }),
    db.auditLog.count({ where: createdAt ? { createdAt } : undefined }),
    db.auditLog.count({
      where: {
        action: "VIEW_SENSITIVE_DATA",
        ...(createdAt ? { createdAt } : {}),
      },
    }),
    verifiedDomainNet("HEALTHCARE", range),
    verifiedDomainNet("COMMERCE", range),
    verifiedDomainNet("LEARNING", range),
    db.commerceOrderItem.groupBy({
      by: ["productId", "productName"],
      where: {
        order: {
          is: {
            status: { notIn: ["CANCELLED", "REFUNDED"] },
            ...(createdAt ? { createdAt } : {}),
          },
        },
      },
      _sum: { quantity: true, lineTotal: true },
      orderBy: { _sum: { lineTotal: "desc" } },
      take: 8,
    }),
    db.courseEnrollment.groupBy({
      by: ["courseId", "status"],
      where: enrolledAt ? { enrolledAt } : undefined,
      _count: { _all: true },
    }),
    db.courseEnrollment.groupBy({
      by: ["courseId"],
      where: {
        superAdminApprovedAt: { not: null },
        ...(enrolledAt ? { enrolledAt } : {}),
      },
      _count: { _all: true },
    }),
    db.appointment.groupBy({
      by: ["doctorId", "status"],
      where: appointmentDate ? { appointmentDate } : undefined,
      _count: { _all: true },
    }),
    db.appointment.groupBy({
      by: ["status"],
      where: appointmentDate ? { appointmentDate } : undefined,
      _count: { _all: true },
    }),
    db.wellnessEnrollment.groupBy({
      by: ["programId", "status"],
      where: enrolledAt ? { enrolledAt } : undefined,
      _count: { _all: true },
    }),
    db.wellnessEnrollment.groupBy({
      by: ["programId"],
      where: enrolledAt ? { enrolledAt } : undefined,
      _count: { _all: true },
      _avg: { progressPercent: true },
    }),
    db.paymentTransaction.findMany({
      where: {
        status: "VERIFIED",
        type: { in: ["PAYMENT", "REFUND"] },
        ...(createdAt ? { createdAt } : {}),
        account: {
          is: { referenceType: { in: ["CourseEnrollment", "WellnessEnrollment"] } },
        },
      },
      select: {
        type: true,
        amount: true,
        account: { select: { referenceType: true, referenceId: true } },
      },
    }),
    db.paymentTransaction.findMany({
      where: {
        status: "VERIFIED",
        type: { in: ["PAYMENT", "REFUND"] },
        createdAt: performanceDate,
      },
      select: { type: true, amount: true, createdAt: true },
    }),
    db.appointment.findMany({
      where: { appointmentDate: performanceDate },
      select: { appointmentDate: true },
    }),
    db.patientProfile.findMany({
      where: { createdAt: performanceDate },
      select: { createdAt: true },
    }),
    db.commerceOrder.findMany({
      where: { createdAt: performanceDate },
      select: { createdAt: true },
    }),
    db.courseEnrollment.findMany({
      where: { enrolledAt: performanceDate },
      select: { enrolledAt: true },
    }),
    db.wellnessEnrollment.findMany({
      where: { enrolledAt: performanceDate },
      select: { enrolledAt: true },
    }),
  ]);

  const courseRevenueByEnrollment = new Map<string, number>();
  const programRevenueByEnrollment = new Map<string, number>();
  for (const transaction of referenceTransactions) {
    const delta = transaction.type === "PAYMENT" ? Number(transaction.amount) : -Number(transaction.amount);
    const target = transaction.account.referenceType === "CourseEnrollment"
      ? courseRevenueByEnrollment
      : programRevenueByEnrollment;
    target.set(transaction.account.referenceId, (target.get(transaction.account.referenceId) ?? 0) + delta);
  }

  const [courseRevenueEnrollmentLinks, programRevenueEnrollmentLinks] = await Promise.all([
    courseRevenueByEnrollment.size
      ? db.courseEnrollment.findMany({
          where: { id: { in: [...courseRevenueByEnrollment.keys()] } },
          select: { id: true, courseId: true },
        })
      : Promise.resolve([]),
    programRevenueByEnrollment.size
      ? db.wellnessEnrollment.findMany({
          where: { id: { in: [...programRevenueByEnrollment.keys()] } },
          select: { id: true, programId: true },
        })
      : Promise.resolve([]),
  ]);

  const courseRevenueByCourse = new Map<string, number>();
  for (const enrollment of courseRevenueEnrollmentLinks) {
    courseRevenueByCourse.set(
      enrollment.courseId,
      (courseRevenueByCourse.get(enrollment.courseId) ?? 0) + (courseRevenueByEnrollment.get(enrollment.id) ?? 0),
    );
  }

  const programRevenueByProgram = new Map<string, number>();
  for (const enrollment of programRevenueEnrollmentLinks) {
    programRevenueByProgram.set(
      enrollment.programId,
      (programRevenueByProgram.get(enrollment.programId) ?? 0) + (programRevenueByEnrollment.get(enrollment.id) ?? 0),
    );
  }

  const courseStats = new Map<string, { total: number; active: number; completed: number; cancelled: number; suspended: number }>();
  for (const item of courseStatusRaw) {
    const current = courseStats.get(item.courseId) ?? { total: 0, active: 0, completed: 0, cancelled: 0, suspended: 0 };
    current.total += item._count._all;
    if (item.status === "ACTIVE") current.active += item._count._all;
    if (item.status === "COMPLETED") current.completed += item._count._all;
    if (item.status === "CANCELLED") current.cancelled += item._count._all;
    if (item.status === "SUSPENDED") current.suspended += item._count._all;
    courseStats.set(item.courseId, current);
  }

  const doctorStats = new Map<string, { total: number; completed: number; noShows: number; cancelled: number }>();
  for (const item of doctorStatusRaw) {
    const current = doctorStats.get(item.doctorId) ?? { total: 0, completed: 0, noShows: 0, cancelled: 0 };
    current.total += item._count._all;
    if (item.status === "COMPLETED") current.completed += item._count._all;
    if (item.status === "NO_SHOW") current.noShows += item._count._all;
    if (item.status === "CANCELLED") current.cancelled += item._count._all;
    doctorStats.set(item.doctorId, current);
  }

  const programStats = new Map<string, { total: number; active: number; completed: number; cancelled: number; averageProgress: number }>();
  for (const item of programProgressRaw) {
    programStats.set(item.programId, {
      total: item._count._all,
      active: 0,
      completed: 0,
      cancelled: 0,
      averageProgress: Math.round(item._avg.progressPercent ?? 0),
    });
  }
  for (const item of programStatusRaw) {
    const current = programStats.get(item.programId) ?? { total: 0, active: 0, completed: 0, cancelled: 0, averageProgress: 0 };
    if (item.status === "ACTIVE") current.active += item._count._all;
    if (item.status === "COMPLETED") current.completed += item._count._all;
    if (item.status === "CANCELLED") current.cancelled += item._count._all;
    programStats.set(item.programId, current);
  }

  const courseIds = new Set([...courseStats.keys(), ...courseRevenueByCourse.keys()]);
  const doctorIds = [...doctorStats.keys()];
  const programIds = new Set([...programStats.keys(), ...programRevenueByProgram.keys()]);

  const [courseNames, doctorNames, programNames] = await Promise.all([
    courseIds.size
      ? db.course.findMany({
          where: { id: { in: [...courseIds] } },
          select: { id: true, title: true },
        })
      : Promise.resolve([]),
    doctorIds.length
      ? db.doctorProfile.findMany({
          where: { id: { in: doctorIds } },
          select: { id: true, name: true, specialization: true },
        })
      : Promise.resolve([]),
    programIds.size
      ? db.wellnessProgram.findMany({
          where: { id: { in: [...programIds] } },
          select: { id: true, name: true },
        })
      : Promise.resolve([]),
  ]);

  const courseNameMap = new Map(courseNames.map((item) => [item.id, item.title]));
  const doctorNameMap = new Map(doctorNames.map((item) => [item.id, item]));
  const programNameMap = new Map(programNames.map((item) => [item.id, item.name]));

  const courseSuperAdminApprovedMap = new Map(
    courseSuperAdminApprovedRaw.map((item) => [item.courseId, item._count._all]),
  );

  const courseSales = [...courseIds]
    .map((courseId) => {
      const stats = courseStats.get(courseId) ?? { total: 0, active: 0, completed: 0, cancelled: 0, suspended: 0 };
      return {
        id: courseId,
        title: courseNameMap.get(courseId) ?? "Unknown course",
        enrollments: stats.total,
        active: stats.active,
        completed: stats.completed,
        cancelled: stats.cancelled,
        suspended: stats.suspended,
        superAdminApproved: courseSuperAdminApprovedMap.get(courseId) ?? 0,
        completionRate: percent(stats.completed, stats.total - stats.cancelled),
        revenue: Math.max(0, courseRevenueByCourse.get(courseId) ?? 0),
      };
    })
    .sort((left, right) => right.revenue - left.revenue || right.enrollments - left.enrollments)
    .slice(0, 8);

  const doctorPerformance = doctorIds
    .map((doctorId) => {
      const stats = doctorStats.get(doctorId)!;
      const doctor = doctorNameMap.get(doctorId);
      return {
        id: doctorId,
        name: doctor?.name ?? "Unknown doctor",
        specialization: doctor?.specialization ?? "",
        appointments: stats.total,
        completed: stats.completed,
        noShows: stats.noShows,
        cancelled: stats.cancelled,
        completionRate: percent(stats.completed, stats.total - stats.cancelled),
      };
    })
    .sort((left, right) => right.appointments - left.appointments)
    .slice(0, 8);

  const programPerformance = [...programIds]
    .map((programId) => {
      const stats = programStats.get(programId) ?? { total: 0, active: 0, completed: 0, cancelled: 0, averageProgress: 0 };
      return {
        id: programId,
        name: programNameMap.get(programId) ?? "Unknown program",
        enrollments: stats.total,
        active: stats.active,
        completed: stats.completed,
        cancelled: stats.cancelled,
        averageProgress: stats.averageProgress,
        completionRate: percent(stats.completed, stats.total - stats.cancelled),
        revenue: Math.max(0, programRevenueByProgram.get(programId) ?? 0),
      };
    })
    .sort((left, right) => right.revenue - left.revenue || right.enrollments - left.enrollments)
    .slice(0, 8);

  const productSales = productSalesRaw.map((item) => ({
    id: item.productId,
    name: item.productName,
    quantity: item._sum.quantity ?? 0,
    orderValue: Number(item._sum.lineTotal ?? 0),
  }));

  const appointmentStatuses = new Map(appointmentStatusRaw.map((item) => [item.status, item._count._all]));
  const cancelledAppointments = appointmentStatuses.get("CANCELLED") ?? 0;
  const confirmedAppointments = appointmentStatuses.get("CONFIRMED") ?? 0;
  const checkedInAppointments = appointmentStatuses.get("CHECKED_IN") ?? 0;
  const inConsultationAppointments = appointmentStatuses.get("IN_CONSULTATION") ?? 0;
  const pendingAppointments = appointmentStatuses.get("PENDING") ?? 0;

  const buckets = new Map(
    monthKeys(performance.from, performance.to).map((key) => [key, {
      key,
      label: monthLabel(key),
      revenue: 0,
      appointments: 0,
      newPatients: 0,
      orders: 0,
      courseEnrollments: 0,
      programEnrollments: 0,
    }]),
  );

  for (const transaction of monthlyTransactions) {
    const bucket = buckets.get(monthKey(transaction.createdAt));
    if (!bucket) continue;
    bucket.revenue += transaction.type === "PAYMENT" ? Number(transaction.amount) : -Number(transaction.amount);
  }
  for (const item of monthlyAppointments) {
    const bucket = buckets.get(monthKey(item.appointmentDate));
    if (bucket) bucket.appointments += 1;
  }
  for (const item of monthlyPatients) {
    const bucket = buckets.get(monthKey(item.createdAt));
    if (bucket) bucket.newPatients += 1;
  }
  for (const item of monthlyOrders) {
    const bucket = buckets.get(monthKey(item.createdAt));
    if (bucket) bucket.orders += 1;
  }
  for (const item of monthlyCourseEnrollments) {
    const bucket = buckets.get(monthKey(item.enrolledAt));
    if (bucket) bucket.courseEnrollments += 1;
  }
  for (const item of monthlyProgramEnrollments) {
    const bucket = buckets.get(monthKey(item.enrolledAt));
    if (bucket) bucket.programEnrollments += 1;
  }

  const patientGrowthRate = prior
    ? previousPatients > 0
      ? roundPercent(((patients - previousPatients) / previousPatients) * 100)
      : patients > 0 ? 100 : 0
    : null;

  const totalRevenue = healthcareRevenue + commerceRevenue + learningRevenue;

  return {
    users,
    patients,
    appointments,
    completedAppointments,
    noShows,
    signedPrescriptions,
    orders,
    deliveredOrders,
    enrollments,
    completions,
    certificates,
    auditEvents,
    sensitiveViews,
    revenue: {
      total: totalRevenue,
      healthcare: healthcareRevenue,
      commerce: commerceRevenue,
      learning: learningRevenue,
    },
    appointmentAnalytics: {
      total: appointments,
      pending: pendingAppointments,
      confirmed: confirmedAppointments,
      checkedIn: checkedInAppointments,
      inConsultation: inConsultationAppointments,
      completed: completedAppointments,
      noShows,
      cancelled: cancelledAppointments,
      completionRate: percent(completedAppointments, appointments - cancelledAppointments),
      noShowRate: percent(noShows, appointments - cancelledAppointments),
      cancellationRate: percent(cancelledAppointments, appointments),
    },
    patientGrowth: {
      newPatients: patients,
      totalPatients,
      previousPeriodPatients: prior ? previousPatients : null,
      growthRate: patientGrowthRate,
    },
    productSales,
    courseSales,
    doctorPerformance,
    programPerformance,
    monthlyPerformance: [...buckets.values()].map((bucket) => ({
      ...bucket,
      revenue: Math.max(0, bucket.revenue),
    })),
    topProducts: productSales.slice(0, 5).map((item) => ({
      id: item.id,
      name: item.name,
      quantity: item.quantity,
      revenue: item.orderValue,
    })),
    topCourses: courseSales.slice(0, 5).map((item) => ({
      id: item.id,
      title: item.title,
      enrollments: item.enrollments,
    })),
    topDoctors: doctorPerformance.slice(0, 5).map((item) => ({
      id: item.id,
      name: item.name,
      specialization: item.specialization,
      appointments: item.appointments,
    })),
  };
}

export type PlatformAnalytics = Awaited<ReturnType<typeof platformAnalytics>>;
