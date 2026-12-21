import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { getCourseEnrollmentPaymentAccess } from "@/lib/learning/access";
import { isValidCertificateCodeFormat, normalizeCertificateCode } from "@/lib/learning/code";

type DbClient = Prisma.TransactionClient | typeof db;

export interface CertificateEligibilityInput {
  certificateEnabled: boolean;
  courseFinished: boolean;
  paymentVerified: boolean;
  completedLessons: number;
  totalLessons: number;
  passedQuizzes: number;
  totalQuizzes: number;
  passedAssignments: number;
  totalAssignments: number;
  certificateCode?: string | null;
  certificateStatus?: string | null;
}

export interface CertificateEligibilityResult {
  eligible: boolean;
  certificateEnabled: boolean;
  courseFinished: boolean;
  paymentVerified: boolean;
  allLessonsCompleted: boolean;
  completedLessons: number;
  totalLessons: number;
  allQuizzesPassed: boolean;
  passedQuizzes: number;
  totalQuizzes: number;
  allAssignmentsPassed: boolean;
  passedAssignments: number;
  totalAssignments: number;
  certificateCode: string | null;
  certificateStatus: string | null;
  primaryBlocker: string | null;
}

export function evaluateCertificateEligibility(
  input: CertificateEligibilityInput,
): CertificateEligibilityResult {
  const allLessonsCompleted =
    input.totalLessons > 0 && input.completedLessons >= input.totalLessons;
  const allQuizzesPassed = input.passedQuizzes >= input.totalQuizzes;
  const allAssignmentsPassed = input.passedAssignments >= input.totalAssignments;
  const certificateStatus = input.certificateStatus ?? null;
  const certificateCode = input.certificateCode ?? null;
  const isRevoked = certificateStatus === "REVOKED";

  let primaryBlocker: string | null = null;
  if (isRevoked) {
    primaryBlocker = "This certificate has been revoked by an administrator.";
  } else if (!input.certificateEnabled) {
    primaryBlocker = "Certificates are disabled for this course.";
  } else if (!input.paymentVerified) {
    primaryBlocker = "Verified payment is required before a paid course certificate can be issued.";
  } else if (!input.courseFinished) {
    primaryBlocker =
      "Course is still in progress. Certificates unlock once the instructor marks the course as finished.";
  } else if (!allLessonsCompleted) {
    primaryBlocker = "Complete all course videos and lessons before downloading your certificate.";
  } else if (!allQuizzesPassed) {
    primaryBlocker = "Pass all course quizzes before downloading your certificate.";
  } else if (!allAssignmentsPassed) {
    primaryBlocker =
      "Complete all required assignments with passing reviews before a certificate can be issued.";
  }

  return {
    eligible: primaryBlocker === null,
    certificateEnabled: input.certificateEnabled,
    courseFinished: input.courseFinished,
    paymentVerified: input.paymentVerified,
    allLessonsCompleted,
    completedLessons: input.completedLessons,
    totalLessons: input.totalLessons,
    allQuizzesPassed,
    passedQuizzes: input.passedQuizzes,
    totalQuizzes: input.totalQuizzes,
    allAssignmentsPassed,
    passedAssignments: input.passedAssignments,
    totalAssignments: input.totalAssignments,
    certificateCode,
    certificateStatus,
    primaryBlocker,
  };
}

export async function getEnrollmentCertificateEligibility(
  enrollmentId: string,
  client: DbClient = db,
) {
  const enrollment = await client.courseEnrollment.findUnique({
    where: { id: enrollmentId },
    include: {
      user: { select: { id: true, name: true, email: true } },
      certificate: true,
      course: {
        include: {
          instructor: { select: { name: true, nameBn: true, title: true } },
          modules: {
            where: { isPublished: true },
            include: {
              lessons: {
                where: { isPublished: true },
                select: { id: true },
              },
            },
          },
          quizzes: {
            where: { status: "PUBLISHED" },
            include: { _count: { select: { questions: true } } },
          },
          assignments: {
            where: { status: "PUBLISHED", isRequired: true },
            select: { id: true, passingScore: true },
          },
        },
      },
    },
  });

  if (!enrollment) {
    return null;
  }

  const lessonIds = enrollment.course.modules.flatMap((mod) =>
    mod.lessons.map((lesson) => lesson.id),
  );
  const gradableQuizIds = enrollment.course.quizzes
    .filter((quiz) => quiz._count.questions > 0)
    .map((quiz) => quiz.id);
  const requiredAssignments = enrollment.course.assignments;

  const [access, completedLessons, passedQuizRows, reviewedSubmissions] = await Promise.all([
    getCourseEnrollmentPaymentAccess({
      enrollmentId: enrollment.id,
      coursePrice: enrollment.course.price,
      client,
    }),
    lessonIds.length
      ? client.lessonProgress.count({
          where: {
            enrollmentId: enrollment.id,
            status: "COMPLETED",
            lessonId: { in: lessonIds },
          },
        })
      : Promise.resolve(0),
    gradableQuizIds.length
      ? client.quizAttempt.findMany({
          where: {
            enrollmentId: enrollment.id,
            quizId: { in: gradableQuizIds },
            status: "PASSED",
          },
          select: { quizId: true },
          distinct: ["quizId"],
        })
      : Promise.resolve([]),
    requiredAssignments.length
      ? client.assignmentSubmission.findMany({
          where: {
            enrollmentId: enrollment.id,
            assignmentId: { in: requiredAssignments.map((assignment) => assignment.id) },
            status: "REVIEWED",
            score: { not: null },
          },
          select: { assignmentId: true, score: true },
        })
      : Promise.resolve([]),
  ]);

  const bestAssignmentScores = new Map<string, number>();
  for (const submission of reviewedSubmissions) {
    if (submission.score === null) continue;
    bestAssignmentScores.set(
      submission.assignmentId,
      Math.max(bestAssignmentScores.get(submission.assignmentId) ?? -1, submission.score),
    );
  }
  const passedAssignments = requiredAssignments.filter(
    (assignment) => (bestAssignmentScores.get(assignment.id) ?? -1) >= assignment.passingScore,
  ).length;

  const eligibility = evaluateCertificateEligibility({
    certificateEnabled: enrollment.course.certificateEnabled,
    courseFinished: enrollment.course.isFinished,
    paymentVerified: access.allowed,
    completedLessons,
    totalLessons: lessonIds.length,
    passedQuizzes: passedQuizRows.length,
    totalQuizzes: gradableQuizIds.length,
    passedAssignments,
    totalAssignments: requiredAssignments.length,
    certificateCode: enrollment.certificate?.code ?? null,
    certificateStatus: enrollment.certificate?.status ?? null,
  });

  return { enrollment, eligibility };
}

export interface PublicVerifiedCertificate {
  code: string;
  status: "ISSUED" | "REVOKED";
  issuedAt: string;
  revokedAt: string | null;
  revokeReason: string | null;
  studentName: string;
  courseSlug: string;
  courseTitle: string;
  courseTitleBn: string | null;
  learningOutcomes: string[];
  instructorName: string;
  instructorNameBn: string | null;
  instructorTitle: string | null;
  instructorTitleBn: string | null;
  totalLessons: number;
  totalQuizzes: number;
  totalAssignments: number;
}

export type PublicCertificateVerificationResult =
  | { state: "invalid"; queriedCode: string; error: string }
  | { state: "not_found"; queriedCode: string; error: string }
  | { state: "found"; certificate: PublicVerifiedCertificate };

export async function verifyPublicCertificateByCode(
  rawCode: string,
): Promise<PublicCertificateVerificationResult> {
  const code = normalizeCertificateCode(rawCode);
  if (!code || !isValidCertificateCodeFormat(code)) {
    return {
      state: "invalid",
      queriedCode: code,
      error: "Enter a valid certificate ID (e.g., HLC-20261219-XXXXXXXX).",
    };
  }

  const record = await db.courseCertificate.findUnique({
    where: { code },
    select: {
      code: true,
      status: true,
      issuedAt: true,
      revokedAt: true,
      revokeReason: true,
      user: { select: { name: true } },
      course: {
        select: {
          slug: true,
          title: true,
          titleBn: true,
          learningOutcomes: true,
          instructor: {
            select: { name: true, nameBn: true, title: true, titleBn: true },
          },
          modules: {
            where: { isPublished: true },
            select: {
              _count: { select: { lessons: { where: { isPublished: true } } } },
            },
          },
          quizzes: {
            where: { status: "PUBLISHED" },
            select: { _count: { select: { questions: true } } },
          },
          assignments: {
            where: { status: "PUBLISHED", isRequired: true },
            select: { id: true },
          },
        },
      },
    },
  });

  if (!record) {
    return {
      state: "not_found",
      queriedCode: code,
      error: "No certificate found for this ID. Please check the code and try again.",
    };
  }

  const totalLessons = record.course.modules.reduce((sum, mod) => sum + mod._count.lessons, 0);
  const totalQuizzes = record.course.quizzes.filter((quiz) => quiz._count.questions > 0).length;
  const totalAssignments = record.course.assignments.length;

  return {
    state: "found",
    certificate: {
      code: record.code,
      status: record.status === "REVOKED" ? "REVOKED" : "ISSUED",
      issuedAt: record.issuedAt.toISOString(),
      revokedAt: record.revokedAt ? record.revokedAt.toISOString() : null,
      revokeReason: record.revokeReason ?? null,
      studentName: record.user.name || "Holy Life Learner",
      courseSlug: record.course.slug,
      courseTitle: record.course.title,
      courseTitleBn: record.course.titleBn ?? null,
      learningOutcomes: record.course.learningOutcomes,
      instructorName: record.course.instructor?.name ?? "Holy Life Academy",
      instructorNameBn: record.course.instructor?.nameBn ?? null,
      instructorTitle: record.course.instructor?.title ?? null,
      instructorTitleBn: record.course.instructor?.titleBn ?? null,
      totalLessons,
      totalQuizzes,
      totalAssignments,
    },
  };
}
