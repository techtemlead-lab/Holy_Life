import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";

type LearningAccessClient = Prisma.TransactionClient | typeof db;

type EnrollmentPriceInput = {
  id: string;
  course: { price: number | string | { toString(): string } };
};

export type CoursePaymentAccess = {
  allowed: boolean;
  requiresPayment: boolean;
  accountId: string | null;
  status: string | null;
  outstanding: number;
};

function money(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function courseRequiresVerifiedPayment(price: number | string | { toString(): string }): boolean {
  const numeric = Number(price.toString());
  return Number.isFinite(numeric) && numeric > 0;
}

function freeCourseAccess(): CoursePaymentAccess {
  return {
    allowed: true,
    requiresPayment: false,
    accountId: null,
    status: "FREE",
    outstanding: 0,
  };
}

function accountAccess(account: {
  id: string;
  status: string;
  amountDue: number | string | { toString(): string };
  paidAmount: number | string | { toString(): string };
  refundedAmount: number | string | { toString(): string };
}): CoursePaymentAccess {
  const accountDue = money(Math.max(0, Number(account.amountDue.toString())));
  const netPaid = money(Math.max(0, Number(account.paidAmount.toString()) - Number(account.refundedAmount.toString())));
  const outstanding = money(Math.max(0, accountDue - netPaid));
  return {
    allowed: account.status === "PAID" && outstanding <= 0,
    requiresPayment: true,
    accountId: account.id,
    status: account.status,
    outstanding,
  };
}

export async function getCourseEnrollmentPaymentAccess(input: {
  enrollmentId: string;
  coursePrice: number | string | { toString(): string };
  client?: LearningAccessClient;
}): Promise<CoursePaymentAccess> {
  const client = input.client ?? db;
  const amountDue = money(Math.max(0, Number(input.coursePrice.toString())));

  if (!courseRequiresVerifiedPayment(input.coursePrice)) return freeCourseAccess();

  const account = await client.paymentAccount.findUnique({
    where: {
      domain_referenceType_referenceId: {
        domain: "LEARNING",
        referenceType: "CourseEnrollment",
        referenceId: input.enrollmentId,
      },
    },
    select: {
      id: true,
      status: true,
      amountDue: true,
      paidAmount: true,
      refundedAmount: true,
    },
  });

  return account
    ? accountAccess(account)
    : {
        allowed: false,
        requiresPayment: true,
        accountId: null,
        status: null,
        outstanding: amountDue,
      };
}

export async function getCourseEnrollmentPaymentAccessMap(
  enrollments: readonly EnrollmentPriceInput[],
): Promise<Map<string, CoursePaymentAccess>> {
  const access = new Map<string, CoursePaymentAccess>();
  const paidEnrollmentIds: string[] = [];

  for (const enrollment of enrollments) {
    if (courseRequiresVerifiedPayment(enrollment.course.price)) paidEnrollmentIds.push(enrollment.id);
    else access.set(enrollment.id, freeCourseAccess());
  }

  const accounts = paidEnrollmentIds.length
    ? await db.paymentAccount.findMany({
        where: {
          domain: "LEARNING",
          referenceType: "CourseEnrollment",
          referenceId: { in: paidEnrollmentIds },
        },
        select: {
          id: true,
          referenceId: true,
          status: true,
          amountDue: true,
          paidAmount: true,
          refundedAmount: true,
        },
      })
    : [];

  const accountByEnrollment = new Map(accounts.map((account) => [account.referenceId, account]));
  for (const enrollment of enrollments) {
    if (!courseRequiresVerifiedPayment(enrollment.course.price)) continue;
    const account = accountByEnrollment.get(enrollment.id);
    access.set(
      enrollment.id,
      account
        ? accountAccess(account)
        : {
            allowed: false,
            requiresPayment: true,
            accountId: null,
            status: null,
            outstanding: money(Math.max(0, Number(enrollment.course.price.toString()))),
          },
    );
  }

  return access;
}

export async function listAccessibleCourseIdsForUser(userId: string): Promise<string[]> {
  const enrollments = await db.courseEnrollment.findMany({
    where: { userId, status: { in: ["ACTIVE", "COMPLETED"] } },
    select: { id: true, courseId: true, course: { select: { price: true } } },
  });
  const access = await getCourseEnrollmentPaymentAccessMap(enrollments);
  return enrollments.filter((item) => access.get(item.id)?.allowed).map((item) => item.courseId);
}
