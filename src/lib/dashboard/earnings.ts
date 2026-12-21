import type { Prisma } from "@/generated/prisma/client";
import { addDaysToDateInput, dateInputToUtc, utcDateToInput } from "@/lib/appointments/time";
import { db } from "@/lib/db";
import { isUncompletedExternalGatewayTx } from "@/lib/finance/status";

const DHAKA_TIME_ZONE = "Asia/Dhaka";

function toDhakaDateKey(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: DHAKA_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function shiftMonthKey(baseMonthKey: string, delta: number): string {
  const [y, m] = baseMonthKey.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function shortMonthLabel(key: string): string {
  const [y, m] = key.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, 1)));
}

export type DoctorEarningsSummary = {
  totalCollected: number;
  totalBilled: number;
  pendingReceivable: number;
  thisMonthCollected: number;
  thisMonthBilled: number;
  todayCollected: number;
  todayBilled: number;
  offlineCollected: number;
  offlineBilled: number;
  onlineCollected: number;
  onlineBilled: number;
  paidVisitsCount: number;
  unpaidVisitsCount: number;
  dailyEarnings: Array<{
    label: string;
    sublabel: string;
    collected: number;
    billed: number;
  }>;
};

export async function getDoctorEarningsSummary(
  accessWhere: Prisma.AppointmentWhereInput,
  today: string,
): Promise<DoctorEarningsSummary> {
  const windowDates = Array.from({ length: 7 }, (_, i) => addDaysToDateInput(today, i - 2));
  const currentMonthKey = today.slice(0, 7);

  const appointments = await db.appointment.findMany({
    where: {
      AND: [
        accessWhere,
        { status: { notIn: ["CANCELLED", "NO_SHOW"] } },
      ],
    },
    select: {
      id: true,
      appointmentDate: true,
      fee: true,
      paymentStatus: true,
      consultationMode: true,
      status: true,
    },
    take: 2000,
  });

  const ids = appointments.map((item) => item.id);
  const accounts = ids.length
    ? await db.paymentAccount.findMany({
        where: {
          domain: "HEALTHCARE",
          referenceType: "Appointment",
          referenceId: { in: ids },
        },
        select: {
          id: true,
          referenceId: true,
          amountDue: true,
          paidAmount: true,
          refundedAmount: true,
          openingPaidAmount: true,
          openingRefundedAmount: true,
          status: true,
        },
      })
    : [];

  const accountIds = accounts.map((acc) => acc.id);
  const verifiedTxs = accountIds.length
    ? await db.paymentTransaction.findMany({
        where: {
          accountId: { in: accountIds },
          status: "VERIFIED",
          type: { in: ["PAYMENT", "REFUND"] },
        },
        select: {
          accountId: true,
          type: true,
          amount: true,
          createdAt: true,
          verifiedAt: true,
        },
      })
    : [];

  const accountById = new Map(accounts.map((acc) => [acc.referenceId, acc]));

  let totalCollected = 0;
  let totalBilled = 0;
  let pendingReceivable = 0;
  let thisMonthCollected = 0;
  let thisMonthBilled = 0;
  let todayCollected = 0;
  let todayBilled = 0;
  let offlineCollected = 0;
  let offlineBilled = 0;
  let onlineCollected = 0;
  let onlineBilled = 0;
  let paidVisitsCount = 0;
  let unpaidVisitsCount = 0;

  const dailyBuckets = new Map<string, { collected: number; billed: number }>(
    windowDates.map((d) => [d, { collected: 0, billed: 0 }]),
  );

  for (const appt of appointments) {
    const acc = accountById.get(appt.id);
    const feeVal = Number(appt.fee);
    const billed = acc ? Number(acc.amountDue) : feeVal;
    const collected = acc
      ? Math.max(0, Number(acc.paidAmount) - Number(acc.refundedAmount))
      : appt.paymentStatus === "PAID"
        ? feeVal
        : 0;
    const receivable = Math.max(0, billed - collected);

    totalBilled += billed;
    totalCollected += collected;
    pendingReceivable += receivable;

    if (collected > 0 && receivable === 0) {
      paidVisitsCount += 1;
    } else if (receivable > 0) {
      unpaidVisitsCount += 1;
    }

    if (appt.consultationMode === "ONLINE") {
      onlineBilled += billed;
      onlineCollected += collected;
    } else {
      offlineBilled += billed;
      offlineCollected += collected;
    }

    const dateStr = utcDateToInput(appt.appointmentDate);
    const openingNet = acc
      ? Math.max(0, Number(acc.openingPaidAmount) - Number(acc.openingRefundedAmount))
      : collected;
    if (dateStr.slice(0, 7) === currentMonthKey) {
      thisMonthBilled += billed;
      if (openingNet > 0) thisMonthCollected += openingNet;
    }
    if (dateStr === today) {
      todayBilled += billed;
      if (openingNet > 0) todayCollected += openingNet;
    }

    const bucket = dailyBuckets.get(dateStr);
    if (bucket) {
      bucket.billed += billed;
      bucket.collected += collected;
    }
  }

  for (const tx of verifiedTxs) {
    const dtKey = toDhakaDateKey(tx.verifiedAt ?? tx.createdAt);
    const signed = tx.type === "REFUND" ? -Number(tx.amount) : Number(tx.amount);
    if (dtKey.slice(0, 7) === currentMonthKey) {
      thisMonthCollected += signed;
    }
    if (dtKey === today) {
      todayCollected += signed;
    }
  }

  const dailyEarnings = windowDates.map((dateStr) => {
    const bucket = dailyBuckets.get(dateStr) ?? { collected: 0, billed: 0 };
    const weekday = new Date(`${dateStr}T00:00:00Z`).toLocaleDateString("en-US", {
      weekday: "short",
      timeZone: "UTC",
    });
    return {
      label: dateStr === today ? "Today" : weekday,
      sublabel: dateStr.slice(8),
      collected: Math.round(bucket.collected),
      billed: Math.round(bucket.billed),
    };
  });

  return {
    totalCollected: Math.round(totalCollected),
    totalBilled: Math.round(totalBilled),
    pendingReceivable: Math.round(pendingReceivable),
    thisMonthCollected: Math.round(thisMonthCollected),
    thisMonthBilled: Math.round(thisMonthBilled),
    todayCollected: Math.round(todayCollected),
    todayBilled: Math.round(todayBilled),
    offlineCollected: Math.round(offlineCollected),
    offlineBilled: Math.round(offlineBilled),
    onlineCollected: Math.round(onlineCollected),
    onlineBilled: Math.round(onlineBilled),
    paidVisitsCount,
    unpaidVisitsCount,
    dailyEarnings,
  };
}

export type DoctorEarningRow = {
  doctorId: string;
  doctorName: string;
  specialization: string;
  visits: number;
  billed: number;
  collected: number;
  pending: number;
};

export type PlatformEarningsSummary = {
  netVerifiedRevenue: number;
  grossCollected: number;
  totalRefunded: number;
  totalBilled: number;
  totalOutstandingReceivable: number;
  pendingReviewAmount: number;
  thisMonthNet: number;
  todayNet: number;
  healthcareCollected: number;
  commerceCollected: number;
  learningCollected: number;
  monthlyTrend: Array<{ label: string; value: number }>;
  topDoctorEarnings: DoctorEarningRow[];
};

export async function getPlatformEarningsSummary(today: string): Promise<PlatformEarningsSummary> {
  const currentMonthKey = today.slice(0, 7);
  const monthKeys = Array.from({ length: 6 }, (_, i) => shiftMonthKey(currentMonthKey, i - 5));
  const earliestMonthStart = dateInputToUtc(`${monthKeys[0]}-01`);

  const [
    domainGroups,
    pendingTxAgg,
    verifiedTxList,
    appointments,
    appointmentAccounts,
  ] = await Promise.all([
    db.paymentAccount.groupBy({
      by: ["domain"],
      _sum: { amountDue: true, paidAmount: true, refundedAmount: true },
    }),
    db.paymentTransaction.findMany({
      where: { status: "PENDING", type: "PAYMENT" },
      select: { amount: true, method: true, transactionReference: true, note: true },
    }),
    db.paymentTransaction.findMany({
      where: {
        status: "VERIFIED",
        type: { in: ["PAYMENT", "REFUND"] },
        createdAt: { gte: earliestMonthStart },
      },
      select: { type: true, amount: true, createdAt: true, verifiedAt: true },
    }),
    db.appointment.findMany({
      where: { status: { notIn: ["CANCELLED", "NO_SHOW"] } },
      select: {
        id: true,
        doctorId: true,
        fee: true,
        paymentStatus: true,
        doctor: { select: { name: true, specialization: true } },
      },
      take: 3000,
    }),
    db.paymentAccount.findMany({
      where: { domain: "HEALTHCARE", referenceType: "Appointment" },
      select: { referenceId: true, amountDue: true, paidAmount: true, refundedAmount: true },
    }),
  ]);

  let totalBilled = 0;
  let grossCollected = 0;
  let totalRefunded = 0;
  let healthcareCollected = 0;
  let commerceCollected = 0;
  let learningCollected = 0;

  for (const row of domainGroups) {
    const due = Number(row._sum.amountDue ?? 0);
    const paid = Number(row._sum.paidAmount ?? 0);
    const refunded = Number(row._sum.refundedAmount ?? 0);
    const net = Math.max(0, paid - refunded);
    totalBilled += due;
    grossCollected += paid;
    totalRefunded += refunded;
    if (row.domain === "HEALTHCARE") healthcareCollected = Math.round(net);
    else if (row.domain === "COMMERCE") commerceCollected = Math.round(net);
    else if (row.domain === "LEARNING") learningCollected = Math.round(net);
  }

  const netVerifiedRevenue = Math.max(0, Math.round(grossCollected - totalRefunded));
  const totalOutstandingReceivable = Math.max(0, Math.round(totalBilled - netVerifiedRevenue));
  const pendingReviewAmount = Math.round(
    pendingTxAgg
      .filter((tx) => !isUncompletedExternalGatewayTx(tx))
      .reduce((sum, tx) => sum + Number(tx.amount), 0),
  );

  const monthBuckets = new Map<string, number>(monthKeys.map((k) => [k, 0]));
  let thisMonthNet = 0;
  let todayNet = 0;

  for (const tx of verifiedTxList) {
    const dt = tx.verifiedAt ?? tx.createdAt;
    const dateKey = toDhakaDateKey(dt);
    const mKey = dateKey.slice(0, 7);
    const signed = tx.type === "REFUND" ? -Number(tx.amount) : Number(tx.amount);
    if (monthBuckets.has(mKey)) {
      monthBuckets.set(mKey, (monthBuckets.get(mKey) ?? 0) + signed);
    }
    if (mKey === currentMonthKey) {
      thisMonthNet += signed;
    }
    if (dateKey === today) {
      todayNet += signed;
    }
  }

  const monthlyTrend = monthKeys.map((key) => ({
    label: shortMonthLabel(key),
    value: Math.max(0, Math.round(monthBuckets.get(key) ?? 0)),
  }));

  const accMap = new Map(appointmentAccounts.map((acc) => [acc.referenceId, acc]));
  const doctorMap = new Map<string, DoctorEarningRow>();
  let unlinkedPaidAppointmentsTotal = 0;

  for (const appt of appointments) {
    const acc = accMap.get(appt.id);
    const billed = acc ? Number(acc.amountDue) : Number(appt.fee);
    const collected = acc
      ? Math.max(0, Number(acc.paidAmount) - Number(acc.refundedAmount))
      : appt.paymentStatus === "PAID"
        ? Number(appt.fee)
        : 0;
    if (!acc && collected > 0) {
      unlinkedPaidAppointmentsTotal += collected;
    }
    const pending = Math.max(0, billed - collected);

    const existing = doctorMap.get(appt.doctorId);
    if (existing) {
      existing.visits += 1;
      existing.billed += billed;
      existing.collected += collected;
      existing.pending += pending;
    } else {
      doctorMap.set(appt.doctorId, {
        doctorId: appt.doctorId,
        doctorName: appt.doctor.name,
        specialization: appt.doctor.specialization,
        visits: 1,
        billed,
        collected,
        pending,
      });
    }
  }

  const reconciledHealthcareCollected = Math.round(
    healthcareCollected + unlinkedPaidAppointmentsTotal,
  );
  const reconciledNetVerified = Math.round(
    reconciledHealthcareCollected + commerceCollected + learningCollected,
  );

  const topDoctorEarnings = [...doctorMap.values()]
    .map((row) => ({
      ...row,
      billed: Math.round(row.billed),
      collected: Math.round(row.collected),
      pending: Math.round(row.pending),
    }))
    .sort((a, b) => b.collected - a.collected || b.billed - a.billed)
    .slice(0, 6);

  return {
    netVerifiedRevenue: reconciledNetVerified,
    grossCollected: Math.round(grossCollected + unlinkedPaidAppointmentsTotal),
    totalRefunded: Math.round(totalRefunded),
    totalBilled: Math.round(totalBilled + unlinkedPaidAppointmentsTotal),
    totalOutstandingReceivable,
    pendingReviewAmount,
    thisMonthNet: Math.max(0, Math.round(thisMonthNet)),
    todayNet: Math.max(0, Math.round(todayNet)),
    healthcareCollected: reconciledHealthcareCollected,
    commerceCollected,
    learningCollected,
    monthlyTrend,
    topDoctorEarnings,
  };
}
