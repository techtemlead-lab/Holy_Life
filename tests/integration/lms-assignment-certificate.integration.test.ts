import "./helpers";
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { ensurePaymentAccount, recordVerifiedTransaction } from "../../src/lib/finance/service";
import { AssignmentError, boundedAssignmentScore, readAssignmentFile } from "../../src/lib/learning/assignment";
import { enrollStudent, issueCertificate, LearningError, updateLessonProgress } from "../../src/lib/learning/service";
import { cleanupUserResidue, disconnectLiveDb, getLiveDb, uniqueTag } from "./helpers";

after(async () => {
  await disconnectLiveDb();
});

test("LMS integration: paid gate, lesson progress, assignment validation & passing gate, and idempotent certificate", async () => {
  const db = await getLiveDb();
  const tag = uniqueTag("lms");

  let studentId = "";
  let instructorId = "";
  let categoryId = "";
  let courseId = "";
  let moduleId = "";
  let enrollmentId = "";
  let accountId = "";

  try {
    const [student, instructor] = await Promise.all([
      db.user.create({
        data: { name: `Student ${tag}`, email: `stu-${tag}@integration.test`, status: "ACTIVE" },
      }),
      db.user.create({
        data: { name: `Instructor ${tag}`, email: `inst-${tag}@integration.test`, status: "ACTIVE" },
      }),
    ]);
    studentId = student.id;
    instructorId = instructor.id;

    const category = await db.courseCategory.create({
      data: { name: `LMS Cat ${tag}`, slug: `lms-cat-${tag}`, isActive: true },
    });
    categoryId = category.id;

    const course = await db.course.create({
      data: {
        categoryId: category.id,
        title: `Wellness Mastery ${tag}`,
        slug: `course-${tag}`,
        learningOutcomes: ["Nutrition fundamentals"],
        requirements: [],
        status: "PUBLISHED",
        price: 500,
        currency: "BDT",
        allowSelfEnrollment: true,
        certificateEnabled: true,
      },
    });
    courseId = course.id;

    const mod = await db.courseModule.create({
      data: { courseId: course.id, title: "Module 1", position: 1, isPublished: true },
    });
    moduleId = mod.id;

    const [lesson1, lesson2] = await Promise.all([
      db.courseLesson.create({
        data: { moduleId: mod.id, title: "Lesson 1", slug: "lesson-1", position: 1, isPublished: true },
      }),
      db.courseLesson.create({
        data: { moduleId: mod.id, title: "Lesson 2", slug: "lesson-2", position: 2, isPublished: true },
      }),
    ]);

    const assignment = await db.courseAssignment.create({
      data: {
        courseId: course.id,
        moduleId: mod.id,
        title: `Assignment ${tag}`,
        description: "Submit your nutrition reflection PDF.",
        status: "PUBLISHED",
        maxScore: 100,
        passingScore: 70,
        maxAttempts: 3,
        allowText: true,
        allowFile: true,
        isRequired: true,
        position: 1,
      },
    });

    const enrollment = await enrollStudent({ courseId: course.id, userId: student.id });
    enrollmentId = enrollment.id;
    assert.equal(enrollment.status, "ACTIVE");

    // Paid course blocks lesson progress before verified payment
    await assert.rejects(
      () =>
        updateLessonProgress({
          userId: student.id,
          enrollmentId: enrollment.id,
          lessonId: lesson1.id,
          completed: true,
        }),
      LearningError,
    );

    // Record verified tuition payment via Phase 9 finance ledger
    const account = await ensurePaymentAccount({
      userId: student.id,
      domain: "LEARNING",
      referenceType: "CourseEnrollment",
      referenceId: enrollment.id,
      referenceCode: enrollment.id,
      description: course.title,
      amountDue: course.price,
      currency: "BDT",
    });
    accountId = account.id;
    await recordVerifiedTransaction({
      accountId: account.id,
      actorId: instructor.id,
      type: "PAYMENT",
      amount: 500,
      method: "BKASH",
      transactionReference: `LMS-PAY-${tag}`,
      note: "Tuition verified",
    });

    // Complete lessons -> 50% then 100% COMPLETED
    const afterL1 = await updateLessonProgress({
      userId: student.id,
      enrollmentId: enrollment.id,
      lessonId: lesson1.id,
      completed: true,
    });
    assert.equal(afterL1.progressPercent, 50);
    assert.equal(afterL1.status, "ACTIVE");

    const afterL2 = await updateLessonProgress({
      userId: student.id,
      enrollmentId: enrollment.id,
      lessonId: lesson2.id,
      completed: true,
    });
    assert.equal(afterL2.progressPercent, 100);
    assert.equal(afterL2.status, "COMPLETED");

    // Required assignment prevents certificate before passing review
    await assert.rejects(() => issueCertificate({ enrollmentId: enrollment.id }), LearningError);

    // Verify file magic signature check accepts real PDF and rejects disguised bytes
    const pdfBytes = new TextEncoder().encode("%PDF-1.4\n%HolyLife Integration Test\n");
    const validFile = await readAssignmentFile(new File([pdfBytes], "reflection.pdf", { type: "application/pdf" }));
    assert.ok(validFile?.sha256);

    await assert.rejects(
      () => readAssignmentFile(new File([new Uint8Array([1, 2, 3, 4])], "fake.pdf", { type: "application/pdf" })),
      AssignmentError,
    );

    // Attempt 1 reviewed with failing score (50 < 70) still blocks certificate
    const attempt1 = await db.assignmentSubmission.create({
      data: {
        assignmentId: assignment.id,
        enrollmentId: enrollment.id,
        userId: student.id,
        attemptNumber: 1,
        status: "REVIEWED",
        textContent: "First draft",
        score: boundedAssignmentScore("50", assignment.maxScore),
        reviewedById: instructor.id,
        reviewedAt: new Date(),
        file: {
          create: {
            data: validFile!.data,
            mimeType: validFile!.mimeType,
            fileName: validFile!.fileName,
            fileSize: validFile!.fileSize,
            sha256: validFile!.sha256,
          },
        },
      },
    });
    assert.ok(attempt1.id);
    await assert.rejects(() => issueCertificate({ enrollmentId: enrollment.id }), LearningError);

    // Attempt 2 reviewed with passing score (85 >= 70) unlocks certificate
    await db.assignmentSubmission.create({
      data: {
        assignmentId: assignment.id,
        enrollmentId: enrollment.id,
        userId: student.id,
        attemptNumber: 2,
        status: "REVIEWED",
        textContent: "Revised final reflection",
        score: boundedAssignmentScore("85", assignment.maxScore),
        reviewedById: instructor.id,
        reviewedAt: new Date(),
      },
    });

    // Still locked while course is NOT marked finished by an admin
    await assert.rejects(
      () => issueCertificate({ enrollmentId: enrollment.id, issuedById: instructor.id }),
      LearningError,
    );

    // Admin marks course finished -> certificate issuance succeeds
    await db.course.update({
      where: { id: course.id },
      data: { isFinished: true, finishedAt: new Date() },
    });

    const cert = await issueCertificate({ enrollmentId: enrollment.id, issuedById: instructor.id });
    assert.equal(cert.status, "ISSUED");
    assert.ok(cert.code.length > 0);

    // Issuing again is idempotent
    const certAgain = await issueCertificate({ enrollmentId: enrollment.id, issuedById: instructor.id });
    assert.equal(certAgain.id, cert.id);
  } finally {
    const userIds = [studentId, instructorId].filter(Boolean);
    if (userIds.length) await cleanupUserResidue(db, userIds);
    if (accountId) {
      await db.paymentTransaction.deleteMany({ where: { accountId } });
      await db.paymentAccount.deleteMany({ where: { id: accountId } });
    }
    if (enrollmentId) {
      await db.courseCertificate.deleteMany({ where: { enrollmentId } });
      const subs = await db.assignmentSubmission.findMany({
        where: { enrollmentId },
        select: { id: true },
      });
      if (subs.length) {
        await db.assignmentSubmissionFile.deleteMany({ where: { submissionId: { in: subs.map((s) => s.id) } } });
      }
      await db.assignmentSubmission.deleteMany({ where: { enrollmentId } });
      await db.lessonProgress.deleteMany({ where: { enrollmentId } });
      await db.courseAssignment.deleteMany({ where: { courseId } });
      await db.courseEnrollment.deleteMany({ where: { id: enrollmentId } });
    } else if (courseId) {
      await db.courseAssignment.deleteMany({ where: { courseId } });
    }
    if (moduleId) await db.courseLesson.deleteMany({ where: { moduleId } });
    if (courseId) {
      await db.courseModule.deleteMany({ where: { courseId } });
      await db.course.deleteMany({ where: { id: courseId } });
    }
    if (categoryId) await db.courseCategory.deleteMany({ where: { id: categoryId } });
    if (userIds.length) await db.user.deleteMany({ where: { id: { in: userIds } } });
  }
});
